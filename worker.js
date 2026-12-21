/**
 * Zikirmatik bulut yardımcısı — Cloudflare Worker
 *
 * Beş iş yapar:
 *   1) GET /dualar.json                → GitHub'daki dualar verisini yayınlar (mevcut davranış)
 *   2) GET /dualar2.json               → Kur'an-ı Kerim verisini yayınlar (ayrı dosya; /kuran.json da çalışır — eski APK uyumu)
 *   3) GET /ses/{bitrate}/{kari}/{no}.mp3 → Kur'an tilavetini proxy'ler
 *   4) GET /zikir/{dosya}.mp3          → zikir/Esma-ül Hüsna kliplerini proxy'ler (beyaz liste)
 *   5) GET /sure/{sure}.mp3            → bütün sure yedek kaynağı (Maher 256k; ayna zinciri)
 *
 * 🔴 NEDEN PROXY?
 * cdn.islamic.network iki şey yapıyor:
 *   - CORS başlığı (Access-Control-Allow-Origin) GÖNDERMİYOR → tarayıcı baytları
 *     okuyamıyor, yalnızca <audio src> ile çalınabiliyor.
 *   - "cache-control: max-age=6048000" (70 GÜN) veriyor → <audio src> ile çalınınca
 *     mp3, Android WebView'in DİSK önbelleğine yazılıyor.
 * Bu, "kutsal ses telefona asla kaydedilmez" ilkesini ihlal eder.
 *
 * Bu proxy sesi sunucu tarafında çeker ve "no-store" ile döndürür. Böylece uygulama
 * sesi fetch ile indirip YALNIZCA RAM'de tutabilir; cihaza hiçbir iz kalmaz.
 *
 * Kurulum: SES_PROXY_KURULUMU.md
 */

const DUALAR_KAYNAK = 'https://raw.githubusercontent.com/garipzeka/dualar/main/dualar.json';
// Kur'an verisi ayrı dosyada durur (dualar.json'a dokunulmaz).
const KURAN_KAYNAK = 'https://raw.githubusercontent.com/garipzeka/dualar/main/dualar2.json';
const SES_CDN = 'https://cdn.islamic.network/quran/audio/';

// YEDEK SES AYNASI: everyayah.com — ayet ayet dosyalar (sure3+ayet3.mp3 düzeni).
// islamic.network'in kaynağı kâri bazında bozulabiliyor (bazı kârilerde 502 /
// askıda kalma); bu durumda tilavet aynadan akıtılır. Ayna yalnızca birincil
// yanıt vermezse denenir ve hiçbir katmanda önbelleklenmez (no-store aynen).
const SES_AYNA_KAYNAK = 'https://everyayah.com/data/';
const SES_AYNA_KARILER = {
    'ar.alafasy': 'Alafasy_128kbps',
    'ar.husary': 'Husary_128kbps',
    'ar.minshawi': 'Minshawy_Murattal_128kbps',
    'ar.mahermuaiqly': 'MaherAlMuaiqly128kbps',
    'ar.ahmedajamy': 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
    'ar.hudhaify': 'Hudhaify_128kbps',
    'ar.muhammadayyoub': 'Muhammad_Ayyoub_128kbps'
};
// Sure başına ayet sayıları — global ayet numarasını sure/ayet'e çevirmek için
// (CDN dosya adı global numara, ayna dosya adı sure3+ayet3 basamaklıdır).
const SURE_AYET_SAYILARI = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];

function sureAyetten(globalAyet) {
    if (!(globalAyet >= 1)) return null;
    for (let s = 1; s <= 114; s++) {
        const adet = SURE_AYET_SAYILARI[s - 1];
        if (globalAyet <= adet) return [s, globalAyet];
        globalAyet -= adet;
    }
    return null;
}
const pad3 = (x) => String(x).padStart(3, '0');

// Açık proxy kötüye kullanımını engellemek için yalnızca bu değerler geçirilir.
// Uygulamadaki AUDIO_KARILER listesiyle aynı olmalıdır.
const IZINLI_KARILER = new Set([
    'ar.alafasy',
    'ar.husary',
    'ar.minshawi',
    'ar.mahermuaiqly',
    'ar.ahmedajamy',
    'ar.hudhaify',
    'ar.muhammadayyoub'
]);
const IZINLI_BITRATE = new Set(['128']);

// Kutsal ses hiçbir katmanda saklanmasın: hem tarayıcı hem CDN kenarında "no-store".
const NO_STORE = 'no-store, no-cache, must-revalidate, max-age=0';

function cors(ekBasliklar = {}) {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Range, Content-Type',
        'Access-Control-Max-Age': '86400',
        'X-Robots-Tag': 'noindex, nofollow',
        ...ekBasliklar
    };
}

function adminCors(ekBasliklar = {}) {
    return {
        'Access-Control-Allow-Origin': 'null',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key',
        'Access-Control-Max-Age': '86400',
        'X-Robots-Tag': 'noindex, nofollow',
        ...ekBasliklar
    };
}

const ADMIN_RATE_LIMIT_MAX_FAILS = 10;
const ADMIN_RATE_LIMIT_WINDOW_SEC = 900; // 15 dk
const DUA_ONER_MAX_BODY_BYTES = 32768; // 32 KB
const DUA_ONER_SHORT_LIMIT = 5;        // 10 dakikada en fazla 5 istek
const DUA_ONER_SHORT_WINDOW_SEC = 600;
const DUA_ONER_DAILY_LIMIT = 20;       // Günde en fazla 20 istek
const DUA_ONER_DAILY_WINDOW_SEC = 86400;
const GECICI_LIMITLER = new Map();
const GECICI_LIMIT_MAX_KEYS = 2000;

function getClientIp(request) {
    const cfIp = request.headers.get('CF-Connecting-IP');
    if (cfIp && cfIp.trim()) return cfIp.trim().slice(0, 64);
    const xff = request.headers.get('X-Forwarded-For');
    if (xff && xff.trim()) return xff.split(',')[0].trim().slice(0, 64);
    return 'unknown';
}

function getMemLimit(key, nowMs) {
    const entry = GECICI_LIMITLER.get(key);
    if (!entry) return 0;
    if (entry.exp <= nowMs) {
        GECICI_LIMITLER.delete(key);
        return 0;
    }
    return entry.count;
}

function setMemLimit(key, count, ttlSec, nowMs) {
    if (!GECICI_LIMITLER.has(key) && GECICI_LIMITLER.size >= GECICI_LIMIT_MAX_KEYS) {
        for (const [k, v] of GECICI_LIMITLER) {
            if (v.exp <= nowMs) GECICI_LIMITLER.delete(k);
        }
        if (GECICI_LIMITLER.size >= GECICI_LIMIT_MAX_KEYS) {
            const firstKey = GECICI_LIMITLER.keys().next().value;
            if (firstKey !== undefined) GECICI_LIMITLER.delete(firstKey);
        }
    }
    GECICI_LIMITLER.set(key, { count, exp: nowMs + ttlSec * 1000 });
}

async function readLimitCount(env, key, nowMs) {
    const mem = getMemLimit(key, nowMs);
    if (env && env.BEKLEYEN_DUALAR) {
        try {
            const raw = await env.BEKLEYEN_DUALAR.get(key);
            const kvVal = raw ? parseInt(raw, 10) : 0;
            if (Number.isFinite(kvVal) && kvVal > mem) return kvVal;
        } catch (kvErr) {
            console.error('KV limit okuma hatası:', kvErr);
        }
    }
    return mem;
}

async function writeLimitCount(env, key, count, ttlSec, nowMs) {
    setMemLimit(key, count, ttlSec, nowMs);
    if (env && env.BEKLEYEN_DUALAR) {
        try {
            await env.BEKLEYEN_DUALAR.put(key, String(count), { expirationTtl: Math.max(60, ttlSec) });
        } catch (kvErr) {
            console.error('KV limit yazma hatası:', kvErr);
        }
    }
}

function tryReserveMemLimits(shortKey, dayKey, nowMs) {
    const shortMem = getMemLimit(shortKey, nowMs);
    const dayMem = getMemLimit(dayKey, nowMs);
    if (shortMem >= DUA_ONER_SHORT_LIMIT) {
        return { ok: false, reason: 'short' };
    }
    if (dayMem >= DUA_ONER_DAILY_LIMIT) {
        return { ok: false, reason: 'daily' };
    }
    setMemLimit(shortKey, shortMem + 1, DUA_ONER_SHORT_WINDOW_SEC + 60, nowMs);
    setMemLimit(dayKey, dayMem + 1, DUA_ONER_DAILY_WINDOW_SEC + 3600, nowMs);
    return { ok: true, shortCount: shortMem + 1, dayCount: dayMem + 1 };
}

async function readKvLimitCount(env, key) {
    if (env && env.BEKLEYEN_DUALAR) {
        try {
            const raw = await env.BEKLEYEN_DUALAR.get(key);
            const kvVal = raw ? parseInt(raw, 10) : 0;
            if (Number.isFinite(kvVal) && kvVal > 0) return kvVal;
        } catch (kvErr) {
            console.error('KV limit okuma hatası:', kvErr);
        }
    }
    return 0;
}

async function writeKvLimitCount(env, key, count, ttlSec) {
    if (env && env.BEKLEYEN_DUALAR) {
        try {
            await env.BEKLEYEN_DUALAR.put(key, String(count), { expirationTtl: Math.max(60, ttlSec) });
        } catch (kvErr) {
            console.error('KV limit yazma hatası:', kvErr);
        }
    }
}

async function constantTimeEqual(aStr, bStr) {
    const enc = new TextEncoder();
    const [aBuf, bBuf] = await Promise.all([
        crypto.subtle.digest('SHA-256', enc.encode(String(aStr))),
        crypto.subtle.digest('SHA-256', enc.encode(String(bStr)))
    ]);
    if (typeof crypto.subtle.timingSafeEqual === 'function') {
        return crypto.subtle.timingSafeEqual(aBuf, bBuf);
    }
    const a = new Uint8Array(aBuf);
    const b = new Uint8Array(bBuf);
    let diff = a.length ^ b.length;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
}

async function adminYetkiKontrol(request, env) {
    const adminKey = String((env && (env.ADMIN_KEY || env.X_ADMIN_KEY)) || '').trim();
    if (!adminKey) {
        return { ok: false, status: 503, hata: 'ADMIN_KEY yapılandırılmamış' };
    }

    const nowMs = Date.now();
    const ip = getClientIp(request);
    const rlKey = `rl:admin:${ip}`;
    const fails = await readLimitCount(env, rlKey, nowMs);
    if (fails >= ADMIN_RATE_LIMIT_MAX_FAILS) {
        return {
            ok: false,
            status: 429,
            hata: 'Çok fazla başarısız deneme. Lütfen daha sonra tekrar deneyin.',
            retryAfter: ADMIN_RATE_LIMIT_WINDOW_SEC
        };
    }

    const gelenKey = (request.headers.get('X-Admin-Key') ||
        (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')).trim();
    if (!gelenKey || !(await constantTimeEqual(adminKey, gelenKey))) {
        await writeLimitCount(env, rlKey, fails + 1, ADMIN_RATE_LIMIT_WINDOW_SEC, nowMs);
        return { ok: false, status: 401, hata: 'Yetkisiz erişim: X-Admin-Key gerekli' };
    }

    if (fails > 0) {
        GECICI_LIMITLER.delete(rlKey);
        if (env && env.BEKLEYEN_DUALAR && typeof env.BEKLEYEN_DUALAR.delete === 'function') {
            try { await env.BEKLEYEN_DUALAR.delete(rlKey); } catch (_) {}
        }
    }
    return { ok: true };
}

function escapeTelegramMarkdown(s) {
    return String(s || '').replace(/([_*`\[\]()~>#+\-=|{}.!\\])/g, '\\$1');
}

// KV bağlı değilken veya soğuk başlangıçta kesintisiz çalışması için geçici bellek
const GECICI_ONERILER = new Map();

/** 🤲 Kullanıcılardan gelen anonim dua önerisini kabul eder ve Telegram bildirimi atar. */
async function handleDuaOner(request, env) {
    try {
        const contentLengthHeader = request.headers.get('Content-Length');
        if (contentLengthHeader) {
            const declaredLen = parseInt(contentLengthHeader, 10);
            if (Number.isFinite(declaredLen) && declaredLen > DUA_ONER_MAX_BODY_BYTES) {
                return json({ ok: false, hata: 'İstek gövdesi çok büyük' }, 413);
            }
        }

        const rawBody = await request.text();
        if (new TextEncoder().encode(rawBody).length > DUA_ONER_MAX_BODY_BYTES) {
            return json({ ok: false, hata: 'İstek gövdesi çok büyük' }, 413);
        }

        let data;
        try {
            data = JSON.parse(rawBody);
        } catch (_) {
            return json({ ok: false, hata: 'Geçersiz JSON verisi' }, 400);
        }
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
            return json({ ok: false, hata: 'Geçersiz veri' }, 400);
        }

        const name = String(data.name || '').slice(0, 150).trim();
        const text = String(data.text || '').slice(0, 4000).trim();
        const arabic = String(data.arabic || '').slice(0, 4000).trim();
        const meaning = String(data.meaning || '').slice(0, 4000).trim();
        const source = String(data.source || '').slice(0, 300).trim();
        const category = String(data.category || 'genel').slice(0, 50).trim();
        const goal = Math.max(1, Math.min(99999, Number(data.goal) || 33));

        if (!name && !text) {
            return json({ ok: false, hata: 'Dua adı veya metni boş olamaz' }, 400);
        }

        const nowMs = Date.now();
        const ip = getClientIp(request);

        if (env && env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === 'function') {
            try {
                const rlRes = await env.RATE_LIMITER.limit({ key: ip });
                if (rlRes && rlRes.success === false) {
                    return json(
                        { ok: false, hata: 'Çok sık dua önerisi gönderildi. Lütfen birkaç dakika sonra tekrar deneyin.' },
                        429,
                        { 'Retry-After': String(DUA_ONER_SHORT_WINDOW_SEC) }
                    );
                }
            } catch (rlErr) {
                console.error('RATE_LIMITER hatası:', rlErr);
            }
        }

        const shortBucket = Math.floor(nowMs / (DUA_ONER_SHORT_WINDOW_SEC * 1000));
        const dayBucket = new Date(nowMs).toISOString().slice(0, 10);
        const shortKey = `rl:dua:m:${ip}:${shortBucket}`;
        const dayKey = `rl:dua:d:${ip}:${dayBucket}`;

        const reserved = tryReserveMemLimits(shortKey, dayKey, nowMs);
        if (!reserved.ok) {
            if (reserved.reason === 'short') {
                return json(
                    { ok: false, hata: 'Çok sık dua önerisi gönderildi. Lütfen birkaç dakika sonra tekrar deneyin.' },
                    429,
                    { 'Retry-After': String(DUA_ONER_SHORT_WINDOW_SEC) }
                );
            }
            return json(
                { ok: false, hata: 'Günlük dua önerisi sınırına ulaşıldı. Lütfen yarın tekrar deneyin.' },
                429,
                { 'Retry-After': String(DUA_ONER_DAILY_WINDOW_SEC) }
            );
        }

        if (env && env.BEKLEYEN_DUALAR) {
            const [shortKv, dayKv] = await Promise.all([
                readKvLimitCount(env, shortKey),
                readKvLimitCount(env, dayKey)
            ]);
            if (shortKv >= DUA_ONER_SHORT_LIMIT) {
                setMemLimit(shortKey, Math.max(getMemLimit(shortKey, nowMs), shortKv), DUA_ONER_SHORT_WINDOW_SEC + 60, nowMs);
                return json(
                    { ok: false, hata: 'Çok sık dua önerisi gönderildi. Lütfen birkaç dakika sonra tekrar deneyin.' },
                    429,
                    { 'Retry-After': String(DUA_ONER_SHORT_WINDOW_SEC) }
                );
            }
            if (dayKv >= DUA_ONER_DAILY_LIMIT) {
                setMemLimit(dayKey, Math.max(getMemLimit(dayKey, nowMs), dayKv), DUA_ONER_DAILY_WINDOW_SEC + 3600, nowMs);
                return json(
                    { ok: false, hata: 'Günlük dua önerisi sınırına ulaşıldı. Lütfen yarın tekrar deneyin.' },
                    429,
                    { 'Retry-After': String(DUA_ONER_DAILY_WINDOW_SEC) }
                );
            }
            const nextShort = Math.max(getMemLimit(shortKey, nowMs), shortKv + 1);
            const nextDay = Math.max(getMemLimit(dayKey, nowMs), dayKv + 1);
            setMemLimit(shortKey, nextShort, DUA_ONER_SHORT_WINDOW_SEC + 60, nowMs);
            setMemLimit(dayKey, nextDay, DUA_ONER_DAILY_WINDOW_SEC + 3600, nowMs);
            await Promise.all([
                writeKvLimitCount(env, shortKey, nextShort, DUA_ONER_SHORT_WINDOW_SEC + 60),
                writeKvLimitCount(env, dayKey, nextDay, DUA_ONER_DAILY_WINDOW_SEC + 3600)
            ]);
        }

        const docId = 'oner_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        const createdAt = new Date().toISOString();

        const record = {
            doc_id: docId,
            id: docId,
            name,
            text,
            arabic,
            meaning,
            source,
            category,
            goal,
            createdAt,
            status: 'bekliyor'
        };

        // 1. Geçici belleğe kaydet (son 100 öneri tutulur)
        GECICI_ONERILER.set(docId, record);
        if (GECICI_ONERILER.size > 100) {
            const ilkKey = GECICI_ONERILER.keys().next().value;
            GECICI_ONERILER.delete(ilkKey);
        }

        // 2. Cloudflare KV bağlıysa kalıcı kaydet
        if (env && env.BEKLEYEN_DUALAR) {
            try {
                await env.BEKLEYEN_DUALAR.put(docId, JSON.stringify(record));
            } catch (kvErr) {
                console.error('KV yazma hatası:', kvErr);
            }
        }

        // 3. Telegram Bildirimi (BotFather token ve Chat ID tanımlıysa)
        const tgToken = (env && env.TELEGRAM_BOT_TOKEN) || '';
        const tgChat = (env && env.TELEGRAM_CHAT_ID) || '';
        if (tgToken && tgChat) {
            const eName = escapeTelegramMarkdown(name);
            const eCategory = escapeTelegramMarkdown(category);
            const eText = escapeTelegramMarkdown(text.slice(0, 1000));
            const eArabic = escapeTelegramMarkdown(arabic.slice(0, 1000));
            const eMeaning = escapeTelegramMarkdown(meaning.slice(0, 1000));
            const eSource = escapeTelegramMarkdown(source.slice(0, 200));

            let tgMetin =
                `🤲 *Yeni Dua Önerisi Geldi\\!*\n\n` +
                `📖 *Ad:* ${eName}\n` +
                `📿 *Hedef:* ${goal}  \\|  📂 *Kategori:* ${eCategory}\n\n` +
                (text ? `📝 *Okunuş:*\n${eText}\n\n` : '') +
                (arabic ? `🔤 *Arapça:*\n${eArabic}\n\n` : '') +
                (meaning ? `💡 *Anlamı:*\n${eMeaning}\n\n` : '') +
                (source ? `📚 *Kaynak:* ${eSource}\n\n` : '') +
                `💻 _Yönetici aracını \\(yonetici\\.py\\) açıp inceleyebilir ve onaylayabilirsiniz\\._`;

            if (tgMetin.length > 4000) {
                tgMetin = tgMetin.slice(0, 3950).replace(/\\+$/, '') + '\n\n_\\.\\.\\. \\(kırpıldı\\)_';
            }

            try {
                const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        chat_id: tgChat,
                        text: tgMetin,
                        parse_mode: 'MarkdownV2'
                    })
                });
                if (!tgRes.ok) {
                    const tgErrText = await tgRes.text().catch(() => '');
                    console.error('Telegram gönderim hatası:', tgRes.status, tgErrText);
                }
            } catch (tgErr) {
                console.error('Telegram bildirim hatası:', tgErr);
            }
        }

        return json({ ok: true, id: docId, mesaj: 'Dua öneriniz iletildi' });
    } catch (e) {
        console.error('Dua öneri hatası:', e);
        return json({ ok: false, hata: 'Geçersiz veri' }, 400);
    }
}

/** 📋 Yönetici aracı (yonetici.py) için bekleyen dua önerilerini listeler. */
async function handleBekleyenDualar(request, env) {
    const dualarMap = new Map();

    // Önce KV'den oku (varsa) — hız sınırı (rl:) anahtarları listeye karışmasın
    if (env && env.BEKLEYEN_DUALAR) {
        try {
            const list = await env.BEKLEYEN_DUALAR.list({ prefix: 'oner_' });
            for (const key of list.keys) {
                const val = await env.BEKLEYEN_DUALAR.get(key.name);
                if (val) {
                    try {
                        const parsed = JSON.parse(val);
                        dualarMap.set(parsed.doc_id || key.name, parsed);
                    } catch (_) {}
                }
            }
        } catch (kvErr) {
            console.error('KV okuma hatası:', kvErr);
        }
    }

    // Bellekteki öğelerle birleştir
    GECICI_ONERILER.forEach((v, k) => {
        if (!dualarMap.has(k)) dualarMap.set(k, v);
    });

    const dualar = Array.from(dualarMap.values());
    dualar.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return adminJson({ ok: true, dualar, adet: dualar.length });
}

/** 🗑️ Onaylanan veya reddedilen dua önerisini kuyruktan siler. */
async function handleDuaSil(request, env) {
    try {
        const data = await request.json().catch(() => ({}));
        const id = String(data.id || data.doc_id || '').trim();
        if (id) {
            GECICI_ONERILER.delete(id);
            if (env && env.BEKLEYEN_DUALAR) {
                try {
                    await env.BEKLEYEN_DUALAR.delete(id);
                } catch (kvErr) {
                    console.error('KV silme hatası:', kvErr);
                }
            }
        }
        return adminJson({ ok: true, silindi: true, id });
    } catch (e) {
        console.error('Dua silme hatası:', e);
        return adminJson({ ok: false, hata: 'İşlem sırasında hata oluştu' }, 500);
    }
}

/** 🧪 Telegram bot bağlantı testi uç noktası. */
async function handleTelegramTest(request, env) {
    const tgToken = (env && env.TELEGRAM_BOT_TOKEN) || '';
    const tgChat = (env && env.TELEGRAM_CHAT_ID) || '';
    if (!tgToken || !tgChat) {
        return adminJson({ ok: false, hata: 'TELEGRAM_BOT_TOKEN veya TELEGRAM_CHAT_ID ayarlanmamış' }, 400);
    }
    try {
        const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: tgChat,
                text: '🧪 *Zikirmatik Bot Testi:* Telegram bildirim bağlantısı başarıyla çalışıyor\\! ✅',
                parse_mode: 'MarkdownV2'
            })
        });
        const resData = await tgRes.json().catch(() => ({}));
        if (!tgRes.ok) {
            return adminJson({ ok: false, hata: `Telegram API hatası (${tgRes.status})`, telegram: resData }, 502);
        }
        return adminJson({ ok: resData.ok, telegram: resData });
    } catch (e) {
        console.error('Telegram test hatası:', e);
        return adminJson({ ok: false, hata: 'Telegram bağlantısı kurulamadı' }, 500);
    }
}

function json(govde, durum = 200, ekBasliklar = {}) {
    return new Response(JSON.stringify(govde), {
        status: durum,
        headers: cors({
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': NO_STORE,
            ...ekBasliklar
        })
    });
}

function adminJson(govde, durum = 200, ekBasliklar = {}) {
    return new Response(JSON.stringify(govde), {
        status: durum,
        headers: adminCors({
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': NO_STORE,
            ...ekBasliklar
        })
    });
}

/** /dualar.json — mevcut yayın davranışı korunur. */
async function dualarJson() {
    const yanit = await fetch(DUALAR_KAYNAK, { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!yanit.ok) return json({ hata: 'Kaynak alınamadı', durum: yanit.status }, 502);
    const govde = await yanit.text();
    try {
        JSON.parse(govde); // bozuk JSON yayınlanmasın
    } catch (_) {
        return json({ hata: 'Kaynak geçersiz JSON' }, 502);
    }
    return new Response(govde, {
        headers: cors({
            'Content-Type': 'application/json; charset=utf-8',
            // Yayındaki eski sürüm böyle dönüyordu; üzerine yazınca davranış değişmesin.
            'Cache-Control': NO_STORE
        })
    });
}

/** /dualar2.json — Kur'an-ı Kerim verisi (ayrı dosya, ~3 MB). /kuran.json aynı veriye yönlendirilir (eski APK uyumu).
 *  Kenarda (Cloudflare) 5 dk önbelleklenir; İSTEMCİYE "no-store" döner:
 *  kutsal metin cihazın disk önbelleğine asla yazılmaz, her açılışta ağdan gelir. */
async function kuranJson() {
    const yanit = await fetch(KURAN_KAYNAK, { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!yanit.ok) return json({ hata: 'Kaynak alınamadı', durum: yanit.status }, 502);
    const govde = await yanit.text();
    try {
        JSON.parse(govde); // bozuk JSON yayınlanmasın
    } catch (_) {
        return json({ hata: 'Kaynak geçersiz JSON' }, 502);
    }
    return new Response(govde, {
        headers: cors({
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': NO_STORE
        })
    });
}

/** Ses dosyasını sunucu tarafında çeker ve "no-store" ile akıtır
 *  (tilavet ve zikir klipleri için ortak yol). adaylar sıralı denenir:
 *  ilk başarılı kaynak akıtılır (tilavette birincil CDN + yedek ayna). */
async function sesAkisi(adaylar, request, kaynakAdi) {
    // İstemciden gelen Range varsa geçir (ileri sarma); yoksa tam dosya iner.
    const istekBasliklari = {};
    const range = request.headers.get('Range');
    if (range) istekBasliklari['Range'] = range;

    let sonDurum = 0;
    for (const hedef of adaylar) {
        let kaynakYanit;
        try {
            kaynakYanit = await fetch(hedef, {
                headers: istekBasliklari,
                // Kenar önbelleğini kapat: kutsal ses kenarda da birikmesin.
                cf: { cacheEverything: false, cacheTtl: 0 }
            });
        } catch (_) {
            continue;   // bu kaynağa ulaşılamadı: sıradaki aday denenir
        }
        if (!kaynakYanit.ok) { sonDurum = kaynakYanit.status; continue; }

        // Gövde akış olarak geçirilir; hiçbir yerde saklanmaz.
        // 206 yanıtlarında Content-Range/Content-Length istemciye taşınmalıdır:
        // bütün sure dosyaları büyük, ileri sarma bu başlıklara bağlı.
        const yanitBasliklari = cors({
            'Content-Type': 'audio/mpeg',
            'Cache-Control': NO_STORE,
            'Content-Disposition': 'inline',
            'Accept-Ranges': 'bytes'
        });
        const icerikAraligi = kaynakYanit.headers.get('Content-Range');
        if (icerikAraligi) yanitBasliklari['Content-Range'] = icerikAraligi;
        const icerikUzunlugu = kaynakYanit.headers.get('Content-Length');
        if (icerikUzunlugu) yanitBasliklari['Content-Length'] = icerikUzunlugu;
        return new Response(request.method === 'HEAD' ? null : kaynakYanit.body, {
            status: kaynakYanit.status,
            headers: yanitBasliklari
        });
    }
    return json({ hata: kaynakAdi + ' kaynaklarından alınamadı', durum: sonDurum }, sonDurum === 404 ? 404 : 502);
}

/** /ses/{bitrate}/{kari}/{no}.mp3 — tilavet proxy'si, asla önbelleğe alınmaz. */
async function sesProxy(request) {
    const yol = new URL(request.url).pathname;
    const parcalar = yol.split('/').filter(Boolean); // ['ses', bitrate, kari, 'n.mp3']
    if (parcalar.length !== 4) {
        return json({ hata: 'Beklenen yol: /ses/{bitrate}/{kari}/{no}.mp3' }, 400);
    }
    const [, bitrate, kari, dosya] = parcalar;

    if (!IZINLI_BITRATE.has(bitrate)) return json({ hata: 'Desteklenmeyen kalite' }, 403);
    if (!IZINLI_KARILER.has(kari)) return json({ hata: 'Desteklenmeyen kâri' }, 403);
    if (!/^\d{1,4}\.mp3$/.test(dosya)) return json({ hata: 'Geçersiz ayet numarası' }, 400);

    // Birincil: islamic.network CDN. Yedek: everyayah aynası — birincilin kaynağı
    // kâri bazında bozulduğunda (502/askıda) istek aynadan karşılanır. Ayna dosya
    // adı sure3+ayet3 basamaklı olduğu için global ayet numarası çevrilir.
    const adaylar = [SES_CDN + bitrate + '/' + kari + '/' + dosya];
    const aynaKlasoru = SES_AYNA_KARILER[kari];
    if (aynaKlasoru) {
        const konum = sureAyetten(parseInt(dosya, 10));
        if (konum) adaylar.push(SES_AYNA_KAYNAK + aynaKlasoru + '/' + pad3(konum[0]) + pad3(konum[1]) + '.mp3');
    }
    return sesAkisi(adaylar, request, 'Tilavet');
}

// ── Zikir/Esma klipleri (/zikir/{dosya}) ─────────────────────────────
// Açık proxy değildir: yalnızca aşağıdaki beyaz listeye uyan dosyalar sunulur.
// Esma-ül Hüsna kaynağı: github.com/soachishti/Asma-ul-Husna — README'de BSD
// tarzı lisans: kaynak ve binary formda atıf şartıyla dağıtım serbest.
// Atıf metni ve detaylar: SES_KAYNAKLARI.md
const ZIKIR_DESENLER = [
    // esma-1.mp3 .. esma-99.mp3 → repodaki audio/1.mp3 .. audio/99.mp3
    {
        desen: /^esma-([1-9][0-9]?)\.mp3$/,
        kaynak: (es) => 'https://raw.githubusercontent.com/soachishti/Asma-ul-Husna/master/audio/' + parseInt(es[1], 10) + '.mp3'
    }
];
// İleride eklenecek tekil zikir klipleri için açık liste (dosya adı → kaynak URL):
const ZIKIR_DOSYALAR = {
    // Namaz duaları (Sübhaneke, Tahiyyat, Salavat-ı İbrâhîmiye, Kunut, Rabbenâ
    // Âtinâ, Amentü) — dinimizislam.com (Hakikat Kitabevi) "sesli namaz
    // öğrenme" kayıtları. Kaynak/atıf notu: SES_KAYNAKLARI.md §2.
    'namaz-subhaneke.mp3': 'https://dinimizislam.com/Download/Ses/SualCevap/Subhaneke.mp3',
    'namaz-ettahiyyatu.mp3': 'https://dinimizislam.com/Download/Ses/SualCevap/Ettehiyyatu.mp3',
    // Tek kayıt iki duayı kapsıyor: Salli + Bârik aynı klipte.
    'namaz-salli-barik.mp3': 'https://dinimizislam.com/Download/Ses/SualCevap/Allahumme_Salli_Allahumme_Barik.mp3',
    // Tek kayıt Kunut 1 + Kunut 2'yi kapsıyor.
    'namaz-kunut.mp3': 'https://dinimizislam.com/Download/Ses/SualCevap/Kunut_Dualari.mp3',
    'namaz-rabbena-atina.mp3': 'https://dinimizislam.com/Download/Ses/SualCevap/Rabbena_Atina.mp3',
    'namaz-amentu.mp3': 'https://dinimizislam.com/Download/Ses/SualCevap/Amentu.mp3'
};

async function zikirProxy(request) {
    const yol = new URL(request.url).pathname;
    const parcalar = yol.split('/').filter(Boolean); // ['zikir', 'dosya.mp3']
    if (parcalar.length !== 2) {
        return json({ hata: 'Beklenen yol: /zikir/{dosya}.mp3' }, 400);
    }
    const dosya = parcalar[1];
    let hedef = Object.prototype.hasOwnProperty.call(ZIKIR_DOSYALAR, dosya) ? ZIKIR_DOSYALAR[dosya] : null;
    if (!hedef) {
        for (const kural of ZIKIR_DESENLER) {
            const es = dosya.match(kural.desen);
            if (es) { hedef = kural.kaynak(es); break; }
        }
    }
    if (!hedef) return json({ hata: 'İzin verilmeyen zikir dosyası' }, 403);
    return sesAkisi([hedef], request, 'Zikir sesi');
}

// ── Bütün sureler (/sure/{sure}.mp3) ─────────────────────────────────
// Maher Al-Muaiqly 256 kbps bütün sure kayıtları. quranicaudio'daki
// 'maher_256' seti (almuaiqly.com'un yayını) ile aynı performanstır;
// /ses/'teki ayet ayet 128k kayıttan FARKLI bir tilavet oturumudur,
// ikisi karıştırılmamalıdır. Sıralama: resmi quranicaudio yayını birincil,
// ardından kendi kopyalarımız — IA item'i TAM 114 dosyalıdır (quranicaudio'da
// 005.mp3 yok). Atıf notu: SES_KAYNAKLARI.md §1b.
const SURE_AYNA_KOK = 'https://download.quranicaudio.com/quran/maher_256';
const SURE_IA_KOK = 'https://archive.org/download/quran-maher-al-muaiqly-256kbps'; // maher_yukle_ia.py bu item'i doldurur
const SURE_R2_KOK = ''; // örn. 'https://pub-0123abcd.r2.dev' — R2 kopyası ileride etkinleşince doldurulur

async function sureProxy(request) {
    const yol = new URL(request.url).pathname;
    const parcalar = yol.split('/').filter(Boolean); // ['sure', 'n.mp3']
    if (parcalar.length !== 2) {
        return json({ hata: 'Beklenen yol: /sure/{sure}.mp3' }, 400);
    }
    const eslesen = parcalar[1].match(/^(\d{1,3})\.mp3$/);
    const numara = eslesen ? parseInt(eslesen[1], 10) : 0;
    if (numara < 1 || numara > 114) {
        return json({ hata: 'Geçersiz sure numarası (1-114)' }, 400);
    }
    // Dosya adları 3 basamaklı standart formatta (001.mp3 … 114.mp3).
    const dosya = pad3(numara) + '.mp3';
    const adaylar = [SURE_AYNA_KOK + '/' + dosya];
    if (SURE_R2_KOK) adaylar.push(SURE_R2_KOK + '/maher/256/' + dosya);
    adaylar.push(SURE_IA_KOK + '/' + dosya);
    return sesAkisi(adaylar, request, 'Bütün sure');
}

export default {
    async fetch(request, env) {
        const yol = new URL(request.url).pathname;

        const isAdminYol = yol === '/api/bekleyen-dualar' || yol === '/api/dua-sil' || yol === '/api/telegram-test';

        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: isAdminYol ? adminCors() : cors() });
        }

        // ── Dua Öner (Anonim Topluluk Paylaşımı) Uç Noktaları ──
        if (yol === '/api/dua-oner' || yol === '/dua-paylas') {
            if (request.method === 'POST') return handleDuaOner(request, env);
            return json({ hata: 'Yalnızca POST desteklenir' }, 405);
        }
        if (isAdminYol) {
            const auth = await adminYetkiKontrol(request, env);
            if (!auth.ok) {
                const extra = auth.retryAfter ? { 'Retry-After': String(auth.retryAfter) } : {};
                return adminJson({ ok: false, hata: auth.hata }, auth.status, extra);
            }
            if (yol === '/api/bekleyen-dualar') {
                if (request.method === 'GET') return handleBekleyenDualar(request, env);
                return adminJson({ hata: 'Yalnızca GET desteklenir' }, 405);
            }
            if (yol === '/api/dua-sil') {
                if (request.method === 'POST') return handleDuaSil(request, env);
                return adminJson({ hata: 'Yalnızca POST desteklenir' }, 405);
            }
            if (yol === '/api/telegram-test') {
                return handleTelegramTest(request, env);
            }
        }

        if (request.method !== 'GET' && request.method !== 'HEAD') {
            return json({ hata: 'Yalnızca GET desteklenir' }, 405);
        }

        // Kök yol da dualar.json döndürür — yayındaki eski sürümün davranışı korunur.
        if (yol === '/' || yol === '/dualar.json') return dualarJson();
        if (yol === '/kuran.json' || yol === '/dualar2.json') return kuranJson();
        if (yol === '/ses' || yol.startsWith('/ses/')) return sesProxy(request);
        if (yol === '/zikir' || yol.startsWith('/zikir/')) return zikirProxy(request);
        if (yol === '/sure' || yol.startsWith('/sure/')) return sureProxy(request);

        return json({ hata: 'Bulunamadı', yol }, 404);
    }
};
