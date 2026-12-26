        let audioCtx = null; let editingIdx = null; let saveTimeout;
        let swipeState = { startX: 0, startY: 0 };
        let currentUser = null;
        let currentRole = 'user';
        let currentEmail = '';
        let prayerPool = [];
        let sharedLists = [];
        let pendingListCache = [];
        window.shouldAskSessionStartChoice = true; // Enable resume modal
        let undoBackup = null; // Store previous value for undo

        // HTML Kaçış Karakterleri
        function escapeHtml(str) {
            return String(str)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        }

        // Kimlikler yalnızca güvenli karakterlerden oluşabilir. Uygulamanın ürettiği
        // ve dua kaynaklarındaki tüm kimlikler (list_…, cloud_…, d00041, k12, oner_…)
        // bu desene uyar; uymayan bir kimlik ancak bozuk/kötü amaçlı veriden gelir.
        // @@GUVENLI_YARDIMCILAR_BASLA
        const SAFE_ID_RE = /^[A-Za-z0-9_\-:.]{1,120}$/;
        function isSafeId(value) {
            return value !== undefined && value !== null && SAFE_ID_RE.test(String(value));
        }

        // HTML özniteliği içindeki tek tırnaklı JS dizgesi için kaçırma:
        // data-arg0="${escapeHtml(id)}" — önce JS/HTML güvenli kaçışı.
        function jsArg(value) {
            return escapeHtml(String(value === undefined || value === null ? '' : value)
                .replace(/\\/g, '\\\\')
                .replace(/'/g, "\\'")
                .replace(/\r?\n/g, '\\n'));
        }

        // Hedef sayısı her zaman 1..99999 aralığında bir tamsayıdır.
        // Boş/geçersiz değer varsayılana, 1'den küçük değer 1'e çekilir.
        const MAX_GOAL = 99999;
        function normalizeGoal(value, fallback = 33) {
            const n = Math.floor(Number(value));
            if (Number.isNaN(n) || n === 0) return fallback;
            return Math.min(MAX_GOAL, Math.max(1, n));
        }

        // Uzak kaynaklardan (dualar.json, dualar2.json, Drive önbelleği) gelen veri
        // ekrana basılmadan önce süzülür: güvensiz kimlikli öğe ve listeler atılır,
        // hedefler sınırlanır. Veri yapısı ve sıra korunur.
        function sanitizeDuaDataset(data) {
            if (!data || typeof data !== 'object') return data;
            const cleanItem = (it) => {
                if (!it || typeof it !== 'object') return isSafeId(it) ? it : null;
                const id = it.id !== undefined ? it.id : it.prayerId;
                if (!isSafeId(id)) return null;
                if (it.prayerId !== undefined && it.prayerId !== '' && !isSafeId(it.prayerId)) return null;
                if (it.goal !== undefined) it.goal = normalizeGoal(it.goal);
                return it;
            };
            const cleanItems = (arr) => Array.isArray(arr) ? arr.map(cleanItem).filter(Boolean) : arr;
            if (Array.isArray(data)) return cleanItems(data);
            if (Array.isArray(data.items)) data.items = cleanItems(data.items);
            if (Array.isArray(data.lists)) {
                data.lists = data.lists.filter(l => l && typeof l === 'object' && isSafeId(l.id !== undefined ? l.id : l.list_id));
                data.lists.forEach(l => { if (Array.isArray(l.items)) l.items = cleanItems(l.items); });
            }
            return data;
        }

        // Kalıcı kayıt başarısız olursa (ör. QuotaExceededError: depolama dolu)
        // kullanıcı oturum başına bir kez uyarılır; hata sessizce yutulmaz.
        let _storageFailureNotified = false;
        function notifyStorageFailure(err) {
            try { console.error('Kayıt hatası', err && (err.name || err.message)); } catch (_) {}
            if (_storageFailureNotified) return;
            _storageFailureNotified = true;
            const isQuota = err && (err.name === 'QuotaExceededError' || err.code === 22 || /quota|space|ENOSPC/i.test(String(err.message || '')));
            const msg = isQuota
                ? '⚠️ Telefon depolaması dolu: ilerlemeniz kaydedilemiyor. Lütfen yer açın.'
                : '⚠️ İlerleme telefona kaydedilemedi. Uygulamayı kapatmadan önce tekrar deneyin.';
            try { if (typeof showToast === 'function') showToast(msg, 7000); } catch (_) {}
        }

        const DRIVE_TOKEN_SECURE_KEY = 'drive_refresh_token';
        const DRIVE_TOKEN_SESSION_KEY = 'zikir_drive_rt_session';
        function saveDriveRefreshTokenSecurely(token) {
            const val = token ? String(token) : '';
            try {
                if (typeof window !== 'undefined' && window.AndroidSecureStorage && typeof window.AndroidSecureStorage.setItem === 'function') {
                    if (val) window.AndroidSecureStorage.setItem(DRIVE_TOKEN_SECURE_KEY, val);
                    else if (typeof window.AndroidSecureStorage.removeItem === 'function') window.AndroidSecureStorage.removeItem(DRIVE_TOKEN_SECURE_KEY);
                    return true;
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try {
                if (typeof sessionStorage !== 'undefined' && sessionStorage && typeof sessionStorage.setItem === 'function') {
                    if (val) sessionStorage.setItem(DRIVE_TOKEN_SESSION_KEY, val);
                    else sessionStorage.removeItem(DRIVE_TOKEN_SESSION_KEY);
                    return true;
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            return false;
        }
        function loadDriveRefreshTokenSecurely() {
            try {
                if (typeof window !== 'undefined' && window.AndroidSecureStorage && typeof window.AndroidSecureStorage.getItem === 'function') {
                    return String(window.AndroidSecureStorage.getItem(DRIVE_TOKEN_SECURE_KEY) || '');
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try {
                if (typeof sessionStorage !== 'undefined' && sessionStorage && typeof sessionStorage.getItem === 'function') {
                    return String(sessionStorage.getItem(DRIVE_TOKEN_SESSION_KEY) || '');
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            return '';
        }

        // Uzak dua/Kur'an veri bütünlük doğrulaması (Ed25519).
        // Özel anahtar depo dışında (%APPDATA%\Zikirmatik\dua_signing_ed25519.pem) tutulur;
        // burada yalnızca açık anahtar gömülüdür.
        const DUA_VERIFY_PUBKEY_B64 = 'fiaUwOAgm3kX0DQuCqZ5XUFuC5WwFyxG18nQVWscNe0=';
        let _duaVerifyKeyPromise = null;
        function _canonicalSerialize(val) {
            if (val === null || typeof val !== 'object') return JSON.stringify(val);
            if (Array.isArray(val)) return '[' + val.map(v => v === undefined ? 'null' : _canonicalSerialize(v)).join(',') + ']';
            const keys = Object.keys(val).sort();
            const parts = [];
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                if (val[k] === undefined) continue;
                parts.push(JSON.stringify(k) + ':' + _canonicalSerialize(val[k]));
            }
            return '{' + parts.join(',') + '}';
        }
        function canonicalJsonForSignature(data) {
            if (!data || typeof data !== 'object' || Array.isArray(data)) return _canonicalSerialize(data);
            const clean = {};
            Object.keys(data).forEach(k => {
                if (k !== 'signature' && k !== 'sigAlg') clean[k] = data[k];
            });
            return _canonicalSerialize(clean);
        }
        function _b64ToBytes(b64) {
            const bin = atob(String(b64 || '').replace(/\s+/g, ''));
            const out = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
            return out;
        }
        async function verifyDuaDatasetSignature(data) {
            if (!data || typeof data !== 'object') return false;
            if (!data.signature) return true; // İmzasız eski ayna ile geriye dönük uyum; şema sanitizeDuaDataset ile süzülür.
            if (data.sigAlg && data.sigAlg !== 'Ed25519') return false;
            if (typeof crypto === 'undefined' || !crypto.subtle || typeof crypto.subtle.importKey !== 'function') {
                return true;
            }
            try {
                if (!_duaVerifyKeyPromise) {
                    _duaVerifyKeyPromise = crypto.subtle.importKey(
                        'raw',
                        _b64ToBytes(DUA_VERIFY_PUBKEY_B64),
                        { name: 'Ed25519' },
                        false,
                        ['verify']
                    );
                }
                const key = await _duaVerifyKeyPromise;
                const sigBytes = _b64ToBytes(data.signature);
                const msgBytes = new TextEncoder().encode(canonicalJsonForSignature(data));
                return await crypto.subtle.verify({ name: 'Ed25519' }, key, sigBytes, msgBytes);
            } catch (e) {
                _duaVerifyKeyPromise = null;
                if (e && (e.name === 'NotSupportedError' || /not supported|unrecognized/i.test(String(e.message || '')))) {
                    return true; // Eski WebView (< Chromium 113) Ed25519 desteklemez
                }
                return false;
            }
        }

        // @@GUVENLI_YARDIMCILAR_BITIR
        // Numaralı satırları formatla
        function formatNumberedLines(text) {
            const raw = String(text || "");
            const withLines = raw.replace(/(^|\s+)(\d+)\s*-\s*/g, (m, p1, num) => {
                return (p1 ? "\n" : "") + num + "- ";
            });
            return withLines.trim();
        }

        // ─── AYET SATIRLARI (ses ile senkron vurgulama) ────────────────────────
        // Kur'an öğelerinin okunuş/meal metni "1. …\n2. …" biçiminde ayet ayet gelir.
        // Metni ayet satırlarına bölüp her birini işaretleriz; ses çalan ayetin satırı
        // vurgulanır ve gerektiğinde görünür alana kaydırılır.
        // Numaralandırma beklendiği gibi değilse (kullanıcı duası, tek ayetlik dua,
        // düzensiz metin) hiçbir şeye dokunulmaz ve eski görünüm aynen kalır.
        function ayetSatirlariAyir(it, metin, gorunum) {
            if (gorunum !== 'okunus' && gorunum !== 'meal') return null;
            const sure = Number(it && it.sure) || 0;
            if (!(sure >= 1 && sure <= 114)) return null;
            const satirlar = String(metin || '').split('\n').map(s => s.trim()).filter(Boolean);
            if (satirlar.length < 2) return null;
            const cikti = [];
            let beklenen = 1;
            for (const satir of satirlar) {
                const esle = /^(\d+)\s*([.)-])\s*(.*)$/.exec(satir);
                if (!esle) {
                    // Numarasız satır (ör. sure başındaki numarasız giriş): gösterilir, vurgulanmaz.
                    cikti.push({ no: 0, metin: satir });
                    continue;
                }
                const no = Number(esle[1]);
                if (no !== beklenen) return null;   // numaralandırma bozuksa karışma
                cikti.push({ no: no, metin: esle[1] + esle[2] + ' ' + esle[3] });
                beklenen++;
            }
            return cikti.length >= 2 ? cikti : null;
        }

        // Çalan ayetin satırını vurgular. no = 0 → tüm vurgular kaldırılır.
        function ayetVurgula(no) {
            const el = document.getElementById('duaText');
            if (!el) return;
            const aktifler = el.querySelectorAll('.ayet-satir.aktif');
            const hedef = (no > 0) ? el.querySelector('.ayet-satir[data-ayet="' + no + '"]') : null;
            aktifler.forEach(s => { if (s !== hedef) s.classList.remove('aktif'); });
            if (!hedef || hedef.classList.contains('aktif')) return;
            hedef.classList.add('aktif');
            ayetKaydir(hedef);
        }

        // Vurgulanan satırı okunabilir konuma getirir. Satır zaten görünüyorsa kaydırma
        // YAPILMAZ; yoksa okuma sırasında metin sürekli oynar ve takip etmek zorlaşır.
        function ayetKaydir(hedef) {
            const kap = hedef.closest ? hedef.closest('.dua-scroll-wrapper') : null;
            if (!kap) return;
            const kt = kap.getBoundingClientRect();
            const ht = hedef.getBoundingClientRect();
            if (!kt.height) return;
            const ustEsik = kt.top + kt.height * 0.08;
            const altEsik = kt.top + kt.height * 0.80;
            if (ht.top >= ustEsik && ht.bottom <= altEsik) return;
            // Kaptan uzun bir ayette ortalamak işe yaramaz: üstten hizalanır.
            const uzun = ht.height > kt.height * 0.6;
            const hedefUst = uzun ? kt.height * 0.06 : Math.max(0, (kt.height - ht.height) / 2);
            const yeni = kap.scrollTop + (ht.top - kt.top) - hedefUst;
            try { kap.scrollTo({ top: Math.max(0, yeni), behavior: 'smooth' }); }
            catch (_) { kap.scrollTop = Math.max(0, yeni); }
        }

        // Varsayılan State
        let depotSelectedIds = new Set();
        let depotSelectedGoals = new Map();
        function isAdminUIAllowed() { return currentRole === 'admin'; }
        function isAdminConsoleAllowed() { return currentRole === 'admin'; }

        let state = {
            lists: [
                {
                    id: 'list_default',
                    name: 'Genel Liste',
                    items: [],
                    active: 0,
                    stats: {},
                    itemStats: {}
                }
            ],
            activeListId: 'list_sayac',
            items: [],
            active: 0, theme: 'dark', accent: '#047857', bgColor: '#0b1916',
            duaFontSize: 1.15, titleFontSize: 1.4, countFontSize: 3.5,
            duaColor: '#ecfdf5', duaFontFamily: "'Poppins', sans-serif",
            duaFontWeight: '900', duaFontStyle: 'normal', duaLineHeight: 1.4,
            duaTextEffect: 'none',
            arabicFontSize: 1.3, arabicFontFamily: "'Amiri', 'Traditional Arabic', serif",
            vibrateDuration: 25, endDuaVibrate: 1350, soundMode: 'soft',
            stats: {}, itemStats: {}, sheetOpacity: 0.4,
            autoFitEnabled: true, funMode: true, bgCounterMode: true, bgCounterOpacity: 0.15,
            autoBackupMode: 'daily', lastBackupDate: 0,
            language: 'system',
            driveBackupMode: 'daily', driveLastBackupDate: 0,
            driveRefreshToken: '', driveAccountEmail: '',
            drivePrivMigratedFor: '',
            keepAwake: true, showStopwatch: true,
            readerMode: false,
            reminderEnabled: false, reminderTime: '20:00',
            reminderSabah: { enabled: false, time: '09:00', listId: '' },
            reminderAksam: { enabled: false, time: '20:00', listId: '' },
            kazaDebt: null,
            pendingStatsReset: false,
            pendingStatsResetAt: '',
            // Geri yüklenen yedek mutlak bir toplamdır; eşitleme motoru bunu
            // artış sanıp bulutun üzerine eklemesin diye işaretlenir.
            pendingAbsoluteImport: false
        };

        let currentDuaView = 'okunus';

        // ─── KUR'AN SESLENDİRME (proxy üzerinden, yalnızca RAM'de) ────────────
        // Ses yalnızca Kur'an kaynaklı dualarda çalınır: item'da "sure" varsa
        // surenin tamamı, ayrıca "ayet" varsa yalnızca o ayet çalınır.
        // Kâri kimlikleri Al-Quran Cloud API'deki "ayet ayet" (versebyverse)
        // sürümlerdir; hepsi 128 kbps'de doğrulandı. Geçersiz olanlar
        // (ar.sudais, ar.shuraim, ar.abdulbasit, ar.ajamy, ar.muhammadayoub)
        // CDN'de 403/502 verdiği için listeye alınmadı.
        // NOT: window.AUDIO_PROXY_URL bir <script type="module"> içinde tanımlanıyor;
        // modüller gecikmeli çalıştığı için değer sabite alınamaz, her çağrıda okunur.
        // Tanımlanmamışsa varsayılana düşülür; boş string verilirse ses kapanır.
        function audioProxy() {
            const ayarli = (typeof window !== 'undefined') ? window.AUDIO_PROXY_URL : undefined;
            const deger = (typeof ayarli === 'string') ? ayarli : 'https://dualar.garipzeka.workers.dev';
            return String(deger || '').replace(/\/+$/, '');
        }
        const AUDIO_KARILER = [
            { id: 'ar.alafasy', ad: 'Mishary Alafasy' },
            { id: 'ar.husary', ad: 'Mahmoud Husary' },
            { id: 'ar.minshawi', ad: 'Mohamed Minshawi' },
            { id: 'ar.mahermuaiqly', ad: 'Maher Al-Muaiqly' },
            { id: 'ar.ahmedajamy', ad: 'Ahmed Al-Ajamy' },
            { id: 'ar.hudhaify', ad: 'Ali Al-Hudhaify' },
            { id: 'ar.muhammadayyoub', ad: 'Muhammad Ayyoub' }
        ];
        // CDN'de ses dosyaları güvenilir biçimde yalnızca 128 kbps'de bulunuyor.
        const AUDIO_BITRATE = 128;
        // SON ÇARE DOĞRUDAN AYNA (everyayah.com): proxy'lerin tamamına ulaşılamazsa
        // (workers.dev engelli/açılmıyor) uygulama aynadan kendisi çeker. Ayna CORS'a
        // açık olduğu için fetch(..., no-store) ile okunabilir; ses baytları bu yolda
        // da YALNIZCA RAM'de yaşar, cihaza hiçbir şey yazılmaz. Worker'ın kendi
        // birincil yedeğiyle aynı kaynaktır (bkz. ses-proxy-worker.js, SES_KAYNAKLARI.md).
        const AUDIO_AYNA_KAYNAK = 'https://everyayah.com/data/';
        const AUDIO_AYNA_KARILER = {
            'ar.alafasy': 'Alafasy_128kbps',
            'ar.husary': 'Husary_128kbps',
            'ar.minshawi': 'Minshawy_Murattal_128kbps',
            'ar.mahermuaiqly': 'MaherAlMuaiqly128kbps',
            'ar.hudhaify': 'Hudhaify_128kbps',
            'ar.muhammadayyoub': 'Muhammad_Ayyoub_128kbps'
        };
        // Ayna dosya adı sure3+ayet3 basamaklıdır (ör. ilk sûre 2 → 001002.mp3).
        function ayetAynaUrl(sure, ayet, kari) {
            const klasor = AUDIO_AYNA_KARILER[kari];
            return klasor ? AUDIO_AYNA_KAYNAK + klasor + '/' +
                String(sure).padStart(3, '0') + String(ayet).padStart(3, '0') + '.mp3' : '';
        }
        // Sure başına ayet sayıları — global ayet numarası için (Al-Quran Cloud, 1-bazlı)
        const AUDIO_SURE_AYET = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];

        let duaAudioEl = null;
        let duaAudioKey = '';
        let duaAudioDuration = 0;
        let duaAudioSure = 0;      // çalan surenin numarası
        let duaAudioAyet = 0;      // çalan ayetin numarası (sure içi)
        let duaAudioSonAyet = 0;   // aralığın son ayeti
        let duaAudioBasAyet = 0;   // aralığın ilk ayeti (ilerleme etiketi için)
        let duaAudioJeton = 0;     // yarış koruması: indirme sırasında dua değişirse iptal
        let duaAudioBlobUrl = '';  // YALNIZCA RAM'de yaşar; bırakılınca anında silinir
        let duaAudioBitti = false; // akış son ayette doğal biçimde bitti mi (yeniden başlatmada başa dönmeyi belirler)
        let duaAudioFiiliKari = ''; // gerçekten çalan kâri: seçilenin kaynağı bozuksa otomatik yedeği taşır (yeni surede seçim yeniden denenir)
        let duaAudioOtoDevam = false; // kullanıcı sesi açık bıraktı: dua geçişlerinde tilavet yeni duada da sürer; ⏸ ile kapatınca söner
        let duaAudioRepeatTimer = null; // sesle otomatik saymada tekrarlar arası bekleme zamanlayıcısı
        let duaAudioAutoCounting = false; // aktif sesle sayma döngüsü açık mı
        let duaAudioActiveItemKey = '';   // son oynatılan kullanıcı sesinin anahtarı
        let _audioWakeLockSentinel = null;

        // ── Kullanıcı Ses Kaydı (YALNIZCA RAM veya Google Drive appDataFolder) ──
        // Ses baytları telefonun kalıcı hafızasına (localStorage / disk) ASLA yazılmaz.
        const _userAudioRam = new Map();        // safeKey -> { blob, mime, size, syncedToDrive }
        const _userAudioDriveIndex = new Map(); // safeKey -> { fileId, fileName, mime, size }
        let _userAudioDriveLoaded = false;
        let _userAudioDriveLoading = null;
        let _userAudioGeneration = 0;
        let _userAudioRecorder = null;
        let _userAudioRecStream = null;
        let _userAudioRecChunks = [];
        let _userAudioRecTimer = null;
        let _userAudioRecSec = 0;
        let _userAudioPreviewEl = null;
        let _userAudioRecPreviewUrl = '';
        let _userAudioDraftBlob = null;
        let _userAudioDraftMime = '';
        let _userAudioModalItemKey = '';
        const USER_AUDIO_MAX_RECORD_SEC = 60;

        function normalizeAudioRepeatPauseMs(v) {
            const n = Number(v);
            return [0, 500, 1000, 2000].includes(n) ? n : 500;
        }
        function normalizeAudioPlaybackRate(v) {
            const n = Number(v);
            return [0.8, 1, 1.25].includes(n) ? n : 1;
        }
        function getAudioRepeatPauseMs() {
            return normalizeAudioRepeatPauseMs(typeof state !== 'undefined' && state ? state.audioRepeatPauseMs : 500);
        }
        function getAudioPlaybackRate() {
            return normalizeAudioPlaybackRate(typeof state !== 'undefined' && state ? state.audioPlaybackRate : 1);
        }
        function isAudioAutoCountEnabled() {
            return !!(typeof state !== 'undefined' && state && state.audioAutoCount);
        }
        function isAudioAutoCountRunning() {
            return Boolean(duaAudioAutoCounting && (duaAudioRepeatTimer || (duaAudioEl && !duaAudioEl.paused)));
        }
        function isUserAudioRecording() {
            return Boolean(_userAudioRecorder && _userAudioRecorder.state === 'recording');
        }
        async function acquireAudioWakeLock() {
            try {
                if (!_audioWakeLockSentinel && typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
                    _audioWakeLockSentinel = await navigator.wakeLock.request('screen');
                    if (_audioWakeLockSentinel && _audioWakeLockSentinel.addEventListener) {
                        _audioWakeLockSentinel.addEventListener('release', () => { _audioWakeLockSentinel = null; });
                    }
                }
            } catch (_) { _audioWakeLockSentinel = null; }
        }
        function releaseAudioWakeLock() {
            try {
                if (_audioWakeLockSentinel && typeof _audioWakeLockSentinel.release === 'function') {
                    _audioWakeLockSentinel.release().catch(() => {});
                }
            } catch (_) {}
            _audioWakeLockSentinel = null;
        }

        function getUserAudioItemKey(it, isSayacFlag) {
            if (isSayacFlag) return 'sade_sayac';
            if (!it || typeof it !== 'object') return '';
            const raw = String(it.prayerId || it.id || '').trim();
            return raw ? userAudioSafeKey(raw) : '';
        }
        function hasUserAudio(itemKey) {
            const key = userAudioSafeKey(itemKey);
            return Boolean(key && (_userAudioRam.has(key) || _userAudioDriveIndex.has(key)));
        }
        function clearUserAudioRamCache(options) {
            _userAudioGeneration++;
            _userAudioRecChunks = [];
            const keepKey = (options && options.keepItemKey) ? userAudioSafeKey(options.keepItemKey) : '';
            stopUserAudioRecording(true);
            clearUserAudioPreview();
            _userAudioDraftBlob = null;
            _userAudioDraftMime = '';
            if (keepKey) {
                for (const k of Array.from(_userAudioRam.keys())) {
                    if (k !== keepKey) _userAudioRam.delete(k);
                }
            } else {
                _userAudioRam.clear();
                _userAudioDriveIndex.clear();
                _userAudioDriveLoaded = false;
            }
        }
        async function refreshUserAudioDriveIndex() {
            if (typeof driveIsConnected !== 'function' || !driveIsConnected()) return;
            if (_userAudioDriveLoading) return _userAudioDriveLoading;
            _userAudioDriveLoading = (async () => {
                try {
                    const files = await driveListUserAudioFiles();
                    _userAudioDriveIndex.clear();
                    for (const f of files) {
                        const m = String(f && f.name || '').match(/^zikir_usr_ses_([a-zA-Z0-9_-]+)\.[a-z0-9]+$/i);
                        if (!m) continue;
                        const safeKey = userAudioSafeKey(m[1]);
                        if (!safeKey) continue;
                        _userAudioDriveIndex.set(safeKey, {
                            fileId: f.id,
                            fileName: f.name,
                            mime: f.mimeType || 'audio/mpeg',
                            size: Number(f.size) || 0
                        });
                    }
                    _userAudioDriveLoaded = true;
                    if (typeof updateUI === 'function') updateUI();
                } catch (_) {
                    // Sessiz geç: ağ yoksa uygulama akışı bozulmaz
                } finally {
                    _userAudioDriveLoading = null;
                }
            })();
            return _userAudioDriveLoading;
        }
        async function saveUserAudio(itemKey, blob, mime) {
            const generation = _userAudioGeneration;
            const key = userAudioSafeKey(itemKey);
            if (!key || !blob || !blob.size) throw new Error('Geçersiz ses kaydı');
            const maxBytes = (typeof USER_AUDIO_MAX_BYTES === 'number') ? USER_AUDIO_MAX_BYTES : (5 * 1024 * 1024);
            if (blob.size > maxBytes) {
                throw new Error(window.t ? window.t('audio_file_too_large') : 'Ses dosyası en fazla 5 MB olabilir.');
            }
            const cleanMime = String(mime || blob.type || 'audio/webm');
            const driveOn = (typeof driveIsConnected === 'function' && driveIsConnected());
            let syncedToDrive = false;
            if (driveOn && typeof driveUploadBlob === 'function') {
                const ext = (typeof userAudioExtFromMime === 'function') ? userAudioExtFromMime(cleanMime) : '.webm';
                const fileName = 'zikir_usr_ses_' + key + ext;
                const prev = _userAudioDriveIndex.get(key);
                // Önce yeni kaydı yükle, sonra eskisini sil: yükleme başarısız olursa
                // (ağ koptu) eski ses kaydı kaybolmasın.
                const up = await driveUploadBlob(fileName, blob, cleanMime);
                if (prev && prev.fileId && prev.fileId !== up.fileId && prev.fileName !== fileName && typeof driveDeleteFileById === 'function') {
                    try { await driveDeleteFileById(prev.fileId); } catch (_) {}
                }
                if (generation !== _userAudioGeneration) return { syncedToDrive: true };
                _userAudioDriveIndex.set(key, { fileId: up.fileId, fileName: up.fileName, mime: cleanMime, size: blob.size });
                syncedToDrive = true;
            }
            _userAudioRam.set(key, { blob, mime: cleanMime, size: blob.size, syncedToDrive });
            if (duaAudioKey === 'user|' + key) stopDuaAudio();
            return { syncedToDrive };
        }
        async function deleteUserAudio(itemKey) {
            const key = userAudioSafeKey(itemKey);
            if (!key) return;
            if (duaAudioKey === 'user|' + key) stopDuaAudio();
            _userAudioRam.delete(key);
            const entry = _userAudioDriveIndex.get(key);
            if (entry && entry.fileId && typeof driveIsConnected === 'function' && driveIsConnected() && typeof driveDeleteFileById === 'function') {
                try { await driveDeleteFileById(entry.fileId); } catch (_) {}
            }
            _userAudioDriveIndex.delete(key);
        }
        async function loadUserAudioBlob(itemKey) {
            const key = userAudioSafeKey(itemKey);
            if (!key) return null;
            const cached = _userAudioRam.get(key);
            if (cached && cached.blob) return cached.blob;
            const driveEntry = _userAudioDriveIndex.get(key);
            if (driveEntry && driveEntry.fileId && typeof driveIsConnected === 'function' && driveIsConnected() && typeof driveDownloadBlobById === 'function') {
                const generation = _userAudioGeneration;
                const blob = await driveDownloadBlobById(driveEntry.fileId);
                if (generation !== _userAudioGeneration) return null;
                if (blob && blob.size) {
                    _userAudioRam.set(key, { blob, mime: blob.type || driveEntry.mime || 'audio/mpeg', size: blob.size, syncedToDrive: true });
                    return blob;
                }
            }
            return null;
        }

        function getAudioKari() {
            const k = String((state && state.audioKari) || '');
            return AUDIO_KARILER.some(x => x.id === k) ? k : 'ar.alafasy';
        }
        function getAudioBitrate() { return AUDIO_BITRATE; }
        // Etiketteki konum bilgisi "çalınan aralığa" göre verilir (ör. ilk sûre'da 3/7).
        // Tek ayetlik kayıtlarda gösterilmez — "255/255" gibi
        // anlamsız bir ifade çıkardı.
        function audioIlerlemeEtiketi(ayet) {
            const toplam = (duaAudioSonAyet - duaAudioBasAyet) + 1;
            if (!(toplam > 1)) return '';
            return ' • ' + ((ayet - duaAudioBasAyet) + 1) + '/' + toplam;
        }
        function kariAdi(id) {
            const hit = AUDIO_KARILER.find(x => x.id === id);
            return hit ? hit.ad : 'Mishary Alafasy';
        }
        function globalAyetNo(sure, ayet) {
            if (!(sure >= 1 && sure <= 114) || !(ayet >= 1)) return 0;
            let t = 1;
            for (let s = 1; s < sure; s++) t += AUDIO_SURE_AYET[s - 1];
            return t + ayet - 1;
        }
        // Çalınacak ayet aralığı: "ayet" varsa o tek ayet, yoksa surenin tamamı.
        // Tam sureler de CDN'in sure dosyası yerine ayet ayet çalınır; çünkü
        // audio-surah dosyaları yalnızca birkaç kâride ve yalnızca 128 kbps'de var.
        function audioAralik(it) {
            const sure = Number(it && it.sure) || 0;
            if (!(sure >= 1 && sure <= 114)) return null;
            const ayet = Number(it && it.ayet) || 0;
            if (ayet >= 1) return { sure: sure, bas: ayet, son: ayet };
            const toplam = AUDIO_SURE_AYET[sure - 1] || 0;
            return toplam ? { sure: sure, bas: 1, son: toplam } : null;
        }
        // Ses URL'si daima PROXY üzerinden kurulur: {proxy}/ses/{bitrate}/{kari}/{globalAyet}.mp3
        // Proxy yoksa boş döner ve ses çalınmaz (fail-closed).
        function ayetSesUrl(sure, ayet, kari) {
            const g = globalAyetNo(sure, ayet);
            const proxy = audioProxy();
            if (!g || !proxy) return '';
            return proxy + '/ses/' + getAudioBitrate() + '/' + kari + '/' + g + '.mp3';
        }
        // Aday URL listesi: önce birincil proxy, sonra (farklıysa) yedek proxy, en son
        // doğrudan ayna. Fail-closed korunur: hiçbir aday yoksa liste boş olur ve ses çalmaz.
        function ayetSesUrlListesi(sure, ayet, kari) {
            const g = globalAyetNo(sure, ayet);
            if (!g) return [];
            const yol = '/ses/' + getAudioBitrate() + '/' + kari + '/' + g + '.mp3';
            const liste = [];
            const birincil = audioProxy();
            if (birincil) liste.push(birincil + yol);
            const yedek = String((typeof window !== 'undefined' && window.AUDIO_PROXY_FALLBACK_URL) || '').replace(/\/+$/, '');
            if (yedek && yedek !== birincil) liste.push(yedek + yol);
            const ayna = ayetAynaUrl(sure, ayet, kari);
            if (ayna) liste.push(ayna);
            return liste;
        }
        // Zikir/Esma klipleri: maddede "ses" alanı varsa tek dosya çalınır,
        // sure/ayet akışı yoktur. Yol: {proxy}/zikir/{dosya} — worker'daki
        // beyaz listeden geçen kayıtlar dışında 403 döner.
        function zikirSesUrlListesi(dosya) {
            if (!dosya) return [];
            const yol = '/zikir/' + dosya;
            const liste = [];
            const birincil = audioProxy();
            if (birincil) liste.push(birincil + yol);
            const yedek = String((typeof window !== 'undefined' && window.AUDIO_PROXY_FALLBACK_URL) || '').replace(/\/+$/, '');
            if (yedek && yedek !== birincil) liste.push(yedek + yol);
            return liste;
        }
        function getDuaAudioUrl(it) {
            if (it && it.ses) return zikirSesUrlListesi(it.ses)[0] || '';
            const ar = audioAralik(it);
            return ar ? ayetSesUrl(ar.sure, ar.bas, getAudioKari()) : '';
        }
        function hasBuiltInDuaAudio(it) {
            if (!it) return false;
            const sesKlibi = it && it.ses;
            const ar = audioAralik(it);
            return Boolean((ar || sesKlibi) && getDuaAudioUrl(it));
        }
        function setDuaAudioProgress(pct) {
            const w = Math.max(0, Math.min(100, Number(pct) || 0)).toFixed(1) + '%';
            const b1 = document.getElementById('duaAudioProgress');
            if (b1) b1.style.width = w;
            const b2 = document.getElementById('sadeAudioProgress');
            if (b2) b2.style.width = w;
        }
        function syncAudioControlPills() {
            const autoOn = isAudioAutoCountEnabled();
            const pauseMs = getAudioRepeatPauseMs();
            const rate = getAudioPlaybackRate();
            const optText = (pauseMs / 1000) + 's' + (rate !== 1 ? ' · ' + rate + 'x' : '');
            ['duaAudioAutoCountBtn', 'sadeAudioAutoCountBtn'].forEach(id => {
                const btn = document.getElementById(id);
                if (!btn) return;
                btn.style.background = autoOn ? 'var(--accent)' : 'rgba(255,255,255,0.06)';
                btn.style.borderColor = autoOn ? 'var(--accent)' : 'rgba(255,255,255,0.18)';
                btn.style.color = autoOn ? '#fff' : 'var(--text, #f8fafc)';
            });
            ['duaAudioOptsBtn', 'sadeAudioOptsBtn'].forEach(id => {
                const btn = document.getElementById(id);
                if (btn) btn.textContent = optText;
            });
        }
        function formatAudioPlayingLabel() {
            const repeatTag = duaAudioAutoCounting ? ' • 🔁' : '';
            if (String(duaAudioKey || '').startsWith('user|')) {
                const lbl = (window.t ? window.t('audio_my_voice') : 'Kendi Sesim');
                return '🎙️ ' + lbl + repeatTag + ' ▾';
            }
            if (String(duaAudioKey || '').startsWith('zikir|')) {
                return '🎧' + repeatTag + ' ▾';
            }
            return '🎧 ' + kariAdi(duaAudioFiiliKari || getAudioKari()) + audioIlerlemeEtiketi(duaAudioAyet) + repeatTag + ' ▾';
        }
        function resolveActiveAudioTarget() {
            const isSayacFlag = (typeof state !== 'undefined' && state && state.activeListId === 'list_sayac');
            const raw = (!isSayacFlag && typeof state !== 'undefined' && state && Array.isArray(state.items)) ? state.items[state.active] : null;
            const it = (raw && typeof resolveDuaItem === 'function') ? resolveDuaItem(raw) : raw;
            const userKey = getUserAudioItemKey(it, isSayacFlag);
            return { isSayacFlag, it, userKey };
        }
        function ensureSpeakerOutput() {
            if (duaAudioEl) { try { duaAudioEl.volume = 1; } catch (_) {} }
            if (typeof window !== 'undefined' && window.AndroidAudio && typeof window.AndroidAudio.ensureSpeaker === 'function') {
                try { window.AndroidAudio.ensureSpeaker(); } catch (_) {}
            }
        }
        function releaseSpeakerOutput() {
            if (typeof window !== 'undefined' && window.AndroidAudio && typeof window.AndroidAudio.release === 'function') {
                try { window.AndroidAudio.release(); } catch (_) {}
            }
        }
        function scheduleAudioAutoRepeat() {
            if (duaAudioRepeatTimer) { clearTimeout(duaAudioRepeatTimer); duaAudioRepeatTimer = null; }
            const jeton = duaAudioJeton;
            const pauseMs = getAudioRepeatPauseMs();
            const repeatPlay = () => {
                duaAudioRepeatTimer = null;
                if (jeton !== duaAudioJeton || !duaAudioAutoCounting || !isAudioAutoCountEnabled()) return;
                const el = ensureDuaAudio();
                const key = String(duaAudioKey || '');
                if (!key) return;
                ensureSpeakerOutput();
                el.playbackRate = getAudioPlaybackRate();
                if (!key.startsWith('zikir|') && !key.startsWith('user|')) {
                    if (duaAudioBasAyet >= 1 && duaAudioSure >= 1) {
                        if (duaAudioBasAyet === duaAudioSonAyet && duaAudioBlobUrl && el.getAttribute('src')) {
                            try { el.currentTime = 0; } catch (_) {}
                            const p = el.play();
                            if (p && typeof p.catch === 'function') p.catch(() => { ayetCal(duaAudioSure, duaAudioBasAyet); });
                        } else {
                            ayetCal(duaAudioSure, duaAudioBasAyet);
                        }
                    }
                    return;
                }
                if (duaAudioBlobUrl && el.getAttribute('src')) {
                    try { el.currentTime = 0; } catch (_) {}
                    const p = el.play();
                    if (p && typeof p.catch === 'function') {
                        p.catch(() => {
                            if (key.startsWith('user|')) userAudioCal(key.slice(5));
                            else zikirCal(key.slice(6));
                        });
                    }
                    return;
                }
                if (key.startsWith('user|')) userAudioCal(key.slice(5));
                else if (key.startsWith('zikir|')) zikirCal(key.slice(6));
            };
            if (pauseMs <= 0) {
                duaAudioRepeatTimer = setTimeout(repeatPlay, 20);
            } else {
                duaAudioRepeatTimer = setTimeout(repeatPlay, pauseMs);
            }
        }
        function handleDuaAudioEnded() {
            // TV öğrenme ekranı ayet tekrarını ve sıradaki ayeti kendisi yönetir.
            if (window.tvAyetBitti && window.tvAyetBitti()) return;
            // Tam sure çalınıyorsa sıradaki ayete geç (kesintisiz tilavet akışı)
            if (duaAudioAyet < duaAudioSonAyet) {
                ayetCal(duaAudioSure, duaAudioAyet + 1);
                return;
            }
            if (isAudioAutoCountEnabled() && duaAudioAutoCounting && duaAudioKey) {
                const listIdBefore = (typeof state !== 'undefined' && state) ? state.activeListId : '';
                const idxBefore = (typeof state !== 'undefined' && state) ? Number(state.active) : 0;
                const isSingleBefore = (typeof state !== 'undefined' && state)
                    ? (state.activeListId === 'list_single_prayer' || state.activeListId === 'list_sayac' || (Array.isArray(state.items) && state.items.length === 1))
                    : false;
                if (typeof increment === 'function') {
                    increment(null, { fromAudio: true });
                }
                const listIdAfter = (typeof state !== 'undefined' && state) ? state.activeListId : '';
                const idxAfter = (typeof state !== 'undefined' && state) ? Number(state.active) : 0;
                const curItem = (typeof state !== 'undefined' && state && Array.isArray(state.items)) ? state.items[idxAfter] : null;
                if (listIdAfter !== listIdBefore) {
                    stopDuaAudio();
                    return;
                }
                if (isSingleBefore) {
                    if (curItem && Number(curItem.count) >= Number(curItem.goal)) {
                        stopDuaAudio();
                        return;
                    }
                } else if (idxAfter !== idxBefore) {
                    // Çoklu listede hedef doldu ve sıradaki duaya geçildi; updateUI -> updateAudioBar yeni duayı yönetir.
                    const nextIt = (curItem && typeof resolveDuaItem === 'function') ? resolveDuaItem(curItem) : curItem;
                    const nextUserKey = getUserAudioItemKey(nextIt, false);
                    if (!hasBuiltInDuaAudio(nextIt) && !hasUserAudio(nextUserKey)) {
                        stopDuaAudio();
                        if (typeof showToast === 'function') showToast(window.t ? window.t('audio_no_voice_next') : 'Sıradaki duanın ses kaydı yok — otomatik zikir durduruldu.');
                    }
                    return;
                }
                // Aynı dua/zikir hedefe henüz ulaşmadı: RAM'deki sesi koruyarak tekrarla.
                setDuaAudioProgress(0);
                setDuaAudioBtn('⏸');
                if (curItem) {
                    const lbl = formatAudioPlayingLabel();
                    setDuaAudioLabel(lbl.replace(' • 🔁', ' • 🔁 ' + (curItem.count || 0) + '/' + (curItem.goal || 0)));
                }
                scheduleAudioAutoRepeat();
                return;
            }
            duaAudioBitti = true;   // akış sona erdi: tekrar çalınca baştan başlar
            duaAudioAutoCounting = false;
            releaseAudioWakeLock();
            setDuaAudioBtn('▶');
            sesBlobunuBirak();
            setDuaAudioProgress(0);
        }
        function ensureDuaAudio() {
            if (duaAudioEl) return duaAudioEl;
            duaAudioEl = new Audio();
            duaAudioEl.preload = 'none';
            duaAudioEl.addEventListener('timeupdate', () => {
                if (duaAudioDuration > 0) setDuaAudioProgress((duaAudioEl.currentTime / duaAudioDuration) * 100);
                if (typeof updateModeCountdown === 'function') updateModeCountdown();
            });
            duaAudioEl.addEventListener('loadedmetadata', () => { duaAudioDuration = Number(duaAudioEl.duration) || 0; });
            duaAudioEl.addEventListener('play', () => {
                ensureSpeakerOutput();
                try { duaAudioEl.playbackRate = getAudioPlaybackRate(); } catch (_) {}
                setDuaAudioBtn('⏸');
                setDuaAudioLabel(formatAudioPlayingLabel());
                if (typeof syncModePanel === 'function') syncModePanel();
            });
            duaAudioEl.addEventListener('pause', () => {
                if (!duaAudioRepeatTimer) setDuaAudioBtn('▶');
                if (typeof syncModePanel === 'function') syncModePanel();
            });
            duaAudioEl.addEventListener('ended', handleDuaAudioEnded);
            // Baytlar RAM'de tutulduğu için ağ hataları indirme aşamasında ele alınır;
            // burada yalnızca çözme hatasına karşı korunuyoruz.
            duaAudioEl.addEventListener('error', () => {
                if (!duaAudioEl.getAttribute('src')) return;
                duaAudioAutoCounting = false;
                releaseAudioWakeLock();
                setDuaAudioBtn('▶');
                setDuaAudioLabel('Ses çalınamadı.');
            });
            return duaAudioEl;
        }
        function setDuaAudioBtn(t) {
            const b = document.getElementById('duaAudioPlayBtn'); if (b) b.textContent = t;
            const s = document.getElementById('sadeAudioPlayBtn'); if (s) s.textContent = t;
        }
        function setDuaAudioLabel(t) {
            const l = document.getElementById('duaAudioKariLabel'); if (l) l.textContent = t;
            const s = document.getElementById('sadeAudioLabel'); if (s) s.textContent = t;
        }
        // ── Ses baytları YALNIZCA RAM'de yaşar ────────────────────────────────
        // Proxy'den "no-store" ile indirilir; hiçbir şey diske/önbelleğe yazılmaz.
        // Blob nesne URL'si çalma bitince veya dua değişince hemen serbest bırakılır.
        function sesBlobunuBirak() {
            if (duaAudioEl) { try { duaAudioEl.pause(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            if (duaAudioBlobUrl) { try { URL.revokeObjectURL(duaAudioBlobUrl); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } duaAudioBlobUrl = ''; }
            if (duaAudioEl) { try { duaAudioEl.removeAttribute('src'); duaAudioEl.load(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
        }
        // Yanıt başlığı için üst sınır: kaynak 5 saniyede yanıt vermezse deneme iptal
        // edilir ve sıradaki aday (kâri/proxy) otomatik denenir — "yükleniyor…" takılı
        // kalmaz. Gövde için ayrı sınır: akış sürdüğü sürece beklenir (yavaş bağlantı
        // kesilmez), yalnızca SES_GOVDE_TIMEOUT boyunca hiç bayt akmazsa iptal olur.
        const SES_YANIT_TIMEOUT = 5000;
        const SES_GOVDE_TIMEOUT = 15000;
        async function sesVerisiGetir(url) {
            const denetim = (typeof AbortController === 'function') ? new AbortController() : null;
            const kes = () => { try { if (denetim) denetim.abort(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } };
            let zamanlayici = denetim ? setTimeout(kes, SES_YANIT_TIMEOUT) : null;
            try {
                const yanit = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), {
                    cache: 'no-store', credentials: 'omit', mode: 'cors', referrerPolicy: 'no-referrer',
                    signal: denetim ? denetim.signal : undefined
                });
                if (zamanlayici) { clearTimeout(zamanlayici); zamanlayici = null; }
                if (!yanit.ok) throw new Error('HTTP ' + yanit.status);
                // Gövde parça parça okunur: her gelen parça sınırı tazeler.
                if (yanit.body && typeof yanit.body.getReader === 'function') {
                    const okuyucu = yanit.body.getReader();
                    const parcalar = [];
                    for (;;) {
                        zamanlayici = denetim ? setTimeout(kes, SES_GOVDE_TIMEOUT) : null;
                        const parca = await okuyucu.read();
                        if (zamanlayici) { clearTimeout(zamanlayici); zamanlayici = null; }
                        if (parca.done) break;
                        parcalar.push(parca.value);
                    }
                    return new Blob(parcalar, { type: yanit.headers.get('Content-Type') || 'audio/mpeg' });
                }
                return await yanit.blob();   // akış desteklemeyen eski WebView'ler
            } finally {
                if (zamanlayici) clearTimeout(zamanlayici);
            }
        }
        // Tek bir ayeti indirir ve bellekten çalar. Diske hiçbir şey yazılmaz.
        // CDN'in kaynağı kâri bazında bozulabiliyor (bazı kârilerde 502 / askıda kalma):
        // seçili kâriye kısa bir bütçe ayrılır, tutmazsa aynı ayet ÇALIŞAN başka bir
        // kâriyle otomatik çalınır. Yedek kâri sure içi ayetlerde korunur; yeni sureye
        // başlanınca kullanıcının seçimi yeniden denenir.
        const SES_DENEME_BUTCESI = 6000;   // seçili kâri/proxy denemelerine ayrılan toplam süre
        async function ayetCal(sure, ayet) {
            if (!(sure >= 1 && sure <= 114) || !(ayet >= 1)) return;
            const el = ensureDuaAudio();
            const secilen = getAudioKari();
            let kari = duaAudioFiiliKari || secilen;
            const adaylar = ayetSesUrlListesi(sure, ayet, kari);
            const jeton = ++duaAudioJeton;
            duaAudioSure = sure; duaAudioAyet = ayet;
            duaAudioBitti = false;
            ayetVurgula(ayet);                        // okunan ayetin satırını işaretle
            try { hatimKonumuKaydet(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }   // 📖 hatim: ayet konumu anında kayda geçer
            setDuaAudioBtn('⏸');
            if (!adaylar.length) {
                setDuaAudioBtn('▶');
                setDuaAudioLabel('Ses kaynağı tanımlı değil.'); if (window.tvPlaybackFailed && jeton === duaAudioJeton) window.tvPlaybackFailed();
                return;
            }
            setDuaAudioLabel('🎧 ' + kariAdi(kari) + audioIlerlemeEtiketi(ayet) + ' • ' + (window.t ? window.t('audio_loading') : 'yükleniyor…'));
            // Yeni ayete geçerken ilerleme çubuğu önceki ayetin sonunda kalmasın.
            setDuaAudioProgress(0);
            let blob = null;
            let agEngelli = false;   // proxy'ye ulaşım yok/askıda: yedek kâri turu aynadan başlar
            // CDN arasıra 502 dönüyor; sessizce birkaç kez denenir. Adaylar (birincil
            // proxy → yedek proxy → doğrudan ayna) sırayla denenir; her aday en az bir
            // deneme alır. Askıda kaynakta (SES_YANIT_TIMEOUT) yeniden denemek yerine
            // SIRADAKİ adaya geçilir — birincil donsa bile yedek kaynak mutlaka denenir.
            // Yeniden denemeler yalnızca SES_DENEME_BUTCESI bütçesi içinde yapılır.
            const butceSonu = Date.now() + SES_DENEME_BUTCESI;
            for (const adayUrl of adaylar) {
                if (jeton !== duaAudioJeton) return;   // bu arada akış durduruldu / kâri değişti
                for (let deneme = 0; deneme < (adaylar.length > 1 ? 2 : 4) && !blob; deneme++) {
                    if (jeton !== duaAudioJeton) return;
                    if (deneme > 0 && Date.now() > butceSonu) break;   // bütçe doldu: sıradaki aday
                    try { blob = await sesVerisiGetir(adayUrl); }
                    catch (hata) {
                        if (hata && hata.name === 'AbortError') { agEngelli = true; break; }   // donan kaynak: sıradaki aday
                        if (hata instanceof TypeError) agEngelli = true;   // ağ/CORS: kaynağa ulaşılamadı
                        if (Date.now() < butceSonu) await new Promise((r) => setTimeout(r, 600 + deneme * 500));
                    }
                }
                if (blob) break;
            }
            // Seçili kâri tutmadı: listede sırayla başka kâriler denenir (varsayılan
            // kâri listenin başında olduğu için önce o gelir). Tek deneme yeter:
            // sağlam kâride dosya anında gelir, bozukta hızlıca 502/time-out döner.
            // Proxy ölü/askıdaysa (agEngelli) bu turda aynadan başlanır; değilse
            // birincil proxy + ayna sırayla denenir.
            if (!blob) {
                for (const yedek of AUDIO_KARILER.map(k => k.id)) {
                    if (yedek === kari) continue;
                    if (jeton !== duaAudioJeton) return;
                    const birincilUrl = ayetSesUrlListesi(sure, ayet, yedek)[0] || '';
                    const aynaUrl = ayetAynaUrl(sure, ayet, yedek);
                    const yedekAdaylar = agEngelli ? [aynaUrl, birincilUrl] : [birincilUrl, aynaUrl];
                    for (const yedekUrl of yedekAdaylar) {
                        if (!yedekUrl) continue;
                        try { blob = await sesVerisiGetir(yedekUrl); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                        if (jeton !== duaAudioJeton) return;
                        if (blob) { kari = yedek; break; }
                    }
                    if (blob) break;
                }
            }
            if (jeton !== duaAudioJeton) return;   // bu arada dua ya da kâri değişti
            if (!blob) {
                duaAudioFiiliKari = '';
                duaAudioAutoCounting = false;
                releaseAudioWakeLock();
                setDuaAudioBtn('▶');
                setDuaAudioLabel('Ses indirilemedi — bağlantı gerekli.'); if (window.tvPlaybackFailed && jeton === duaAudioJeton) window.tvPlaybackFailed();
                return;
            }
            duaAudioFiiliKari = kari;
            if (kari !== secilen) setDuaAudioLabel('🎧 ' + kariAdi(kari) + ' (geçici)' + audioIlerlemeEtiketi(ayet) + ' ▾');
            sesBlobunuBirak();
            duaAudioBlobUrl = URL.createObjectURL(blob);
            el.src = duaAudioBlobUrl;
            el.playbackRate = getAudioPlaybackRate();
            duaAudioDuration = 0;
            ensureSpeakerOutput();
            try { await el.play(); }
            catch (_) { duaAudioAutoCounting = false; releaseAudioWakeLock(); setDuaAudioBtn('▶'); setDuaAudioLabel('Ses çalınamadı.'); if (window.tvPlaybackFailed && jeton === duaAudioJeton) window.tvPlaybackFailed(); }
        }
        // Tek dosyalık zikir/Esma klibini indirir ve bellekten çalar.
        // Kur'an akışındaki jeton/blob kurallarının aynısı geçerlidir: baytlar
        // yalnızca RAM'de yaşar, çalma bitince nesne URL'si serbest bırakılır.
        async function zikirCal(dosya) {
            const el = ensureDuaAudio();
            const adaylar = zikirSesUrlListesi(dosya);
            const jeton = ++duaAudioJeton;
            duaAudioSure = 0; duaAudioAyet = 0; duaAudioSonAyet = 0; duaAudioBasAyet = 0;
            duaAudioBitti = false;
            duaAudioFiiliKari = '';
            setDuaAudioBtn('⏸');
            if (!adaylar.length) {
                setDuaAudioBtn('▶');
                setDuaAudioLabel('Ses kaynağı tanımlı değil.');
                return;
            }
            setDuaAudioLabel('🎧 • ' + (window.t ? window.t('audio_loading') : 'yükleniyor…'));
            setDuaAudioProgress(0);
            let blob = null;
            const butceSonu = Date.now() + SES_DENEME_BUTCESI;
            // Adaylar sırayla denenir; her aday en az bir deneme alır. Askıda kaynakta
            // (SES_YANIT_TIMEOUT) yeniden denemek yerine SIRADAKİ adaya geçilir.
            // Zikir klipleri yalnızca worker beyaz listesinden gelir; ayna yol yoktur.
            for (const adayUrl of adaylar) {
                if (jeton !== duaAudioJeton) return;   // bu arada akış durduruldu
                for (let deneme = 0; deneme < (adaylar.length > 1 ? 2 : 4) && !blob; deneme++) {
                    if (jeton !== duaAudioJeton) return;
                    if (deneme > 0 && Date.now() > butceSonu) break;   // bütçe doldu: sıradaki aday
                    try { blob = await sesVerisiGetir(adayUrl); }
                    catch (hata) {
                        if (hata && hata.name === 'AbortError') break;   // donan kaynak: sıradaki aday
                        if (Date.now() < butceSonu) await new Promise((r) => setTimeout(r, 600 + deneme * 500));
                    }
                }
                if (blob) break;
            }
            if (jeton !== duaAudioJeton) return;
            if (!blob) {
                duaAudioAutoCounting = false;
                releaseAudioWakeLock();
                setDuaAudioBtn('▶');
                setDuaAudioLabel('Ses indirilemedi — bağlantı gerekli.');
                return;
            }
            sesBlobunuBirak();
            duaAudioBlobUrl = URL.createObjectURL(blob);
            el.src = duaAudioBlobUrl;
            el.playbackRate = getAudioPlaybackRate();
            duaAudioDuration = 0;
            ensureSpeakerOutput();
            try { await el.play(); }
            catch (_) { duaAudioAutoCounting = false; releaseAudioWakeLock(); setDuaAudioBtn('▶'); setDuaAudioLabel('Ses çalınamadı.'); }
        }
        // Kullanıcının kendi ses kaydını (RAM veya Google Drive) çalar.
        async function userAudioCal(itemKey) {
            const key = userAudioSafeKey(itemKey);
            const el = ensureDuaAudio();
            const jeton = ++duaAudioJeton;
            duaAudioSure = 0; duaAudioAyet = 0; duaAudioSonAyet = 0; duaAudioBasAyet = 0;
            duaAudioBitti = false;
            duaAudioFiiliKari = '';
            duaAudioActiveItemKey = key;
            setDuaAudioBtn('⏸');
            setDuaAudioLabel('🎙️ ' + (window.t ? window.t('audio_loading') : 'yükleniyor…'));
            setDuaAudioProgress(0);
            let blob = null;
            try { blob = await loadUserAudioBlob(key); } catch (_) { blob = null; }
            if (jeton !== duaAudioJeton) return;
            if (!blob) {
                duaAudioAutoCounting = false;
                releaseAudioWakeLock();
                setDuaAudioBtn('▶');
                setDuaAudioLabel('Ses indirilemedi — bağlantı gerekli.');
                return;
            }
            sesBlobunuBirak();
            duaAudioBlobUrl = URL.createObjectURL(blob);
            el.src = duaAudioBlobUrl;
            el.playbackRate = getAudioPlaybackRate();
            duaAudioDuration = 0;
            ensureSpeakerOutput();
            try { await el.play(); }
            catch (_) { duaAudioAutoCounting = false; releaseAudioWakeLock(); setDuaAudioBtn('▶'); setDuaAudioLabel('Ses çalınamadı.'); }
        }
        function stopDuaAudio() {
            duaAudioJeton++;                       // süren indirmeleri geçersiz kıl
            if (duaAudioRepeatTimer) { clearTimeout(duaAudioRepeatTimer); duaAudioRepeatTimer = null; }
            duaAudioKey = '';
            duaAudioBitti = false;
            duaAudioOtoDevam = false;              // tam duruş: otomatik devam hakkı da biter
            duaAudioAutoCounting = false;
            duaAudioActiveItemKey = '';
            duaAudioFiiliKari = '';
            duaAudioSure = 0; duaAudioAyet = 0; duaAudioSonAyet = 0; duaAudioBasAyet = 0; duaAudioDuration = 0;
            if (!isVoiceListeningActive()) releaseAudioWakeLock();
            releaseSpeakerOutput();
            ayetVurgula(0);                           // vurguyu kaldır
            setDuaAudioBtn('▶');
            setDuaAudioProgress(0);
            sesBlobunuBirak();
        }
        // Ayet satırına dokununca tilavet O ayetten (yeniden) sürer: çalan akışın
        // ortasında geri/ileri atlamak için (ör. 9. ayetteyken 6'ya dokunmak → 6'dan
        // devam). Bu duanın sesi hiç başlamadıysa dokunulan ayetten başlar; aralık
        // dışı numara ve zikir klipleri yok sayılır.
        function ayettenCal(no) {
            const raw = Array.isArray(state.items) ? state.items[state.active] : null;
            const it = raw ? resolveDuaItem(raw) : null;
            if (!it || it.ses) return;
            const ar = audioAralik(it);
            if (!ar || !(no >= ar.bas && no <= ar.son)) return;
            const anahtar = getAudioKari() + '|' + ar.sure + '|' + ar.bas;
            if (duaAudioKey !== anahtar) {
                stopDuaAudio();
                duaAudioKey = anahtar;
                duaAudioSonAyet = ar.son;
                duaAudioBasAyet = ar.bas;
            }
            duaAudioOtoDevam = true;
            duaAudioAutoCounting = isAudioAutoCountEnabled();
            if (duaAudioAutoCounting) acquireAudioWakeLock();
            ayetCal(ar.sure, no);
        }
        function toggleDuaAudio() {
            if (typeof stopVoiceListening === 'function' && isVoiceListeningActive()) stopVoiceListening();
            const { isSayacFlag, it, userKey } = resolveActiveAudioTarget();
            const el = ensureDuaAudio();
            if (duaAudioRepeatTimer || (duaAudioEl && !duaAudioEl.paused)) {
                if (duaAudioRepeatTimer) { clearTimeout(duaAudioRepeatTimer); duaAudioRepeatTimer = null; }
                if (duaAudioEl && !duaAudioEl.paused) el.pause();
                duaAudioOtoDevam = false;
                duaAudioAutoCounting = false;
                releaseAudioWakeLock();
                setDuaAudioBtn('▶');
                return;
            }
            const startAutoCount = () => {
                duaAudioAutoCounting = isAudioAutoCountEnabled();
                if (duaAudioAutoCounting) acquireAudioWakeLock();
            };
            // Kullanıcı kendi sesini eklediyse (veya Sade Sayaç ses modundaysa):
            if ((isSayacFlag || !hasBuiltInDuaAudio(it)) && hasUserAudio(userKey)) {
                const anahtar = 'user|' + userKey;
                if (duaAudioKey !== anahtar) {
                    stopDuaAudio();
                    duaAudioKey = anahtar;
                    duaAudioOtoDevam = true;
                    startAutoCount();
                    userAudioCal(userKey);
                    return;
                }
                if (duaAudioBlobUrl) {
                    duaAudioOtoDevam = true;
                    startAutoCount();
                    el.playbackRate = getAudioPlaybackRate();
                    const p = el.play();
                    if (p && typeof p.catch === 'function') p.catch(() => { setDuaAudioBtn('▶'); });
                } else {
                    duaAudioOtoDevam = true;
                    startAutoCount();
                    userAudioCal(userKey);
                }
                return;
            }
            if (isSayacFlag) return;
            // Zikir/Esma klipleri: tek dosya, kâri/ayet akışı yoktur.
            if (it && it.ses) {
                const anahtar = 'zikir|' + it.ses;
                if (duaAudioKey !== anahtar) {
                    stopDuaAudio();
                    duaAudioKey = anahtar;
                    duaAudioOtoDevam = true;
                    startAutoCount();
                    zikirCal(it.ses);
                    return;
                }
                if (duaAudioBlobUrl) {
                    duaAudioOtoDevam = true;
                    startAutoCount();
                    el.playbackRate = getAudioPlaybackRate();
                    const p = el.play();
                    if (p && typeof p.catch === 'function') p.catch(() => { setDuaAudioBtn('▶'); });
                } else {
                    duaAudioOtoDevam = true;
                    startAutoCount();
                    zikirCal(it.ses);   // bitmişti ya da bellekten bırakılmıştı
                }
                return;
            }
            const ar = audioAralik(it);
            if (!ar) return;
            const anahtar = getAudioKari() + '|' + ar.sure + '|' + ar.bas;
            if (duaAudioKey !== anahtar) {
                stopDuaAudio();
                duaAudioKey = anahtar;
                duaAudioOtoDevam = true;
                startAutoCount();
                duaAudioSonAyet = ar.son;
                duaAudioBasAyet = ar.bas;
                ayetCal(ar.sure, ar.bas);
                return;
            }
            if (duaAudioBlobUrl) {
                duaAudioOtoDevam = true;
                startAutoCount();
                el.playbackRate = getAudioPlaybackRate();
                const p = el.play();
                if (p && typeof p.catch === 'function') p.catch(() => { setDuaAudioBtn('▶'); });
            } else {
                // Blob bellekten bırakılmış (bellek temizliği / kâri değişimi): kaldığı
                // ayetten sürdür. Akış doğal biçimde bittiyse baştan başlar.
                duaAudioOtoDevam = true;
                startAutoCount();
                const kaldigi = (!duaAudioBitti && duaAudioAyet >= duaAudioBasAyet && duaAudioAyet <= duaAudioSonAyet) ? duaAudioAyet : ar.bas;
                ayetCal(ar.sure, kaldigi);
            }
        }
        function seekDuaAudio(ev, cubuk) {
            if (!duaAudioEl || !duaAudioDuration) return;
            const box = cubuk.getBoundingClientRect();
            const oran = Math.max(0, Math.min(1, (ev.clientX - box.left) / box.width));
            try { duaAudioEl.currentTime = oran * duaAudioDuration; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        // ═══════════════ 3 İLERLETME MODU: Elle / Sesle / Otomatik ═══════════════
        // Tek "mod paneli" iki ekranı (klasik dua + sade sayaç) besler. Eski
        // #duaAudioBar / #voiceListenBar çubukları bu panelin içine taşındı;
        // kimlikleri ve mantıkları aynen korunur, yalnızca görünümleri gizlenir.
        const PROGRESS_MODES = ['manual', 'voice', 'auto'];
        const MODE_VIEWS = ['dua', 'sade'];
        // titleKey/subKey: i18n anahtarı; i18n bu anahtarı tanımazsa Türkçe metin kullanılır.
        const MODE_LABELS = {
            manual: { tr: 'Elle', icon: '✋', title: 'Elle sayım', titleKey: 'mode_label_manual', sub: 'Büyük düğmeye her basış +1', subKey: 'mode_manual_sub' },
            voice: { tr: 'Sesle', icon: '🎙️', title: 'Sesli zikir', titleKey: 'mode_label_voice', sub: 'Siz okuyun, cihaz saysın', subKey: 'voice_listen_hint' },
            auto: { tr: 'Otomatik', icon: '🔁', title: 'Otomatik zikir', titleKey: 'mode_label_auto', sub: 'Her okunuşta sayaç +1', subKey: 'mode_auto_sub' }
        };
        function modeText(key, fallback) {
            const value = window.t ? window.t(key) : '';
            return (value && value !== key) ? value : fallback;
        }
        // Bu üç yardımcı, typeof kullanılarak güvenli biçimde çağrılabilir
        // (ör. yalnızca bir bölümü yükleyen statik doğrulama betikleri).
        var modeViews = MODE_VIEWS;
        function modeLabel(mode) { return MODE_LABELS[mode] || MODE_LABELS.manual; }
        function modeEnglish(k) { return (window.t ? window.t(k) : null) || ''; }
        let _modePanelOpen = { dua: false, sade: false };
        let _autoGatePrompted = false;
        // Mod açıklaması/ayarları seçimden sonra yalnızca 5 sn görünür.
        const MODE_INFO_VISIBLE_MS = 5000;
        let _modeInfoVisible = false;
        let _modeInfoInitialized = false;
        let _modeInfoHideTimer = null;
        let _modeInfoShownAt = 0;
        let _modeInfoRemainTimer = null;
        // 5 sn dolunca geniş ayar görünümü varsa ince şeride çöküyor mu (tek seferlik vurgu).
        let _modeCollapsePending = false;
        let _modeVoiceMounted = false;
        // Eski mikrofon çubuklarını ilgili mod satırlarına taşır (dua -> voiceListenBar,
        // sade -> sadeVoiceListenBar). Panelin içi her çizimde yeniden yazıldığı için
        // senkrondan ÖNCE tek sefer bağlanır.
        function ensureModeVoiceMount() {
            if (_modeVoiceMounted || typeof document === 'undefined' || !document) return;
            const duaBar = document.getElementById('voiceListenBar');
            const sadeBar = document.getElementById('sadeVoiceListenBar');
            const duaSlot = document.getElementById('duaModeVoiceSlot');
            const sadeSlot = document.getElementById('sadeModeVoiceSlot');
            if (!duaBar && !sadeBar) return;
            if (!duaSlot && !sadeSlot) return;
            _modeVoiceMounted = true;
            const mountOne = (bar, slot, modeBtnId, liveWrapId, statusId, toggleBtnId) => {
                if (!bar || !slot) return;
                const modeBtn = bar.querySelector('#' + modeBtnId);
                const liveWrap = bar.querySelector('#' + liveWrapId);
                if (modeBtn) modeBtn.style.display = 'none';
                if (liveWrap) liveWrap.style.display = 'none';
                bar.style.flexWrap = 'wrap';
                bar.style.justifyContent = 'center';
                bar.style.padding = '0';
                bar.style.background = 'transparent';
                bar.style.border = '0';
                bar.style.margin = '0';
                bar.style.gap = '6px';
                const tur = document.getElementById(statusId);
                if (tur) tur.style.display = 'none';
                const toggle = document.getElementById(toggleBtnId);
                if (toggle) {
                    toggle.classList.add('mode-voice-btn');
                    toggle.style.height = '34px';
                    toggle.style.padding = '0 12px';
                    toggle.style.fontSize = '0.78rem';
                    ['border', 'background', 'color'].forEach((k) => toggle.style.removeProperty(k));
                }
                slot.appendChild(bar);
            };
            mountOne(duaBar, duaSlot, 'voiceListenModeBtn', 'voiceListenLiveWrap', 'voiceListenStatusText', 'voiceListenToggleBtn');
            mountOne(sadeBar, sadeSlot, 'sadeVoiceListenModeBtn', 'sadeVoiceListenLiveWrap', 'sadeVoiceListenStatusText', 'sadeVoiceListenToggleBtn');
        }
        function clearModeInfoHideTimer() {
            if (_modeInfoHideTimer && typeof clearTimeout === 'function') clearTimeout(_modeInfoHideTimer);
            _modeInfoHideTimer = null;
        }
        function layoutModeStackBesideCounter() {
            // Alt şerit her zaman doğal yerinde (sekmelerin altında, dua alanının üstünde) kalır;
            // dar ekranlarda sayacın altına taşınmaz.
            if (typeof document !== 'undefined' && document.body && document.body.classList) {
                document.body.classList.remove('screen-narrow');
            }
        }
        // Alt ayar çubuğu 5 sn sonra tüm modlarda kapanır; dua alanı büyür.
        function modeInfoWillCollapse() {
            return Boolean(_modeInfoVisible);
        }
        function refitDuaAreaAfterModeChange() {
            const run = () => {
                try { if (typeof fitTextToScreen === 'function') fitTextToScreen(); } catch (_) {}
                try { if (typeof updateDuaScrollHint === 'function') updateDuaScrollHint(); } catch (_) {}
            };
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => requestAnimationFrame(run));
            } else {
                run();
            }
        }
        function scheduleModeInfoHide() {
            clearModeInfoHideTimer();
            _modeInfoShownAt = Date.now();
            _modeCollapsePending = modeInfoWillCollapse();
            if (typeof setTimeout !== 'function') return;
            _modeInfoHideTimer = setTimeout(() => {
                _modeInfoHideTimer = null;
                _modeCollapsePending = false;
                _modeInfoVisible = false;
                MODE_VIEWS.forEach((view) => { _modePanelOpen[view] = false; });
                syncModePanel();
                refitDuaAreaAfterModeChange();
            }, MODE_INFO_VISIBLE_MS);
        }
        // Geri sayım halkası + "kalan süre" etiketi, UI yoksa sessizce atlanır.
        function updateModeInfoRemaining() {
            if (typeof document === 'undefined' || !document) return;
            const visible = _modeInfoVisible && modeInfoWillCollapse();
            const remaining = visible ? Math.max(0, MODE_INFO_VISIBLE_MS - (Date.now() - _modeInfoShownAt)) : 0;
            MODE_VIEWS.forEach((view) => {
                const timer = document.getElementById(view + 'ModeTimer');
                if (timer && timer.style) timer.style.display = (visible && !_modePanelOpen[view]) ? 'inline-block' : 'none';
                const cd = document.getElementById(view + 'ModeCd');
                // Otomatik modda kumanda geri sayımı kendi etiketini kullanır.
                if (cd && _modeInfoVisible && getProgressMode() !== 'auto') {
                    cd.textContent = Math.max(1, Math.ceil(remaining / 1000)) + ' sn';
                    cd.classList.add('remaining');
                    cd.style.display = '';
                } else if (cd && cd.classList.contains('remaining')) {
                    cd.classList.remove('remaining');
                    cd.style.display = 'none';
                }
            });
        }
        function scheduleModeInfoRemainTick() {
            if (_modeInfoRemainTimer && typeof clearInterval === 'function') clearInterval(_modeInfoRemainTimer);
            _modeInfoRemainTimer = null;
            if (typeof setInterval !== 'function') return;
            _modeInfoRemainTimer = setInterval(() => {
                if (!_modeInfoVisible) {
                    if (typeof clearInterval === 'function') clearInterval(_modeInfoRemainTimer);
                    _modeInfoRemainTimer = null;
                    updateModeInfoRemaining();
                    return;
                }
                updateModeInfoRemaining();

            }, 250);
        }
        function showModeInfo() {
            _modeInfoVisible = true;
            // Yalnızca seçili modun ayarları açılır; elle modunda ayar bölümü yoktur.
            MODE_VIEWS.forEach((view) => { _modePanelOpen[view] = getProgressMode() !== 'manual'; });
            scheduleModeInfoHide();
            syncModePanel();
            updateModeInfoRemaining();
            scheduleModeInfoRemainTick();
            refitDuaAreaAfterModeChange();
        }
        if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            // Ayarlarla veya ses başlatma düğmesiyle oynarken 5 sn sayacı sıfırdan başlar.
            document.addEventListener('click', (e) => {
                if (!_modeInfoVisible) return;
                const el = e && e.target;
                if (el && typeof el.closest === 'function' && el.closest('.mode-panel') && typeof window !== 'undefined') {
                    scheduleModeInfoHide();
                    updateModeInfoRemaining();
                }
            }, true);
        }

        // Elle modu: sayaç yalnızca 1 sn içinde fiziksel dokunuşla artarsa "elle" kabul edilir.
        let _lastManualTapAt = 0;
        function _noteManualTap(e) {
            const el = e && e.target;
            if (!el || typeof el.closest !== 'function') return;
            if (el.closest('#tapBtn, #modernTapBtn')) _lastManualTapAt = Date.now();
        }
        // Dinleyiciler DOMContentLoaded'da bağlanır (tarayıcı/Capacitor). Statik
        // çalışma ortamlarında (ör. jsdom parça testleri) sessizce atlanır.
        if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            const _bind = () => {
                if (typeof window === 'undefined' || !window || typeof window.addEventListener !== 'function') return;
                window.addEventListener('pointerdown', _noteManualTap, true);
                window.addEventListener('mousedown', _noteManualTap, true);
            };
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _bind, { once: true });
            else _bind();
        }

        function getProgressMode() {
            const m = (typeof state !== 'undefined' && state) ? state.progressMode : 'manual';
            return PROGRESS_MODES.includes(m) ? m : 'manual';
        }
        function isManualDriven() {
            return getProgressMode() === 'manual' || (Date.now() - _lastManualTapAt) < 1000;
        }
        function isVoiceLive() {
            try { return typeof isVoiceListeningActive === 'function' && isVoiceListeningActive(); } catch (_) { return false; }
        }
        function isDuaAudioPlaying() {
            if (typeof duaAudioRepeatTimer !== 'undefined' && duaAudioRepeatTimer) return true;
            return Boolean(typeof duaAudioEl !== 'undefined' && duaAudioEl && !duaAudioEl.paused);
        }
        function voiceModeText() {
            const m = (typeof getVoiceListenMode === 'function') ? getVoiceListenMode() : 'word';
            if (m === 'rhythm') return (window.t ? window.t('voice_mode_rhythm') : 'Hızlı Ritim');
            return (window.t ? window.t('voice_mode_word') : 'Kelime Tanıma');
        }
        function currentZikirName() {
            try {
                const t = resolveActiveAudioTarget();
                const lbl = (typeof getDuaNameValue === 'function') ? getDuaNameValue(t.it) : (t.it && (t.it.name || t.it.dua));
                return String(lbl || '').trim();
            } catch (_) { return ''; }
        }
        function currentAudioSourceLabel() {
            try {
                const t = resolveActiveAudioTarget();
                if (t.isSayacFlag || (!hasBuiltInDuaAudio(t.it) && hasUserAudio(t.userKey))) {
                    return window.t ? window.t('audio_my_voice') : 'Kendi Sesim';
                }
                if (t.it && t.it.ses) return 'Zikir klibi';
                if (t.it && hasBuiltInDuaAudio(t.it)) return kariAdi(duaAudioFiiliKari || getAudioKari());
            } catch (_) {}
            return '';
        }
        function setProgressMode(mode, opts) {
            const isSayacActive = (typeof state !== 'undefined' && state && state.activeListId === 'list_sayac');
            const next = (PROGRESS_MODES.includes(String(mode)) && !(isSayacActive && String(mode) === 'auto'))
                ? String(mode)
                : 'manual';
            const prev = getProgressMode();
            const silent = Boolean(opts && opts.silent);
            // Otomatik mod bir ses kaydı gerektirir. Ses yoksa modu DEĞİŞTİRMEDEN
            // "ses kaydı ekle" ekranını göster (durum bozulmasın).
            if (next === 'auto' && prev !== 'auto' && typeof ensureAudioForAutoMode === 'function') {
                if (!ensureAudioForAutoMode({ force: true })) return;
            }
            if (typeof state !== 'undefined' && state) state.progressMode = next;
            if (typeof document !== 'undefined' && document.body && document.body.dataset) document.body.dataset.progressMode = next;
            if (prev !== next) {
                // Sesle moddan çıkınca mikrofon kapanır (aksi halde sayaç kendi kendine artar).
                if (next !== 'voice' && isVoiceLive()) {
                    try { stopVoiceListening(); } catch (_) {}
                }
                // Otomatikten çıkınca otomatik zikir faaliyeti durur: tekrar döngüsü,
                // otomatik sayım ve modun başlattığı ses çalması.
                if (prev === 'auto') {
                    const wasPlaying = (typeof isDuaAudioPlaying === 'function' && isDuaAudioPlaying());
                    if (wasPlaying && typeof stopDuaAudio === 'function') {
                        try { stopDuaAudio(); } catch (_) {}
                    } else if (typeof duaAudioRepeatTimer !== 'undefined' && duaAudioRepeatTimer) {
                        clearTimeout(duaAudioRepeatTimer);
                        duaAudioRepeatTimer = null;
                    }
                    if (typeof duaAudioAutoCounting !== 'undefined') duaAudioAutoCounting = false;
                }
                // Elle moduna geçince otomatik sayım da kapansın: sayaç yalnızca dokunuşla
                // artsın. (Ses kaydı elle başlatıldıysa çalmaya devam eder.)
                if (next === 'manual') {
                    if (typeof duaAudioAutoCounting !== 'undefined') duaAudioAutoCounting = false;
                    if (typeof duaAudioRepeatTimer !== 'undefined' && duaAudioRepeatTimer) { clearTimeout(duaAudioRepeatTimer); duaAudioRepeatTimer = null; }
                }
                // Sesle → Otomatik: sesi kendiliğinden başlat (kullanıcı zaten dinliyordu).
                if (next === 'auto' && prev === 'voice' && !isDuaAudioPlaying() && typeof toggleDuaAudio === 'function') {
                    try { toggleDuaAudio(); } catch (_) {}
                }
            }
            // Sesle seçildiğinde mikrofon dinlemesi otomatik başlar.
            if (!silent && next === 'voice' && !isVoiceLive() && typeof startVoiceListening === 'function') {
                _voiceAutoStartDone = true;
                try { startVoiceListening(); } catch (_) {}
            }
            // Mod değişse de aynı düğmeye yeniden basılsa da açıklama/ayarlar
            // 5 saniyeliğine görünür; süre sonunda panel kendiliğinden kapanır.
            showModeInfo();
            if (!silent && typeof save === 'function') save();
            const ov = document.getElementById('modeSegSettingsOverlay');
            if (ov) openModeSegSettings(next);
        }
        function toggleModePanel(view) {
            _modePanelOpen[view] = !_modePanelOpen[view];
            if (_modePanelOpen[view]) {
                _modeInfoVisible = true;
                scheduleModeInfoHide();
            }
            syncModePanel();
        }
        function bindModeLead(view) {
            // Görünümler zaten birebir aynıdır: eski oynatıcı/etiket satırlarını gizle.
            ['duaAudioPlayBtn', 'sadeAudioPlayBtn'].forEach((id) => {
                const b = document.getElementById(id);
                if (b) { b.style.display = 'none'; b.setAttribute('aria-hidden', 'true'); }
            });
            ['duaAudioKariLabel', 'sadeAudioLabel'].forEach((id) => {
                const n = document.getElementById(id);
                if (n) { n.style.display = 'none'; n.setAttribute('aria-hidden', 'true'); }
            });
            ['duaAudioPlayerRow', 'sadeAudioPlayerRow'].forEach((id) => {
                const r = document.getElementById(id);
                if (r) { r.style.display = 'none'; r.setAttribute('aria-hidden', 'true'); }
            });
        }
        function syncModePanel() {
            if (typeof document === 'undefined' || !document.body) return;
            if (!document.getElementById('duaModeSeg') && !document.getElementById('sadeModeSeg')) return;
            if (typeof ensureModeVoiceMount === 'function') ensureModeVoiceMount();
            if (document.body.dataset) document.body.dataset.progressMode = getProgressMode();
            // İlk çizimde kısa açıklama görünür, 5 sn sonra kendiliğinden kapanır.
            if (!_modeInfoInitialized) {
                _modeInfoInitialized = true;
                _modeInfoVisible = true;
                scheduleModeInfoHide();
            }
            const mode = getProgressMode();
            const infoHidden = !_modeInfoVisible;
            const live = isVoiceLive();
            const autoLive = (typeof isAudioAutoCountRunning === 'function' && isAudioAutoCountRunning())
                || (typeof isDuaAudioPlaying === 'function' && isDuaAudioPlaying());
            if (document.body && document.body.classList) {
                document.body.classList.toggle('voice-live', live);
                document.body.classList.toggle('auto-live', autoLive);
            }
            const pauseMs = (typeof getAudioRepeatPauseMs === 'function') ? getAudioRepeatPauseMs() : 500;
            const rate = (typeof getAudioPlaybackRate === 'function') ? getAudioPlaybackRate() : 1;
            const zikir = currentZikirName();
            const source = currentAudioSourceLabel();
            MODE_VIEWS.forEach((view) => {
                const viewMode = (view === 'sade' && mode === 'auto') ? 'manual' : mode;
                const seg = document.getElementById(view + 'ModeSeg');
                if (seg) {
                    seg.dataset.mode = viewMode;
                    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === viewMode ? 'true' : 'false'));
                }
                const panel = document.querySelector('.mode-panel[data-mode-panel="' + view + '"]');
                const open = !infoHidden && viewMode !== 'manual' && Boolean(_modePanelOpen[view]);
                if (panel) {
                    panel.classList.toggle('open', open);
                    panel.classList.toggle('info-hidden', infoHidden);
                }
                const chev = document.getElementById(view + 'ModeChev');
                if (chev) {
                    chev.style.visibility = viewMode === 'manual' ? 'hidden' : 'visible';
                    chev.setAttribute('aria-expanded', open ? 'true' : 'false');
                }
                const lead = document.getElementById(view + 'ModeLead');
                const title = document.getElementById(view + 'ModeTitle');
                const sub = document.getElementById(view + 'ModeSub');
                const cd = document.getElementById(view + 'ModeCd');
                const meter = document.getElementById(view + 'ModeMeter');
                // Sesle: tek kumanda sağdaki mikrofon düğmesidir; görünümüne göre kendi çubuğunu gösterir.
                const voiceSlot = document.getElementById(view + 'ModeVoiceSlot');
                const isSade = view === 'sade';
                const toggleBtn = document.getElementById(isSade ? 'sadeVoiceListenToggleBtn' : 'voiceListenToggleBtn');
                const voiceBtn = document.getElementById(isSade ? 'sadeVoiceListenBtnText' : 'voiceListenBtnText');
                const bar = document.getElementById(isSade ? 'sadeVoiceListenBar' : 'voiceListenBar');
                bindModeLead(view);
                if (!lead || !title || !sub) return;
                lead.classList.remove('is-live', 'ring');
                lead.disabled = false;
                lead.style.display = viewMode === 'voice' ? 'none' : '';
                if (cd) cd.style.display = 'none';
                if (meter) meter.style.display = 'none';
                // Equalizer yalnızca Sesle modunda görünür (kapalı konumda da durum ışığı gibi çalışır).
                const eq = document.getElementById(view + 'ModeEq');
                if (eq) eq.classList.toggle('on', viewMode === 'voice');
                // Mikrofon çubuğu yalnızca Sesle modunda, açıklama görünürken gösterilir.
                if (voiceSlot) voiceSlot.style.display = (viewMode === 'voice' && !infoHidden) ? 'flex' : 'none';
                if (bar) bar.style.display = (viewMode === 'voice' && !infoHidden) ? 'flex' : 'none';
                if (toggleBtn) {
                    toggleBtn.classList.toggle('is-live', live);
                    toggleBtn.setAttribute('aria-pressed', viewMode === 'voice' ? (live ? 'true' : 'false') : 'false');
                    if (voiceBtn) {
                        voiceBtn.textContent = live
                            ? ((window.t ? window.t('voice_listen_stop') : '') || 'Durdur')
                            : ((window.t ? window.t('voice_listen_btn') : '') || 'Sesli Zikir');
                    }
                }
                if (viewMode === 'manual') {
                    lead.textContent = '✋';
                    title.textContent = modeText(MODE_LABELS.manual.titleKey, MODE_LABELS.manual.title);
                    sub.textContent = modeText(MODE_LABELS.manual.subKey, MODE_LABELS.manual.sub);
                } else if (viewMode === 'voice') {
                    // Mikrofon kumandası sağdaki düğmede.
                    lead.textContent = live ? '●' : '🎙️';
                    lead.classList.toggle('is-live', live);
                    title.innerHTML = '<span class="live-dot"' + (live ? '' : ' style="display:none"') + ' aria-hidden="true"></span>'
                        + '<span>' + escapeHtml(modeText(MODE_LABELS.voice.titleKey, MODE_LABELS.voice.title) + (live ? ' · ' + (window.t ? window.t('voice_listening_status') : 'Dinliyor…') : '')) + '</span>';
                    sub.textContent = voiceModeText();
                    if (meter) meter.style.display = 'block';
                } else {
                    lead.textContent = (typeof isAudioAutoCountRunning === 'function' && isAudioAutoCountRunning()) ? '⏸' : '▶';
                    lead.classList.add('ring');
                    // Başlık kısa ve sabit: uzun kâri adı alt satırda, taşma yapmasın.
                    title.textContent = '🔁 ' + modeText('audio_auto_count', MODE_LABELS.auto.title);
                    sub.innerHTML = (source ? '<span class="mode-src">' + escapeHtml(source) + '</span> · ' : '')
                        + '<b>' + (pauseMs > 0 ? (pauseMs / 1000) + ' s' : (window.t ? window.t('mode_auto_no_gap') : 'ara yok')) + '</b>'
                        + ' · <b>' + rate + 'x</b>';
                    if (cd) cd.style.display = '';
                }
            });
            updateModeCountdown();
            updateModeInfoRemaining();
            renderModeExtra(mode);
            try { if (typeof refreshModeMeterLive === 'function') refreshModeMeterLive(); } catch (_) {}
            // Otomatik paneli ses kaydı olmayan bir duada açıldıysa: bir kez
            // ekleme ekranına yönlendir (döngü olmasın diye açılış başına 1 kez).
            const anyOpen = (mode === 'auto') && (_modePanelOpen.dua || _modePanelOpen.sade);
            if (anyOpen && !_autoGatePrompted) {
                _autoGatePrompted = true;
                if (typeof ensureAudioForAutoMode === 'function') ensureAudioForAutoMode();
            } else if (!anyOpen) {
                _autoGatePrompted = false;
            }
        }
        function updateModeCountdown() {
            const mode = getProgressMode();
            const total = (typeof duaAudioDuration !== 'undefined') ? Number(duaAudioDuration) || 0 : 0;
            const t = (typeof duaAudioEl !== 'undefined' && duaAudioEl) ? Number(duaAudioEl.currentTime) || 0 : 0;
            const p = total > 0 ? Math.max(0, Math.min(100, (t / total) * 100)) : 0;
            MODE_VIEWS.forEach((view) => {
                const lead = document.getElementById(view + 'ModeLead');
                if (lead) lead.style.setProperty('--p', p.toFixed(1));
                const cd = document.getElementById(view + 'ModeCd');
                if (!cd) return;
                // Sesle modunda bu rozet 5 sn'lik kapanma geri sayımını gösterir.
                if (mode !== 'auto') { cd.textContent = ''; return; }
                cd.textContent = isDuaAudioPlaying() ? ('▸ ' + Math.round(100 - p) + '%') : '▶';
            });
        }
        function modeLeadAction() {
            const mode = getProgressMode();
            if (mode === 'voice') { toggleVoiceListening(); return; }
            if (mode === 'auto') { toggleDuaAudio(); return; }
            if (typeof increment === 'function') increment(null);
        }
        // Eski "Otomatik Zikir" düğmesi: modu bozmadan açma/kapama.
        function toggleModeAutoCount() {
            if (typeof state === 'undefined' || !state) return;
            if (getProgressMode() !== 'auto') {
                // Ses yoksa modu açmadan ses ekleme ekranına götür.
                if (typeof ensureAudioForAutoMode === 'function' && !ensureAudioForAutoMode()) return;
                state.audioAutoCount = true;
                setProgressMode('auto');
                syncModePanel();
                return;
            }
            toggleAudioAutoCount();
            syncModePanel();
        }
        function renderModeExtra(mode) {
            MODE_VIEWS.forEach((view) => {
                const viewMode = (view === 'sade' && mode === 'auto') ? 'manual' : mode;
                const box = document.getElementById(view + 'ModeExtra');
                if (!box) return;
                const open = _modeInfoVisible && viewMode !== 'manual' && Boolean(_modePanelOpen[view]);
                const sig = viewMode + '|' + (open ? 1 : 0) + '|' + ((typeof getVoiceListenMode === 'function') ? getVoiceListenMode() : '')
                    + '|' + ((typeof getAudioRepeatPauseMs === 'function') ? getAudioRepeatPauseMs() : 0)
                    + '|' + ((typeof getAudioPlaybackRate === 'function') ? getAudioPlaybackRate() : 1)
                    + '|' + currentAudioSourceLabel() + '|' + (typeof isAudioAutoCountEnabled === 'function' && isAudioAutoCountEnabled() ? 1 : 0);
                if (box.dataset.sig === sig) return;
                box.dataset.sig = sig;
                if (!open) { box.innerHTML = ''; return; }
                if (viewMode === 'voice') {
                    const vm = getVoiceListenMode();
                    box.innerHTML =
                        '<div class="mode-label">' + escapeHtml(window.t ? window.t('voice_mode_label') : 'Dinleme Modu') + '</div>'
                        + '<div class="mode-chips" style="margin-bottom:6px;">'
                        + '<button type="button" class="mode-chip' + (vm === 'word' ? ' on' : '') + '" data-on-click="setVoiceListenMode" data-arg0="word">🗣️ ' + escapeHtml(window.t ? window.t('voice_mode_word') : 'Kelime Tanıma') + '</button>'
                        + '<button type="button" class="mode-chip' + (vm === 'rhythm' ? ' on' : '') + '" data-on-click="setVoiceListenMode" data-arg0="rhythm">〰️ ' + escapeHtml(window.t ? window.t('voice_mode_rhythm') : 'Hızlı Ritim') + '</button>'
                        + '</div>'
                        + '<div class="mode-chips"><button type="button" class="mode-chip" data-on-click="openVoiceListenSettings">⚙️ ' + escapeHtml(window.t ? window.t('voice_settings_title') : 'Sesli Zikir Ayarları') + ' (dil, hassasiyet)</button></div>';
                    return;
                }
                const pauseMs = getAudioRepeatPauseMs();
                const rate = getAudioPlaybackRate();
                const autoOn = (typeof isAudioAutoCountEnabled === 'function') && isAudioAutoCountEnabled();
                const src = currentAudioSourceLabel();
                box.innerHTML =
                    '<div class="mode-chips" style="margin-bottom:6px;">'
                    + '<button type="button" class="mode-chip' + (autoOn ? ' on' : '') + '" data-on-click="toggleModeAutoCount">' + (autoOn ? '⏸' : '▶') + ' ' + escapeHtml(window.t ? window.t('audio_auto_count') : 'Otomatik Zikir') + '</button>'
                    + '<button type="button" class="mode-chip wide" data-on-click="openAudioLabelAction">🎧 ' + escapeHtml(window.t ? window.t('mode_auto_pick_source') : 'Kaynak / Kâri') + (src ? ' · ' + escapeHtml(src) : '') + '</button>'
                    + '</div>'
                    + '<div class="mode-label">' + escapeHtml(window.t ? window.t('audio_pause_label') : 'Tekrar Arası Bekleme') + '</div>'
                    + '<div class="mode-chips">' + [0, 500, 1000, 2000].map((p) => '<button type="button" class="mode-chip' + (pauseMs === p ? ' on' : '') + '" data-on-click="setAudioRepeatPauseMs" data-arg0="' + p + '">' + (p === 0 ? (window.t ? window.t('mode_auto_no_gap') : 'ara yok') : (p / 1000) + ' s') + '</button>').join('') + '</div>'
                    + '<div class="mode-label">' + escapeHtml(window.t ? window.t('audio_speed_label') : 'Okuma Hızı') + '</div>'
                    + '<div class="mode-chips">' + [0.8, 1, 1.25].map((r) => '<button type="button" class="mode-chip' + (rate === r ? ' on' : '') + '" data-on-click="setAudioPlaybackRate" data-arg0="' + r + '">' + r + 'x</button>').join('') + '</div>';
            });
        }
        function openModeSegSettings(mode) {
            const isSayacActive = (typeof state !== 'undefined' && state && state.activeListId === 'list_sayac');
            if (isSayacActive && mode === 'auto') mode = 'manual';
            const eski = document.getElementById('modeSegSettingsOverlay');
            if (eski) eski.remove();
            const m = document.createElement('div');
            m.id = 'modeSegSettingsOverlay';
            m.onclick = (e) => { if (e.target === m) m.remove(); };
            m.style.cssText = 'position:fixed; inset:0; z-index:9500; background:rgba(0,0,0,.6); display:flex; align-items:flex-end; justify-content:center;';
            const chip = (active, actionAttrs, label) =>
                '<button type="button" ' + actionAttrs + ' style="flex:1; padding:10px 6px; border-radius:10px; border:1px solid ' + (active ? 'var(--accent)' : 'rgba(255,255,255,0.14)') + '; background:' + (active ? 'var(--accent)' : 'rgba(255,255,255,0.06)') + '; color:' + (active ? '#fff' : 'var(--text)') + '; font-size:0.82rem; font-weight:700; cursor:pointer;">' + label + '</button>';
            let extra = '';
            if (mode === 'voice') {
                const vm = (typeof getVoiceListenMode === 'function') ? getVoiceListenMode() : 'word';
                extra = '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('voice_mode_label') : 'Dinleme Modu') + '</div>'
                    + '<div style="display:flex; gap:8px; margin-bottom:12px;">'
                    + chip(vm === 'word', 'data-on-click="modeCloseSetVoiceMode" data-arg0="word"', '🗣️ ' + escapeHtml(window.t ? window.t('voice_mode_word') : 'Kelime'))
                    + chip(vm === 'rhythm', 'data-on-click="modeCloseSetVoiceMode" data-arg0="rhythm"', '〰️ ' + escapeHtml(window.t ? window.t('voice_mode_rhythm') : 'Ritim'))
                    + '</div>'
                    + '<button type="button" data-on-click="modeCloseOpenVoiceSettings" style="width:100%; padding:11px; margin-bottom:12px; border-radius:12px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.12); color:var(--text); font-weight:700; font-size:0.86rem; cursor:pointer;">⚙️ ' + escapeHtml(window.t ? window.t('voice_settings_title') : 'Sesli Zikir Ayarları') + '</button>';
            } else if (mode === 'auto') {
                const pauseMs = getAudioRepeatPauseMs();
                const rate = getAudioPlaybackRate();
                const src = currentAudioSourceLabel();
                extra = '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('audio_pause_label') : 'Tekrar Arası Bekleme') + '</div>'
                    + '<div style="display:flex; gap:8px; margin-bottom:12px;">' + [0, 500, 1000, 2000].map((p) => chip(pauseMs === p, 'data-on-click="modeSetAudioPause" data-arg0="' + p + '"', p === 0 ? (window.t ? window.t('mode_auto_no_gap') : 'ara yok') : (p / 1000) + ' s')).join('') + '</div>'
                    + '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('audio_speed_label') : 'Okuma Hızı') + '</div>'
                    + '<div style="display:flex; gap:8px; margin-bottom:12px;">' + [0.8, 1, 1.25].map((r) => chip(rate === r, 'data-on-click="modeSetAudioRate" data-arg0="' + r + '"', r + 'x')).join('') + '</div>'
                    + '<button type="button" data-on-click="modeCloseOpenAudioLabel" style="width:100%; padding:11px; margin-bottom:12px; border-radius:12px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.12); color:var(--text); font-weight:700; font-size:0.86rem; cursor:pointer;">🎧 ' + escapeHtml(window.t ? window.t('mode_auto_pick_source') : 'Kaynak / Kâri Seç') + (src ? ' · ' + escapeHtml(src) : '') + '</button>';
            }
            m.innerHTML = '<div style="width:100%; max-width:520px; background:var(--card); border-radius:20px 20px 0 0; padding:18px 16px calc(18px + env(safe-area-inset-bottom, 0px)); max-height:80vh; overflow-y:auto;">'
                + '<div style="font-size:1.05rem; font-weight:800; color:var(--text); margin-bottom:12px;">' + escapeHtml(window.t ? window.t('mode_sheet_title') : 'İlerleme Türü') + '</div>'
                + '<div style="display:flex; gap:6px; margin-bottom:12px;">'
                + chip(mode === 'manual', 'data-on-click="setProgressMode" data-arg0="manual"', '✋ ' + escapeHtml(MODE_LABELS.manual.tr))
                + chip(mode === 'voice', 'data-on-click="setProgressMode" data-arg0="voice"', '🎙️ ' + escapeHtml(MODE_LABELS.voice.tr))
                + (isSayacActive ? '' : chip(mode === 'auto', 'data-on-click="setProgressMode" data-arg0="auto"', '🔁 ' + escapeHtml(MODE_LABELS.auto.tr)))
                + '</div>'
                + '<div style="font-size:0.78rem; line-height:1.45; color:var(--muted); background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:10px 12px; margin-bottom:12px;">'
                + escapeHtml(window.t ? window.t('mode_sheet_hint') : 'Sayaç seçilen türe göre ilerler: büyük düğmeye basış, mikrofonun duyduğu zikir ya da ses kaydının her okunuşu.')
                + '</div>'
                + extra
                + '<button type="button" data-on-click="removeById" data-arg0="modeSegSettingsOverlay" style="width:100%; padding:12px; background:rgba(255,255,255,0.08); color:var(--text); border:1px solid rgba(255,255,255,0.12); border-radius:12px; font-weight:700; cursor:pointer;">' + escapeHtml(window.t ? window.t('btn_close') : 'Kapat') + '</button>'
                + '</div>';
            document.body.appendChild(m);
        }

        const AUDIO_ADD_COLLAPSE_MS = 7000;
        let _audioAddCollapseTimer = null;
        let _audioAddPromptKey = '';
        function setAudioAddCollapsed(collapsed) {
            ['duaAudioAddRow', 'sadeAudioAddRow'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.classList.toggle('collapsed', !!collapsed);
            });
            ['duaAudioBar', 'sadeAudioBar'].forEach(id => {
                const bar = document.getElementById(id);
                if (bar) bar.classList.toggle('audio-add-collapsed', !!collapsed);
            });
            if (collapsed && typeof setTimeout === 'function') {
                setTimeout(() => {
                    if (typeof fitTextToScreen === 'function') fitTextToScreen();
                    if (typeof updateDuaScrollHint === 'function') updateDuaScrollHint();
                }, 360);
            }
        }
        function clearAudioAddCollapseTimer(resetPromptKey) {
            if (_audioAddCollapseTimer) {
                clearTimeout(_audioAddCollapseTimer);
                _audioAddCollapseTimer = null;
            }
            if (resetPromptKey) {
                _audioAddPromptKey = '';
                setAudioAddCollapsed(false);
            }
        }
        function scheduleAudioAddAutoCollapse(promptKey) {
            if (!promptKey || promptKey === _audioAddPromptKey) return;
            clearAudioAddCollapseTimer(false);
            _audioAddPromptKey = promptKey;
            setAudioAddCollapsed(false);
            if (typeof setTimeout === 'function') {
                _audioAddCollapseTimer = setTimeout(() => {
                    _audioAddCollapseTimer = null;
                    setAudioAddCollapsed(true);
                }, AUDIO_ADD_COLLAPSE_MS);
            }
        }
        function expandAudioAddPrompt() {
            clearAudioAddCollapseTimer(false);
            setAudioAddCollapsed(false);
            if (typeof setTimeout === 'function') {
                _audioAddCollapseTimer = setTimeout(() => {
                    _audioAddCollapseTimer = null;
                    setAudioAddCollapsed(true);
                }, AUDIO_ADD_COLLAPSE_MS);
            }
            if (typeof fitTextToScreen === 'function') fitTextToScreen();
            if (typeof updateDuaScrollHint === 'function') updateDuaScrollHint();
        }
        function updateAudioBar(it, isSayacFlag) {
            // The library can finish loading while the TV already streams a verse.
            if (window.__ZIKIRMATIK_IS_TV__ && String(duaAudioKey).startsWith('tv|')) return;
            const bar = document.getElementById('duaAudioBar');
            const playerRow = document.getElementById('duaAudioPlayerRow');
            const addRow = document.getElementById('duaAudioAddRow');
            const sadeBar = document.getElementById('sadeAudioBar');
            const sadeAddRow = document.getElementById('sadeAudioAddRow');
            const sadePlayerRow = document.getElementById('sadeAudioPlayerRow');
            const voiceBar = document.getElementById('voiceListenBar');
            const sadeVoiceBar = document.getElementById('sadeVoiceListenBar');
            syncAudioControlPills();
            // Mod paneli yoksa (ör. test koşumu) maliyeti yoktur: hemen döner.
            if (typeof syncModePanel === 'function') syncModePanel();
            if (typeof syncVoiceListenUI === 'function') syncVoiceListenUI();
            if (typeof isVoiceListeningActive === 'function' && isVoiceListeningActive() && typeof syncVoiceActiveItemStamp === 'function') {
                syncVoiceActiveItemStamp(isSayacFlag ? null : it);
            }

            const modeAllowsVoiceBar = typeof getProgressMode !== 'function'
                || (getProgressMode() === 'voice' && (typeof _modeInfoVisible === 'undefined' || _modeInfoVisible));
            if (isSayacFlag) {
                if (bar) bar.style.display = 'none';
                if (sadeBar) sadeBar.style.display = 'none';
                if (voiceBar) voiceBar.style.display = 'none';
                if (sadeVoiceBar) sadeVoiceBar.style.display = modeAllowsVoiceBar ? 'flex' : 'none';
                clearAudioAddCollapseTimer(true);
                if (duaAudioKey || (typeof isDuaAudioPlaying === 'function' && isDuaAudioPlaying())) stopDuaAudio();
                return;
            }

            if (sadeBar) sadeBar.style.display = 'none';
            if (sadeVoiceBar) sadeVoiceBar.style.display = 'none';
            if (voiceBar) voiceBar.style.display = (it && modeAllowsVoiceBar) ? 'flex' : 'none';
            if (!bar) return;
            if (!it) { bar.style.display = 'none'; clearAudioAddCollapseTimer(true); stopDuaAudio(); return; }

            const builtIn = hasBuiltInDuaAudio(it);
            const userKey = getUserAudioItemKey(it, false);
            const userHas = !builtIn && hasUserAudio(userKey);

            if (!builtIn && !userHas) {
                if (duaAudioKey) stopDuaAudio();
                if (userKey) {
                    bar.style.display = 'flex';
                    if (playerRow) playerRow.style.display = 'none';
                    if (addRow) addRow.style.display = 'block';
                    scheduleAudioAddAutoCollapse('dua|' + userKey);
                } else {
                    bar.style.display = 'none';
                    clearAudioAddCollapseTimer(true);
                }
                return;
            }

            clearAudioAddCollapseTimer(true);
            bar.style.display = 'flex';
            if (playerRow) playerRow.style.display = 'flex';
            if (addRow) addRow.style.display = 'none';

            const sesKlibi = it && it.ses;
            const ar = audioAralik(it);
            const anahtar = userHas
                ? ('user|' + userKey)
                : (sesKlibi ? ('zikir|' + it.ses) : (getAudioKari() + '|' + ar.sure + '|' + ar.bas));
            let otoDevamBasladi = false;
            if (duaAudioKey && duaAudioKey !== anahtar) {
                // Dua geçişi (hedef dolunca otomatik ilerleme, ok/kaydırma): kullanıcı
                // sesi ⏸ ile kapatmadıysa tilavet yeni duada kendiliğinden sürer.
                const otoDevam = duaAudioOtoDevam;
                const autoCounting = duaAudioAutoCounting;
                stopDuaAudio();
                if (otoDevam) {
                    duaAudioOtoDevam = true;
                    duaAudioAutoCounting = autoCounting && isAudioAutoCountEnabled();
                    if (duaAudioAutoCounting) acquireAudioWakeLock();
                    duaAudioKey = anahtar;
                    if (userHas) {
                        userAudioCal(userKey);
                    } else if (sesKlibi) {
                        zikirCal(it.ses);
                    } else {
                        duaAudioSonAyet = ar.son;
                        duaAudioBasAyet = ar.bas;
                        ayetCal(ar.sure, ar.bas);
                    }
                    otoDevamBasladi = true;
                }
            }
            if (!otoDevamBasladi && (!duaAudioEl || (duaAudioEl.paused && !duaAudioRepeatTimer))) {
                if (userHas) setDuaAudioLabel('🎙️ ' + (window.t ? window.t('audio_my_voice') : 'Kendi Sesim') + ' ▾');
                else setDuaAudioLabel(sesKlibi ? '🎧 ▾' : '🎧 ' + kariAdi(duaAudioFiiliKari || getAudioKari()) + ' ▾');
            }
        }
        function openAudioLabelAction() {
            const { isSayacFlag, it, userKey } = resolveActiveAudioTarget();
            if (isSayacFlag || (!hasBuiltInDuaAudio(it) && userKey)) {
                if (userKey) openUserAudioModal(userKey);
                return;
            }
            if (it && it.ses) return;
            openKariPicker();
        }
        function openCurrentUserAudioModal(initialAction) {
            const { isSayacFlag, it, userKey } = resolveActiveAudioTarget();
            const key = userKey || (isSayacFlag ? 'sade_sayac' : '');
            if (!key) return;
            openUserAudioModal(key, initialAction);
        }
        // Otomatik zikir bir ses kaydı gerektirir. Ses yoksa modu açmak yerine
        // doğrudan "ses kaydı ekle" ekranını aç.
        function ensureAudioForAutoMode(opts) {
            if (typeof resolveActiveAudioTarget !== 'function') return true;
            let t;
            try { t = resolveActiveAudioTarget(); } catch (_) { return true; }
            const key = t.userKey || (t.isSayacFlag ? 'sade_sayac' : '');
            const hasAudio = Boolean(
                (t.it && hasBuiltInDuaAudio(t.it)) ||
                (key && hasUserAudio(key))
            );
            if (hasAudio) return true;
            if (typeof state !== 'undefined' && state) state.audioAutoCount = false;
            if (typeof showToast === 'function') {
                showToast(window.t ? window.t('audio_needed_for_auto') : '🔁 Otomatik zikir için bu duanın ses kaydı olmalı — kendi sesinizi ekleyin');
            }
            if (typeof clearAudioAddCollapseTimer === 'function') {
                try { clearAudioAddCollapseTimer(false); } catch (_) {}
            }
            if (typeof expandAudioAddPrompt === 'function') { try { expandAudioAddPrompt(); } catch (_) {} }
            if (typeof syncAudioControlPills === 'function') { try { syncAudioControlPills(); } catch (_) {} }
            if (typeof save === 'function') { try { save(); } catch (_) {} }
            // Ses ekleme ekranını aç. openUserAudioModal yoksa eski giriş noktasına düş.
            if (key && typeof openUserAudioModal === 'function') {
                try { openUserAudioModal(key, 'record'); } catch (_) {}
            } else if (typeof openCurrentUserAudioModal === 'function') {
                try { openCurrentUserAudioModal('record'); } catch (_) {}
            }
            if (typeof syncModePanel === 'function') { try { syncModePanel(); } catch (_) {} }
            return false;
        }

        function toggleAudioAutoCount() {
            if (typeof state === 'undefined' || !state) return;
            // Açmaya çalışıyorsak ses kaydı var mı? Yoksa mod açılmaz, ekleme ekranı çıkar.
            if (!state.audioAutoCount && typeof ensureAudioForAutoMode === 'function' && !ensureAudioForAutoMode()) {
                if (typeof showToast === 'function') {
                    showToast(window.t ? window.t('audio_needed_for_auto') : '🔁 Otomatik zikir için bu duanın ses kaydı olmalı — kendi sesinizi ekleyin');
                }
                return;
            }
            state.audioAutoCount = !state.audioAutoCount;
            if (!state.audioAutoCount) {
                duaAudioAutoCounting = false;
                if (duaAudioRepeatTimer) { clearTimeout(duaAudioRepeatTimer); duaAudioRepeatTimer = null; if (!duaAudioEl || duaAudioEl.paused) setDuaAudioBtn('▶'); }
                releaseAudioWakeLock();
            } else if (duaAudioEl && !duaAudioEl.paused) {
                duaAudioAutoCounting = true;
                acquireAudioWakeLock();
            }
            syncAudioControlPills();
            if (typeof syncModePanel === 'function') syncModePanel();
            if (typeof save === 'function') save();
            if (typeof showToast === 'function') {
                showToast(state.audioAutoCount
                    ? (window.t ? window.t('audio_auto_count_on') : '🔁 Otomatik zikir açık')
                    : (window.t ? window.t('audio_auto_count_off') : '🔁 Otomatik zikir kapalı'));
            }
        }
        function setAudioRepeatPauseMs(ms) {
            if (typeof state === 'undefined' || !state) return;
            state.audioRepeatPauseMs = normalizeAudioRepeatPauseMs(ms);
            syncAudioControlPills();
            if (typeof syncModePanel === 'function') syncModePanel();
            if (typeof save === 'function') save();
            const ov = document.getElementById('audioRepeatSettingsOverlay');
            if (ov) openAudioRepeatSettings();
        }
        function setAudioPlaybackRate(rate) {
            if (typeof state === 'undefined' || !state) return;
            state.audioPlaybackRate = normalizeAudioPlaybackRate(rate);
            if (duaAudioEl) { try { duaAudioEl.playbackRate = state.audioPlaybackRate; } catch (_) {} }
            syncAudioControlPills();
            if (typeof syncModePanel === 'function') syncModePanel();
            if (typeof save === 'function') save();
            const ov = document.getElementById('audioRepeatSettingsOverlay');
            if (ov) openAudioRepeatSettings();
        }
        function openAudioRepeatSettings() {
            const eski = document.getElementById('audioRepeatSettingsOverlay');
            if (eski) eski.remove();
            const m = document.createElement('div');
            m.id = 'audioRepeatSettingsOverlay';
            m.onclick = (e) => { if (e.target === m) m.remove(); };
            m.style.cssText = 'position:fixed; inset:0; z-index:9500; background:rgba(0,0,0,.6); display:flex; align-items:flex-end; justify-content:center;';
            const autoOn = isAudioAutoCountEnabled();
            const curPause = getAudioRepeatPauseMs();
            const curRate = getAudioPlaybackRate();
            const pauses = [0, 500, 1000, 2000];
            const rates = [0.8, 1, 1.25];
            const chip = (active, actionAttrs, label) =>
                '<button type="button" ' + actionAttrs + ' style="flex:1; padding:10px 6px; border-radius:10px; border:1px solid ' + (active ? 'var(--accent)' : 'rgba(255,255,255,0.14)') + '; background:' + (active ? 'var(--accent)' : 'rgba(255,255,255,0.06)') + '; color:' + (active ? '#fff' : 'var(--text)') + '; font-size:0.85rem; font-weight:700; cursor:pointer;">' + label + '</button>';
            m.innerHTML = '<div style="width:100%; max-width:520px; background:var(--card); border-radius:20px 20px 0 0; padding:18px 16px calc(18px + env(safe-area-inset-bottom, 0px)); max-height:75vh; overflow-y:auto;">'
                + '<div style="font-size:1.05rem; font-weight:800; color:var(--text); margin-bottom:14px;">🔁 ' + escapeHtml(window.t ? window.t('audio_opts_title') : 'Otomatik Zikir Ayarları') + '</div>'
                + '<button type="button" data-on-click="toggleAudioAutoAndRefresh" style="width:100%; display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-radius:12px; border:1px solid ' + (autoOn ? 'var(--accent)' : 'rgba(255,255,255,0.12)') + '; background:' + (autoOn ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.05)') + '; color:var(--text); font-weight:700; font-size:0.92rem; cursor:pointer; margin-bottom:14px;">'
                + '<span>🔁 ' + escapeHtml(window.t ? window.t('audio_auto_count') : 'Otomatik Zikir') + '</span>'
                + '<span style="padding:4px 10px; border-radius:999px; background:' + (autoOn ? 'var(--accent)' : 'rgba(255,255,255,0.12)') + '; color:#fff; font-size:0.78rem;">' + (autoOn ? 'ON' : 'OFF') + '</span>'
                + '</button>'
                + '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('audio_pause_label') : 'Tekrar Arası Bekleme') + '</div>'
                + '<div style="display:flex; gap:8px; margin-bottom:14px;">' + pauses.map(p => chip(curPause === p, 'data-on-click="setAudioRepeatPauseMs" data-arg0="' + p + '"', (p / 1000) + ' s')).join('') + '</div>'
                + '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('audio_speed_label') : 'Okuma Hızı') + '</div>'
                + '<div style="display:flex; gap:8px; margin-bottom:16px;">' + rates.map(r => chip(curRate === r, 'data-on-click="setAudioPlaybackRate" data-arg0="' + r + '"', r + 'x')).join('') + '</div>'
                + '<button type="button" data-on-click="removeById" data-arg0="audioRepeatSettingsOverlay" style="width:100%; padding:12px; background:rgba(255,255,255,0.08); color:var(--text); border:1px solid rgba(255,255,255,0.12); border-radius:12px; font-weight:700; cursor:pointer;">' + escapeHtml(window.t ? window.t('btn_close') : 'Kapat') + '</button>'
                + '</div>';
            document.body.appendChild(m);
        }
        function clearUserAudioPreview() {
            if (_userAudioPreviewEl) {
                try { _userAudioPreviewEl.pause(); _userAudioPreviewEl.removeAttribute('src'); _userAudioPreviewEl.load(); } catch (_) {}
                _userAudioPreviewEl = null;
            }
            if (_userAudioRecPreviewUrl) {
                try { URL.revokeObjectURL(_userAudioRecPreviewUrl); } catch (_) {}
                _userAudioRecPreviewUrl = '';
            }
        }
        function stopUserAudioRecording(discard) {
            if (_userAudioRecTimer) { clearInterval(_userAudioRecTimer); _userAudioRecTimer = null; }
            if (_userAudioRecorder) {
                try {
                    if (discard) _userAudioRecorder._discardOnStop = true;
                    if (_userAudioRecorder.state === 'recording') _userAudioRecorder.stop();
                } catch (_) {}
            }
            if (_userAudioRecStream) {
                try { _userAudioRecStream.getTracks().forEach(tr => tr.stop()); } catch (_) {}
                _userAudioRecStream = null;
            }
        }
        function closeUserAudioModal() {
            stopUserAudioRecording(true);
            clearUserAudioPreview();
            _userAudioDraftBlob = null;
            _userAudioDraftMime = '';
            _userAudioModalItemKey = '';
            const ov = document.getElementById('userAudioModalOverlay');
            if (ov) ov.remove();
        }
        function _updateUserAudioModalUI() {
            const recBtn = document.getElementById('userAudioRecBtn');
            const timerEl = document.getElementById('userAudioRecTimer');
            const previewBtn = document.getElementById('userAudioPreviewBtn');
            const saveBtn = document.getElementById('userAudioSaveBtn');
            const recActive = isUserAudioRecording();
            if (recBtn) {
                recBtn.textContent = recActive
                    ? ('⏹ ' + (window.t ? window.t('audio_record_stop') : 'Kaydı Durdur'))
                    : ('🎙️ ' + (window.t ? window.t('audio_record_start') : 'Kayda Başla'));
                recBtn.style.background = recActive ? '#ef4444' : 'var(--accent)';
            }
            if (timerEl) {
                const mm = String(Math.floor(_userAudioRecSec / 60)).padStart(2, '0');
                const ss = String(_userAudioRecSec % 60).padStart(2, '0');
                timerEl.textContent = recActive ? ('● ' + mm + ':' + ss + ' / 01:00') : (_userAudioDraftBlob ? ('✓ ' + (Math.max(1, Math.round(_userAudioDraftBlob.size / 1024))) + ' KB') : '');
            }
            const hasDraft = Boolean(_userAudioDraftBlob && _userAudioDraftBlob.size > 0);
            if (previewBtn) previewBtn.style.display = hasDraft ? 'inline-flex' : 'none';
            if (saveBtn) {
                saveBtn.disabled = !hasDraft || recActive;
                saveBtn.style.opacity = saveBtn.disabled ? '0.45' : '1';
            }
        }
        async function toggleUserAudioRecord() {
            if (typeof stopVoiceListening === 'function' && isVoiceListeningActive()) stopVoiceListening();
            if (isUserAudioRecording()) {
                stopUserAudioRecording(false);
                return;
            }
            clearUserAudioPreview();
            _userAudioDraftBlob = null;
            _userAudioDraftMime = '';
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof MediaRecorder === 'undefined') {
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
                return;
            }
            try {
                const generation = _userAudioGeneration;
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (generation !== _userAudioGeneration || document.hidden) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }
                _userAudioRecStream = stream;
                const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
                const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
                _userAudioRecorder = rec;
                _userAudioRecChunks = [];
                _userAudioRecSec = 0;
                rec._discardOnStop = false;
                rec.ondataavailable = (ev) => {
                    if (generation === _userAudioGeneration && !rec._discardOnStop && ev?.data?.size) _userAudioRecChunks.push(ev.data);
                };
                rec.onstop = () => {
                    if (generation !== _userAudioGeneration || rec !== _userAudioRecorder) {
                        stream.getTracks().forEach(track => track.stop());
                        return;
                    }
                    if (_userAudioRecTimer) { clearInterval(_userAudioRecTimer); _userAudioRecTimer = null; }
                    if (_userAudioRecStream) {
                        try { _userAudioRecStream.getTracks().forEach(tr => tr.stop()); } catch (_) {}
                        _userAudioRecStream = null;
                    }
                    const wasDiscarded = !!rec._discardOnStop;
                    const finalMime = rec.mimeType || mime || 'audio/webm';
                    const chunks = _userAudioRecChunks.slice();
                    _userAudioRecChunks = [];
                    _userAudioRecorder = null;
                    if (!wasDiscarded && chunks.length) {
                        _userAudioDraftBlob = new Blob(chunks, { type: finalMime });
                        _userAudioDraftMime = finalMime;
                    }
                    _updateUserAudioModalUI();
                };
                rec.start();
                _userAudioRecTimer = setInterval(() => {
                    _userAudioRecSec++;
                    if (_userAudioRecSec >= USER_AUDIO_MAX_RECORD_SEC) stopUserAudioRecording(false);
                    else _updateUserAudioModalUI();
                }, 1000);
                _updateUserAudioModalUI();
            } catch (_) {
                stopUserAudioRecording(true);
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
            }
        }
        function triggerUserAudioFilePick() {
            const inp = document.getElementById('userAudioFileInput');
            if (!inp) return;
            inp.value = '';
            inp.click();
        }
        function handleUserAudioFileSelected(ev) {
            const inp = ev && ev.target;
            const file = inp && inp.files && inp.files[0];
            if (inp) inp.value = '';
            if (!file) return;
            const maxBytes = (typeof USER_AUDIO_MAX_BYTES === 'number') ? USER_AUDIO_MAX_BYTES : (5 * 1024 * 1024);
            if (file.size > maxBytes) {
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_file_too_large') : 'Ses dosyası en fazla 5 MB olabilir.');
                return;
            }
            stopUserAudioRecording(true);
            clearUserAudioPreview();
            _userAudioDraftBlob = file.slice(0, file.size, file.type || 'audio/mpeg');
            _userAudioDraftMime = file.type || 'audio/mpeg';
            _updateUserAudioModalUI();
        }
        function toggleUserAudioPreview() {
            if (!_userAudioDraftBlob) return;
            if (_userAudioPreviewEl && !_userAudioPreviewEl.paused) {
                _userAudioPreviewEl.pause();
                const btn = document.getElementById('userAudioPreviewBtn');
                if (btn) btn.textContent = '▶';
                return;
            }
            clearUserAudioPreview();
            _userAudioRecPreviewUrl = URL.createObjectURL(_userAudioDraftBlob);
            _userAudioPreviewEl = new Audio(_userAudioRecPreviewUrl);
            const btn = document.getElementById('userAudioPreviewBtn');
            if (btn) btn.textContent = '⏸';
            _userAudioPreviewEl.addEventListener('ended', () => {
                if (btn) btn.textContent = '▶';
            });
            ensureSpeakerOutput();
            _userAudioPreviewEl.play().catch(() => { if (btn) btn.textContent = '▶'; });
        }
        async function confirmSaveUserAudio() {
            if (!_userAudioModalItemKey || !_userAudioDraftBlob || isUserAudioRecording()) return;
            const saveBtn = document.getElementById('userAudioSaveBtn');
            if (saveBtn) saveBtn.disabled = true;
            try {
                const res = await saveUserAudio(_userAudioModalItemKey, _userAudioDraftBlob, _userAudioDraftMime);
                closeUserAudioModal();
                if (typeof updateUI === 'function') updateUI();
                if (typeof showToast === 'function') {
                    showToast(res && res.syncedToDrive
                        ? (window.t ? window.t('audio_saved_drive') : 'Ses kaydedildi — Otomatik Zikir kullanıma hazır.')
                        : (window.t ? window.t('audio_saved_ram') : 'Ses bu oturum için eklendi. Google Drive bağlamazsanız bir dahaki sefer sesi tekrar eklemeniz gerekir.'));
                }
            } catch (err) {
                if (saveBtn) saveBtn.disabled = false;
                if (typeof showToast === 'function') showToast((err && err.message) || 'Ses kaydedilemedi');
            }
        }
        async function confirmDeleteUserAudio() {
            const key = _userAudioModalItemKey;
            if (!key) return;
            await deleteUserAudio(key);
            closeUserAudioModal();
            if (typeof updateUI === 'function') updateUI();
            if (typeof showToast === 'function') showToast(window.t ? window.t('audio_deleted') : 'Ses kaydı silindi.');
        }
        function openUserAudioModal(itemKey, initialAction) {
            const key = userAudioSafeKey(itemKey);
            if (!key) return;
            closeUserAudioModal();
            _userAudioModalItemKey = key;
            const driveOn = (typeof driveIsConnected === 'function' && driveIsConnected());
            const existing = hasUserAudio(key);
            const m = document.createElement('div');
            m.id = 'userAudioModalOverlay';
            m.onclick = (e) => { if (e.target === m) closeUserAudioModal(); };
            m.style.cssText = 'position:fixed; inset:0; z-index:9500; background:rgba(0,0,0,.65); display:flex; align-items:flex-end; justify-content:center;';
            const storageNote = driveOn
                ? (window.t ? window.t('audio_storage_drive') : 'Kayıt kendi Google Drive alanınızda saklanır; telefon hafızasına yazılmaz.')
                : (window.t ? window.t('audio_storage_ram') : 'Google Drive bağlı değil — uygulamayı kapatınca bu ses silinir. Drive bağlantısı yapmazsanız bir dahaki sefer sesi tekrar eklemeniz gerekir.');
            m.innerHTML = '<div style="width:100%; max-width:520px; background:var(--card); border-radius:20px 20px 0 0; padding:18px 16px calc(18px + env(safe-area-inset-bottom, 0px)); max-height:80vh; overflow-y:auto;">'
                + '<div style="font-size:1.05rem; font-weight:800; color:var(--text); margin-bottom:6px;">🎙️ ' + escapeHtml(window.t ? window.t('audio_modal_title') : 'Otomatik Zikir için Ses Ekle') + '</div>'
                + '<div style="font-size:0.82rem; line-height:1.45; color:var(--text); margin-bottom:10px;">' + escapeHtml(window.t ? window.t('audio_modal_desc') : 'Kendi sesinizi kaydedebilir veya başka bir kaynaktan ses dosyası seçebilirsiniz. Ses eklendiğinde Otomatik Zikir aktif olur.') + '</div>'
                + '<div style="font-size:0.8rem; line-height:1.45; color:var(--muted); background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:10px 12px; margin-bottom:12px;">'
                + escapeHtml(storageNote)
                + (!driveOn ? '<div style="margin-top:8px;"><button type="button" data-on-click="closeUserAudioAndDriveConnect" style="padding:6px 12px; border-radius:8px; border:1px solid var(--accent); background:transparent; color:var(--accent); font-size:0.78rem; font-weight:700; cursor:pointer;">☁️ ' + escapeHtml(window.t ? window.t('audio_connect_drive_btn') : 'Google Drive Bağla') + '</button></div>' : '')
                + '</div>'
                + '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">'
                + '<button id="userAudioRecBtn" type="button" data-on-click="toggleUserAudioRecord" style="padding:12px 10px; border-radius:12px; border:none; background:var(--accent); color:#fff; font-weight:700; font-size:0.88rem; cursor:pointer;">🎙️ ' + escapeHtml(window.t ? window.t('audio_record_start') : 'Kayda Başla') + '</button>'
                + '<button type="button" data-on-click="triggerUserAudioFilePick" style="padding:12px 10px; border-radius:12px; border:1px solid rgba(255,255,255,0.16); background:rgba(255,255,255,0.06); color:var(--text); font-weight:700; font-size:0.88rem; cursor:pointer;">📁 ' + escapeHtml(window.t ? window.t('audio_pick_file') : 'Ses Dosyası Seç') + '</button>'
                + '</div>'
                + '<div style="display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:36px; margin-bottom:12px;">'
                + '<span id="userAudioRecTimer" style="font-family:\'Courier New\', monospace; font-size:0.85rem; font-weight:700; color:var(--text);"></span>'
                + '<button id="userAudioPreviewBtn" type="button" data-on-click="toggleUserAudioPreview" style="display:none; align-items:center; justify-content:center; width:38px; height:38px; border-radius:50%; border:none; background:rgba(255,255,255,0.14); color:var(--text); font-weight:900; cursor:pointer;">▶</button>'
                + '</div>'
                + '<div style="display:flex; gap:8px;">'
                + '<button id="userAudioSaveBtn" type="button" disabled data-on-click="confirmSaveUserAudio" style="flex:1; padding:12px; border-radius:12px; border:none; background:var(--accent); color:#fff; font-weight:800; opacity:0.45; cursor:pointer;">💾 ' + escapeHtml(window.t ? window.t('audio_save_voice') : 'Sesi Kaydet') + '</button>'
                + (existing ? '<button type="button" data-on-click="confirmDeleteUserAudio" style="padding:12px 14px; border-radius:12px; border:1px solid rgba(239,68,68,0.45); background:rgba(239,68,68,0.14); color:#fca5a5; font-weight:700; cursor:pointer;">✕ ' + escapeHtml(window.t ? window.t('audio_delete_voice') : 'Kaydı Sil') + '</button>' : '')
                + '</div>'
                + '<button type="button" data-on-click="closeUserAudioModal" style="margin-top:10px; width:100%; padding:11px; background:rgba(255,255,255,0.08); color:var(--text); border:1px solid rgba(255,255,255,0.12); border-radius:12px; font-weight:700; cursor:pointer;">' + escapeHtml(window.t ? window.t('btn_close') : 'Kapat') + '</button>'
                + '</div>';
            document.body.appendChild(m);
            _updateUserAudioModalUI();
            if (initialAction === 'file') triggerUserAudioFilePick();
        }

        // ── SESLİ ZİKİR: Mikrofonla Sesli Zikir Sayma (Kelime Tanıma + Çevrimdışı Ritim) ──
        let _voiceListenActive = false;
        let _voiceListenRuntimeMode = '';
        let _voiceCustomPhrase = '';
        let _voiceUtteranceCounted = 0;
        let _voiceWebRec = null;
        let _voiceRhythmStream = null;
        let _voiceRhythmCtx = null;
        let _voiceRhythmAnalyser = null;
        let _voiceRhythmTimer = null;
        let _voiceMuteUntil = 0;
        let _voiceRhythmMuteUntil = 0;
        let _voiceActiveItemStamp = '';
        let _voiceLongState = { startedAt: 0, lastSpeechAt: 0, finalizedChars: 0, finalizedBodyHits: 0, utteranceBaseChars: 0 };
        let _voiceVadState = { speaking: false, speechStartAt: 0, lastLoudAt: 0, lastCountAt: 0, noiseFloor: 0.015, accumSpeechMs: 0 };
        const VOICE_NOISE_WORDS = new Set([
            'dua', 'duasi', 'zikir', 'zikri', 'tesbih', 'tesbihat', 'sabah', 'aksam',
            'namaz', 'suresi', 'sure', 'ayeti', 'ayet', 'okunus', 'sade', 'sayac',
            'alternatif', 'buyuk', 'kucuk', 'kisa', 'uzun', 've', 'ile', 'bir', 'icin', 'gunluk'
        ]);
        function resetVoiceItemProgress() {
            _voiceUtteranceCounted = 0;
            _voiceLongState = { startedAt: 0, lastSpeechAt: 0, finalizedChars: 0, finalizedBodyHits: 0, utteranceBaseChars: 0 };
            _voiceVadState.speaking = false;
            _voiceVadState.speechStartAt = 0;
            _voiceVadState.lastLoudAt = 0;
            _voiceVadState.accumSpeechMs = 0;
        }
        // Hedef dolduktan sonra zikir oturumu bitti mi?
        // • Sade sayaç (list_sayac): hedef tamamlandı → oturum bitti, mikrofon kapanır.
        // • Tek dua / kişisel liste: uygulama sıradaki duaya geçer → mikrofon açık kalır,
        //   kullanıcı sıradaki duayı da okumaya devam eder.
        function isVoiceSessionOverAfterGoal() {
            const listId = (typeof state !== 'undefined' && state) ? String(state.activeListId || '') : '';
            return listId === 'list_sayac';
        }
        function getVoiceActiveItemStamp(it) {
            const listId = (typeof state !== 'undefined' && state) ? String(state.activeListId || '') : '';
            const idx = (typeof state !== 'undefined' && state) ? String(state.active ?? 0) : '0';
            const key = (typeof getUserAudioItemKey === 'function') ? String(getUserAudioItemKey(it, listId === 'list_sayac') || '') : '';
            return listId + '|' + idx + '|' + key;
        }
        function syncVoiceActiveItemStamp(it) {
            const stamp = getVoiceActiveItemStamp(it);
            if (_voiceActiveItemStamp && _voiceActiveItemStamp !== stamp) {
                resetVoiceItemProgress();
            }
            _voiceActiveItemStamp = stamp;
        }

        function normalizeVoiceListenMode(v) {
            return v === 'rhythm' ? 'rhythm' : 'word';
        }
        function normalizeVoiceSensitivity(v) {
            return (v === 'high' || v === 'low') ? v : 'medium';
        }
        function normalizeVoiceCooldownMs(v) {
            const n = Number(v);
            return [600, 800, 1200, 1800].includes(n) ? n : 800;
        }
        function normalizeVoiceLang(v) {
            return ['tr-TR', 'ar-SA', 'en-US', 'auto'].includes(String(v)) ? String(v) : 'tr-TR';
        }
        function getVoiceListenMode() {
            return normalizeVoiceListenMode(typeof state !== 'undefined' && state ? state.voiceListenMode : 'word');
        }
        function getVoiceSensitivity() {
            return normalizeVoiceSensitivity(typeof state !== 'undefined' && state ? state.voiceSensitivity : 'medium');
        }
        function getVoiceCooldownMs() {
            return normalizeVoiceCooldownMs(typeof state !== 'undefined' && state ? state.voiceCooldownMs : 800);
        }
        function getVoiceLang() {
            return normalizeVoiceLang(typeof state !== 'undefined' && state ? state.voiceLang : 'tr-TR');
        }
        function isVoiceListeningActive() {
            return Boolean(_voiceListenActive);
        }
        function isVoiceTransitionChimeEnabled() {
            return !(typeof state !== 'undefined' && state && state.voiceTransitionChime === false);
        }
        function isVoiceAnnounceNextEnabled() {
            return !!(typeof state !== 'undefined' && state && state.voiceAnnounceNext);
        }
        function toggleVoiceTransitionChime() {
            if (typeof state === 'undefined' || !state) return;
            state.voiceTransitionChime = !isVoiceTransitionChimeEnabled();
            if (typeof save === 'function') save();
            if (document.getElementById('voiceListenSettingsOverlay')) openVoiceListenSettings();
        }
        function toggleVoiceAnnounceNext() {
            if (typeof state === 'undefined' || !state) return;
            state.voiceAnnounceNext = !isVoiceAnnounceNextEnabled();
            if (typeof save === 'function') save();
            if (document.getElementById('voiceListenSettingsOverlay')) openVoiceListenSettings();
        }
        function playVoiceTransitionChime() {
            if (!isVoiceListeningActive()) {
                try { ensureSpeakerOutput(); } catch (_) {}
            }
            _voiceRhythmMuteUntil = Date.now() + 850;
            try {
                if (typeof window === 'undefined') return;
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return;
                if (typeof audioCtx === 'undefined' || !audioCtx) audioCtx = new Ctx();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                if (typeof tone === 'function') {
                    tone(783.99, 0.22, 'sine', 0.26, 0);
                    tone(1046.50, 0.24, 'sine', 0.26, 0.14);
                    tone(1318.51, 0.40, 'sine', 0.26, 0.28);
                }
            } catch (_) {}
        }
        function stopVoiceAnnouncement() {
            _voiceMuteUntil = 0;
            _voiceRhythmMuteUntil = 0;
            if (typeof window !== 'undefined' && window.AndroidTts && typeof window.AndroidTts.stop === 'function') {
                try { window.AndroidTts.stop(); } catch (_) {}
            }
            if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
                try { window.speechSynthesis.cancel(); } catch (_) {}
            }
        }
        function announceNextVoiceZikir(curItem) {
            const isPurged = (typeof prayersPurged !== 'undefined' && prayersPurged);
            const rawName = (!isPurged && curItem)
                ? String((typeof getDuaNameValue === 'function' ? getDuaNameValue(curItem) : curItem.name) || '').trim()
                : '';
            if (isVoiceTransitionChimeEnabled()) {
                playVoiceTransitionChime();
                if (typeof showToast === 'function') {
                    const msg = rawName
                        ? (window.t ? window.t('voice_next_toast', { name: rawName }) : ('🔔 Sıradaki zikir: ' + rawName))
                        : (window.t ? window.t('voice_next_toast_generic') : '🔔 Sıradaki zikre geçildi');
                    showToast(msg, 3500);
                }
            }
            let nativeTtsSpoke = false;
            if (isVoiceAnnounceNextEnabled()) {
                const prefix = window.t ? window.t('voice_next_speak_prefix') : 'Sıradaki zikir: ';
                const generic = window.t ? window.t('voice_next_speak_generic') : 'Sıradaki zikir';
                const spoken = rawName ? (prefix + rawName) : generic;
                _voiceMuteUntil = Date.now() + 2500;
                let langTag = getVoiceLang();
                if (langTag === 'auto') {
                    const appLang = (typeof window !== 'undefined' && window.currentLang) ? String(window.currentLang) : 'tr';
                    langTag = appLang === 'ar' ? 'ar-SA' : (appLang === 'en' ? 'en-US' : 'tr-TR');
                }
                if (typeof window !== 'undefined' && window.AndroidTts && typeof window.AndroidTts.speak === 'function') {
                    try { window.AndroidTts.speak(spoken, langTag); nativeTtsSpoke = true; } catch (_) {}
                } else if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function') {
                    try {
                        window.speechSynthesis.cancel();
                        const u = new window.SpeechSynthesisUtterance(spoken);
                        u.lang = langTag;
                        u.onend = () => { _voiceMuteUntil = Math.min(_voiceMuteUntil, Date.now() + 400); };
                        u.onerror = () => { _voiceMuteUntil = 0; };
                        window.speechSynthesis.speak(u);
                    } catch (_) {}
                }
            }
            return nativeTtsSpoke;
        }
        function normalizeVoiceText(str) {
            return String(str || '')
                .toLocaleLowerCase('tr-TR')
                .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
                .replace(/[\u06DD\u0660-\u0669\u06F0-\u06F9]/g, ' ')
                .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
                .replace(/\u0649/g, '\u064A')
                .replace(/[ç]/g, 'c').replace(/[ğ]/g, 'g').replace(/[ıi̇]/g, 'i')
                .replace(/[ö]/g, 'o').replace(/[ş]/g, 's').replace(/[ü]/g, 'u')
                .replace(/[â]/g, 'a').replace(/[î]/g, 'i').replace(/[û]/g, 'u')
                .replace(/['’`´\-.,;:!?()\[\]{}"“”/\\|]+/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
        }
        function voiceLevenshtein(a, b) {
            const la = a.length, lb = b.length;
            if (!la) return lb;
            if (!lb) return la;
            let prev = new Array(lb + 1);
            let cur = new Array(lb + 1);
            for (let j = 0; j <= lb; j++) prev[j] = j;
            for (let i = 1; i <= la; i++) {
                cur[0] = i;
                for (let j = 1; j <= lb; j++) {
                    const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
                    cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
                }
                const tmp = prev; prev = cur; cur = tmp;
            }
            return prev[lb];
        }
        function voiceTokenSimilar(a, b) {
            if (!a || !b) return false;
            if (a === b) return true;
            const minLen = Math.min(a.length, b.length);
            const maxLen = Math.max(a.length, b.length);
            if (minLen >= 4 && (a.includes(b) || b.includes(a)) && minLen / maxLen >= 0.65) return true;
            const dist = voiceLevenshtein(a, b);
            return (1 - dist / maxLen) >= 0.72;
        }
        function extractVoiceKeywords(it, customPhrase, langTag) {
            const makeShort = (toks) => {
                const list = Array.isArray(toks) ? toks : [];
                const joined = list.join('');
                return {
                    tokens: list,
                    joined,
                    isLong: false,
                    wordCount: list.length,
                    charCount: joined.length,
                    minDurationMs: 0,
                    minCharsForEnd: 0,
                    minCharsForFallback: 0,
                    minDurationForFallbackMs: 0,
                    endTokens: list,
                    endJoined: joined,
                    endJoined2: '',
                    bodyTokens: list
                };
            };
            const cleanCustom = normalizeVoiceText(customPhrase || '');
            if (cleanCustom) {
                return makeShort(cleanCustom.split(' ').filter(Boolean).slice(0, 4));
            }
            if (!it || typeof it !== 'object') return makeShort([]);
            const isAr = String(langTag || '').toLowerCase().startsWith('ar');
            const rawAr = isAr && typeof getDuaArabicValue === 'function' ? String(getDuaArabicValue(it) || '') : '';
            const rawText = typeof getDuaTextValue === 'function' ? String(getDuaTextValue(it) || '') : String(it.text || '');
            const reciteRaw = (rawAr && rawAr.trim()) ? rawAr : rawText;
            const cleanedRecite = String(reciteRaw || '').replace(/\([^)]*\)/g, ' ');
            const allWords = normalizeVoiceText(cleanedRecite).split(' ').filter(w => w && !/^\d+$/.test(w));
            if (allWords.length >= 1) {
                const wordCount = allWords.length;
                const charCount = allWords.join('').length;
                if (wordCount <= 5 && charCount < 32) {
                    const filtered = allWords.filter(t => !VOICE_NOISE_WORDS.has(t));
                    return makeShort((filtered.length ? filtered : allWords).slice(0, 3));
                }
                const isArabicScript = /[\u0600-\u06FF]/.test(reciteRaw);
                const sigWords = allWords.filter(w => w.length >= 3);
                const endPool = sigWords.length >= 2 ? sigWords : allWords;
                const endTokens = endPool.slice(-3);
                const endJoined = allWords.slice(-3).join('');
                const endJoined2 = allWords.length >= 2 ? allWords.slice(-2).join('') : '';
                const bodyCandidates = allWords.filter(w => w.length >= 4);
                const bodyTokens = [];
                const seenBody = new Set();
                if (bodyCandidates.length <= 36) {
                    for (const w of bodyCandidates) {
                        if (!seenBody.has(w)) {
                            seenBody.add(w);
                            bodyTokens.push(w);
                        }
                    }
                } else {
                    const step = bodyCandidates.length / 36;
                    for (let idx = 0; idx < 36; idx++) {
                        const w = bodyCandidates[Math.min(bodyCandidates.length - 1, Math.floor(idx * step))];
                        if (!seenBody.has(w)) {
                            seenBody.add(w);
                            bodyTokens.push(w);
                        }
                    }
                }
                const msPerChar = isArabicScript ? 45 : 35;
                const minDurationMs = Math.max(1200, Math.round(charCount * msPerChar));
                const minCharsForEnd = Math.max(12, Math.round(charCount * 0.45));
                const minCharsForFallback = Math.max(24, Math.round(charCount * 0.80));
                const minDurationForFallbackMs = Math.max(2000, Math.round(charCount * (isArabicScript ? 55 : 45)));
                return {
                    tokens: endTokens,
                    joined: endJoined,
                    isLong: true,
                    wordCount,
                    charCount,
                    minDurationMs,
                    minCharsForEnd,
                    minCharsForFallback,
                    minDurationForFallbackMs,
                    endTokens,
                    endJoined,
                    endJoined2,
                    bodyTokens
                };
            }
            const rawName = typeof getDuaNameValue === 'function' ? getDuaNameValue(it) : (it.name || '');
            const parenMatch = String(rawName || '').match(/\(([^)]+)\)/);
            if (parenMatch) {
                const inner = normalizeVoiceText(parenMatch[1]).split(' ').filter(t => t && !VOICE_NOISE_WORDS.has(t));
                if (inner.length >= 1) return makeShort(inner.slice(0, 3));
            }
            const nameToks = normalizeVoiceText(rawName).split(' ').filter(t => t && !VOICE_NOISE_WORDS.has(t));
            if (nameToks.length >= 1) return makeShort(nameToks.slice(0, 3));
            return makeShort([]);
        }
        function countVoicePhraseOccurrences(transcript, targetInfo) {
            const norm = normalizeVoiceText(transcript);
            if (!norm) return 0;
            const words = norm.split(' ').filter(Boolean);
            if (!words.length) return 0;
            const tokens = (targetInfo && Array.isArray(targetInfo.tokens)) ? targetInfo.tokens : [];
            if (!tokens.length) return 1;
            if (tokens.length === 1) {
                const target = tokens[0];
                let count = 0;
                for (const w of words) {
                    if (voiceTokenSimilar(w, target)) {
                        count++;
                    } else if (target.length >= 4 && w.length >= Math.round(target.length * 1.8)) {
                        const approxParts = Math.min(5, Math.round(w.length / target.length));
                        if (approxParts >= 2) {
                            const chunkLen = Math.round(w.length / approxParts);
                            let matchedChunks = 0;
                            for (let k = 0; k < approxParts; k++) {
                                const seg = w.slice(k * chunkLen, (k + 1) * chunkLen);
                                if (voiceTokenSimilar(seg, target)) matchedChunks++;
                            }
                            if (matchedChunks >= 2) count += matchedChunks;
                        }
                    }
                }
                return count;
            }
            const required = Math.ceil(tokens.length * 0.65);
            const winSize = tokens.length + 1;
            let count = 0;
            let i = 0;
            while (i < words.length) {
                if (targetInfo.joined && words[i].length >= Math.round(targetInfo.joined.length * 0.75) && voiceTokenSimilar(words[i], targetInfo.joined)) {
                    count++;
                    i++;
                    continue;
                }
                const matched = new Set();
                let lastHit = i;
                const limit = Math.min(words.length, i + winSize);
                for (let j = i; j < limit; j++) {
                    for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
                        if (!matched.has(tIdx) && voiceTokenSimilar(words[j], tokens[tIdx])) {
                            matched.add(tIdx);
                            lastHit = j;
                            break;
                        }
                    }
                }
                if (matched.size >= required) {
                    count++;
                    i = Math.max(i + 1, lastHit + 1);
                } else {
                    i++;
                }
            }
            return count;
        }
        let _voiceHashedTarget = null;
        const _voiceListHashedTargets = new Map();
        function voiceFnv1a32(str) {
            let h = 0x811c9dc5;
            for (let i = 0; i < str.length; i++) {
                h ^= str.charCodeAt(i);
                h = Math.imul(h, 0x01000193);
            }
            return h >>> 0;
        }
        function voicePhoneticVariant(normToken) {
            const collapsed = String(normToken || '').replace(/(.)\1+/g, '$1');
            return collapsed.length > 1 ? (collapsed.charAt(0) + collapsed.slice(1).replace(/h/g, '')) : collapsed;
        }
        function voiceConsonantSkeleton(normToken) {
            const pv = voicePhoneticVariant(normToken);
            if (!pv) return '';
            const sk = pv.charAt(0) + pv.slice(1).replace(/[aeiou]/g, '');
            return sk.length >= 3 ? sk : '';
        }
        function voiceTokenHashSet(normToken) {
            const s = new Set();
            const t = String(normToken || '');
            if (!t) return s;
            s.add(voiceFnv1a32(t));
            const pv = voicePhoneticVariant(t);
            if (pv) s.add(voiceFnv1a32(pv));
            const sk = voiceConsonantSkeleton(t);
            if (sk) s.add(voiceFnv1a32(sk));
            return s;
        }
        function buildVoiceHashedTarget(targetInfo) {
            const tokens = (targetInfo && Array.isArray(targetInfo.tokens)) ? targetInfo.tokens : [];
            const joined = (targetInfo && targetInfo.joined) ? String(targetInfo.joined) : '';
            const endTokens = (targetInfo && Array.isArray(targetInfo.endTokens)) ? targetInfo.endTokens : tokens;
            const endJoined = (targetInfo && targetInfo.endJoined) ? String(targetInfo.endJoined) : joined;
            const endJoined2 = (targetInfo && targetInfo.endJoined2) ? String(targetInfo.endJoined2) : '';
            const bodyTokens = (targetInfo && Array.isArray(targetInfo.bodyTokens)) ? targetInfo.bodyTokens : tokens;
            const bodyHashSet = new Set();
            for (const bt of bodyTokens) {
                for (const h of voiceTokenHashSet(bt)) bodyHashSet.add(h);
            }
            const lastEndTok = endTokens.length ? String(endTokens[endTokens.length - 1] || '') : '';
            return {
                count: tokens.length,
                tokenHashes: tokens.map(t => Array.from(voiceTokenHashSet(t))),
                joinedHashes: joined ? Array.from(voiceTokenHashSet(joined)) : [],
                isLong: Boolean(targetInfo && targetInfo.isLong),
                wordCount: Number(targetInfo && targetInfo.wordCount) || tokens.length,
                charCount: Number(targetInfo && targetInfo.charCount) || joined.length,
                minDurationMs: Number(targetInfo && targetInfo.minDurationMs) || 0,
                minCharsForEnd: Number(targetInfo && targetInfo.minCharsForEnd) || 0,
                minCharsForFallback: Number(targetInfo && targetInfo.minCharsForFallback) || 0,
                minDurationForFallbackMs: Number(targetInfo && targetInfo.minDurationForFallbackMs) || 0,
                endTokenHashes: endTokens.map(t => Array.from(voiceTokenHashSet(t))),
                endJoinedHashes: endJoined ? Array.from(voiceTokenHashSet(endJoined)) : [],
                endJoined2Hashes: endJoined2 ? Array.from(voiceTokenHashSet(endJoined2)) : [],
                endLastTokenLong: lastEndTok.length >= 5,
                bodyHashArr: Array.from(bodyHashSet)
            };
        }
        function clearVoiceHashedTargets() {
            _voiceHashedTarget = null;
            _voiceListHashedTargets.clear();
        }
        function snapshotVoiceHashedTargets() {
            clearVoiceHashedTargets();
            const langTag = getVoiceLang();
            const { it } = resolveActiveAudioTarget();
            _voiceHashedTarget = buildVoiceHashedTarget(extractVoiceKeywords(it, _voiceCustomPhrase, langTag));
            if (typeof state !== 'undefined' && state && Array.isArray(state.items)) {
                state.items.forEach(raw => {
                    const resolved = (raw && typeof resolveDuaItem === 'function') ? resolveDuaItem(raw) : raw;
                    const key = getUserAudioItemKey(resolved, false);
                    if (key) {
                        _voiceListHashedTargets.set(key, buildVoiceHashedTarget(extractVoiceKeywords(resolved, '', langTag)));
                    }
                });
            }
        }
        function _wordMatchesVoiceHashArr(word, hashArr) {
            if (!word || !Array.isArray(hashArr) || !hashArr.length) return false;
            const cands = voiceTokenHashSet(word);
            for (const h of hashArr) if (cands.has(h)) return true;
            return false;
        }
        function countVoicePhraseOccurrencesHashed(transcript, hashedTarget) {
            const norm = normalizeVoiceText(transcript);
            if (!norm) return 0;
            const words = norm.split(' ').filter(Boolean);
            if (!words.length) return 0;
            const cnt = (hashedTarget && Number(hashedTarget.count)) || 0;
            if (!cnt) return 1;
            const tokenHashes = hashedTarget.tokenHashes || [];
            const joinedHashes = hashedTarget.joinedHashes || [];
            if (cnt === 1) {
                const targetArr = tokenHashes[0] || [];
                let count = 0;
                for (const w of words) {
                    if (_wordMatchesVoiceHashArr(w, targetArr)) {
                        count++;
                    } else if (w.length >= 8) {
                        for (let parts = 2; parts <= 4; parts++) {
                            const chunkLen = Math.round(w.length / parts);
                            if (chunkLen < 3) break;
                            let matchedChunks = 0;
                            for (let k = 0; k < parts; k++) {
                                const seg = w.slice(k * chunkLen, (k + 1) * chunkLen);
                                if (_wordMatchesVoiceHashArr(seg, targetArr)) matchedChunks++;
                            }
                            if (matchedChunks >= 2) { count += matchedChunks; break; }
                        }
                    }
                }
                return count;
            }
            const required = Math.ceil(cnt * 0.65);
            const winSize = cnt + 1;
            let count = 0;
            let i = 0;
            while (i < words.length) {
                if (joinedHashes.length && _wordMatchesVoiceHashArr(words[i], joinedHashes)) {
                    count++;
                    i++;
                    continue;
                }
                const matched = new Set();
                let lastHit = i;
                const limit = Math.min(words.length, i + winSize);
                for (let j = i; j < limit; j++) {
                    for (let tIdx = 0; tIdx < cnt; tIdx++) {
                        if (!matched.has(tIdx) && _wordMatchesVoiceHashArr(words[j], tokenHashes[tIdx])) {
                            matched.add(tIdx);
                            lastHit = j;
                            break;
                        }
                    }
                }
                if (matched.size >= required) {
                    count++;
                    i = Math.max(i + 1, lastHit + 1);
                } else {
                    i++;
                }
            }
            return count;
        }
        function evaluateLongVoiceProgress(list, isPartial, target, useHashed, nowMs) {
            if (_voiceLongState.startedAt > 0 && (nowMs - _voiceLongState.lastSpeechAt) > 20000) {
                resetVoiceItemProgress();
            }
            const cands = Array.isArray(list) ? list : [String(list || '')];
            const bodyHashSet = (useHashed && target && Array.isArray(target.bodyHashArr)) ? new Set(target.bodyHashArr) : null;
            const endTokens = (!useHashed && target && Array.isArray(target.endTokens)) ? target.endTokens : [];
            const endTokenHashes = (useHashed && target && Array.isArray(target.endTokenHashes)) ? target.endTokenHashes : [];
            const lastTok = endTokens.length ? String(endTokens[endTokens.length - 1] || '') : '';
            const lastHashArr = endTokenHashes.length ? (endTokenHashes[endTokenHashes.length - 1] || []) : [];

            let bestEndMatched = false;
            let bestBodyHits = 0;
            let bestChunkChars = 0;
            let bestRawChars = 0;
            let bestScore = -1;

            for (const cand of cands) {
                const norm = normalizeVoiceText(cand);
                if (!norm) continue;
                const words = norm.split(' ').filter(Boolean);
                if (!words.length) continue;
                const rawChars = words.join('').length;
                if (_voiceLongState.utteranceBaseChars > 0 && rawChars + 4 < _voiceLongState.utteranceBaseChars) {
                    _voiceLongState.utteranceBaseChars = 0;
                }
                const chunkChars = Math.max(0, rawChars - _voiceLongState.utteranceBaseChars);
                const tailWords = words.slice(-4);

                let endMatched = false;
                if (useHashed) {
                    if (endTokenHashes.length && countVoicePhraseOccurrencesHashed(cand, {
                        count: endTokenHashes.length,
                        tokenHashes: endTokenHashes,
                        joinedHashes: target.endJoinedHashes || []
                    }) >= 1) {
                        endMatched = true;
                    } else if (Array.isArray(target.endJoined2Hashes) && target.endJoined2Hashes.length && words.some(w => _wordMatchesVoiceHashArr(w, target.endJoined2Hashes))) {
                        endMatched = true;
                    } else if (target.endLastTokenLong && lastHashArr.length && tailWords.some(w => _wordMatchesVoiceHashArr(w, lastHashArr))) {
                        endMatched = true;
                    }
                } else {
                    if (endTokens.length && countVoicePhraseOccurrences(cand, {
                        tokens: endTokens,
                        joined: target.endJoined || ''
                    }) >= 1) {
                        endMatched = true;
                    } else if (target.endJoined2 && words.some(w => w.length >= Math.round(target.endJoined2.length * 0.72) && voiceTokenSimilar(w, target.endJoined2))) {
                        endMatched = true;
                    } else if (lastTok.length >= 5 && tailWords.some(w => voiceTokenSimilar(w, lastTok))) {
                        endMatched = true;
                    }
                }

                let bodyHits = 0;
                if (useHashed && bodyHashSet && bodyHashSet.size > 0) {
                    const matchedHashes = new Set();
                    for (const w of words) {
                        if (w.length < 4) continue;
                        for (const h of voiceTokenHashSet(w)) {
                            if (bodyHashSet.has(h) && !matchedHashes.has(h)) {
                                matchedHashes.add(h);
                                bodyHits++;
                                break;
                            }
                        }
                    }
                } else if (!useHashed && Array.isArray(target.bodyTokens) && target.bodyTokens.length > 0) {
                    const matchedIdx = new Set();
                    for (const w of words) {
                        if (w.length < 4) continue;
                        for (let b = 0; b < target.bodyTokens.length; b++) {
                            if (!matchedIdx.has(b) && voiceTokenSimilar(w, target.bodyTokens[b])) {
                                matchedIdx.add(b);
                                bodyHits++;
                                break;
                            }
                        }
                    }
                }

                const score = (endMatched ? 1000000 : 0) + bodyHits * 1000 + chunkChars;
                if (score > bestScore) {
                    bestScore = score;
                    bestEndMatched = endMatched;
                    bestBodyHits = bodyHits;
                    bestChunkChars = chunkChars;
                    bestRawChars = rawChars;
                }
            }

            if (bestChunkChars > 0) {
                if (!_voiceLongState.startedAt) _voiceLongState.startedAt = nowMs;
                _voiceLongState.lastSpeechAt = nowMs;
            }
            const totalSpokenChars = _voiceLongState.finalizedChars + bestChunkChars;
            const totalBodyHits = _voiceLongState.finalizedBodyHits + bestBodyHits;
            const elapsedMs = _voiceLongState.startedAt > 0 ? (nowMs - _voiceLongState.startedAt) : 0;
            const minBodyHits = Math.min(3, Math.max(1, Math.floor((Number(target.wordCount) || 6) * 0.08)));

            const endComplete = bestEndMatched
                && totalSpokenChars >= (Number(target.minCharsForEnd) || 0)
                && elapsedMs >= (Number(target.minDurationMs) || 0);
            const fallbackComplete = !isPartial
                && totalSpokenChars >= (Number(target.minCharsForFallback) || 0)
                && elapsedMs >= (Number(target.minDurationForFallbackMs) || 0)
                && totalBodyHits >= minBodyHits;

            if (endComplete || fallbackComplete) {
                _voiceLongState = {
                    startedAt: 0,
                    lastSpeechAt: 0,
                    finalizedChars: 0,
                    finalizedBodyHits: 0,
                    utteranceBaseChars: isPartial ? bestRawChars : 0
                };
                return { completed: true, pct: 100 };
            }

            if (!isPartial) {
                _voiceLongState.finalizedChars += bestChunkChars;
                _voiceLongState.finalizedBodyHits += bestBodyHits;
                _voiceLongState.utteranceBaseChars = 0;
            }
            const targetChars = Number(target.charCount) || 0;
            const pct = targetChars > 0 ? Math.min(99, Math.round((totalSpokenChars / targetChars) * 100)) : 0;
            return { completed: false, pct };
        }
        function getActiveVoiceLengthMeta() {
            const { it } = resolveActiveAudioTarget();
            const isPurged = (typeof prayersPurged !== 'undefined' && prayersPurged);
            if (!isPurged) {
                const kw = extractVoiceKeywords(it, _voiceCustomPhrase, getVoiceLang());
                return {
                    it,
                    isLong: Boolean(kw && kw.isLong),
                    minSpeechMs: Number(kw && kw.minDurationMs) || 0,
                    charCount: Number(kw && kw.charCount) || 0
                };
            }
            const itemKey = getUserAudioItemKey(it, false);
            const hashed = (itemKey && _voiceListHashedTargets.get(itemKey)) || _voiceHashedTarget;
            return {
                it,
                isLong: Boolean(hashed && hashed.isLong),
                minSpeechMs: Number(hashed && hashed.minDurationMs) || 0,
                charCount: Number(hashed && hashed.charCount) || 0
            };
        }
        function setVoiceListenStatus(msg) {
            ['voiceListenStatusText', 'sadeVoiceListenStatusText'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = msg || '';
            });
            // Canlı durum metni: "Dinliyor… · “<duyulan zikir>” algılandı".
            // (Mod paneli yardımcıları tanımlı değilse sessizce atlanır.)
            try {
                const hint = window.t ? (window.t('voice_listening_status') || 'Dinliyor…') : 'Dinliyor…';
                const m = String(msg || '');
                const heard = (m && m !== hint && isVoiceListeningActive()) ? m : '';
                modeViews.forEach((view) => {
                    const t = document.getElementById(view + 'ModeTitle');
                    if (t && getProgressMode() === 'voice') {
                        t.innerHTML = '<span class="live-dot" aria-hidden="true"></span><span>' + escapeHtml(modeLabel('voice').title + ' · ' + hint + (heard ? ' · ' + heard : '')) + '</span>';
                    }
                });
            } catch (_) { /* mod paneli yok */ }
        }
        function setVoiceLevelMeter(level01) {
            const pct = Math.max(0, Math.min(100, Math.round((Number(level01) || 0) * 100))) + '%';
            ['voiceLevelFill', 'sadeVoiceLevelFill'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.style.width = pct;
            });
            // Ritim modunda gerçek mikrofon seviyesi mod panelinde de görünür.
            try {
                if (isVoiceListeningActive() && getProgressMode() === 'voice') {
                    ['duaModeMeterFill', 'sadeModeMeterFill'].forEach(id => {
                        const el = document.getElementById(id);
                        if (el) el.style.width = pct;
                    });
                }
            } catch (_) { /* mod paneli yok */ }
        }

        // ── SES EFEKTİ: ŞİDDETE DUYARLI EQUALIZER ───────────────────────────
        // Mikrofon seviyesi kaynağı:
        //  • Hızlı Ritim (İnternetsiz) ve Tarayıcı Kelime Tanıma: Web Audio RMS +
        //    gerçek 8 bant FFT spektrumu (50 ms).
        //  • Android Kelime Tanıma: SpeechRecognizer.onRmsChanged dB değerleri
        //    (MainActivity → window.__onNativeVoiceLevel(rmsdB, rmsRaw)) veya
        //    cihaz dB vermezse AudioRecord fallback'i.
        // JS yalnızca --h (0..1) CSS değişkenini günceller; ölçekleme GPU'dadır.
        var VOICE_EQ_BARS = 8;
        var _voiceEqBands = [0, 0, 0, 0, 0, 0, 0, 0];   // hedef seviyeler 0..1
        var _voiceEqShown = [0, 0, 0, 0, 0, 0, 0, 0];   // yumuşatılmış gösterim
        var _voiceEqRaf = 0;
        var _voiceEqLevel = 0;                          // son ham seviye (0..1)
        var _voiceEqLevelAt = 0;
        var _voiceEqWebAudio = false;
        var _voiceNativeLevelSeen = false;
        var _voiceEqLastActivity = 0;
        var _voiceDbFloor = -2.0;
        var _voiceNativeRmsVaried = false;
        var _voiceEqLevelShown = 0;      // yumuşatılmış genel seviye (0..1) — sayaç göstergesi bunu kullanır
        var _voiceEqIdleSince = 0;       // sessizlik başlangıcı (ms) — "ses bekleniyor" işareti için
        var VOICE_EQ_SILENCE = 0.035;    // bu seviyenin altı "ses yok" sayılır
        var VOICE_EQ_IDLE_MS = 650;      // bu kadar sessizlikte kenarlardaki işaret yanıp söner
        var VOICE_EQ_CURVE = [0.55, 0.76, 0.94, 1.0, 0.98, 0.90, 0.74, 0.52];
        var VOICE_EQ_FREQ = [5.4, 7.1, 8.9, 10.6, 9.7, 8.1, 6.5, 4.9];
        var VOICE_EQ_PHASE = [0.0, 0.9, 1.7, 2.5, 0.5, 1.4, 2.2, 3.0];
        function computeVoiceEqBands(level01, spectrum8) {
            const L = Math.max(0, Math.min(1, Number(level01) || 0));
            if (L <= 0.02) {
                for (let i = 0; i < VOICE_EQ_BARS; i++) _voiceEqBands[i] = 0;
                return;
            }
            const g = Math.pow(Math.max(0, L - 0.02) / 0.98, 0.72);
            if (Array.isArray(spectrum8) && spectrum8.length >= VOICE_EQ_BARS) {
                for (let i = 0; i < VOICE_EQ_BARS; i++) {
                    const bin = Math.max(0, Math.min(1, Number(spectrum8[i]) || 0));
                    const shaped = Math.min(1, (0.35 * g + 0.65 * bin) * (0.65 + 0.45 * g));
                    _voiceEqBands[i] = shaped < 0.02 ? 0 : shaped;
                }
                return;
            }
            const t = Date.now() * 0.001;
            for (let i = 0; i < VOICE_EQ_BARS; i++) {
                const wave = 0.78 + 0.22 * Math.sin(t * VOICE_EQ_FREQ[i] + VOICE_EQ_PHASE[i]);
                const shaped = Math.min(1, g * VOICE_EQ_CURVE[i] * wave * 1.12);
                _voiceEqBands[i] = shaped < 0.02 ? 0 : shaped;
            }
        }
        // Mikrofon şiddetini seviyeye çevirir (0..1); sessizlikte de güncellenir ki çubuklar düşsün.
        function applyVoiceEqLevel(level01, source, spectrum8) {
            const v = Math.max(0, Math.min(1, Number(level01) || 0));
            const now = Date.now();
            _voiceEqLevel = v;
            _voiceEqLevelAt = now;
            if (v > 0.02) {
                _voiceEqLastActivity = now;
                if (source === 'native' || source === 'webaudio') _voiceNativeLevelSeen = true;
            }
            computeVoiceEqBands(v, spectrum8);
            kickVoiceEq();
        }
        // Android SpeechRecognizer.onRmsChanged (uyarlanabilir dB tabanı) veya raw 0..1 → 0..1.
        function onNativeVoiceLevel(rmsdB, rmsRaw) {
            const hasDb = rmsdB !== null && rmsdB !== undefined && rmsdB !== '' && Number.isFinite(Number(rmsdB));
            let level;
            if (hasDb) {
                const db = Number(rmsdB);
                if (db < _voiceDbFloor) _voiceDbFloor = db;
                else _voiceDbFloor = Math.min(1.5, _voiceDbFloor + (db - _voiceDbFloor) * 0.015);
                level = Math.max(0, Math.min(1, (db - _voiceDbFloor) / 6.5));
            } else {
                level = Math.max(0, Math.min(1, Number(rmsRaw) || 0));
            }
            if (level > 0.08) _voiceNativeRmsVaried = true;
            applyVoiceEqLevel(level, 'native');
            syncVoiceLevelFromEq();
        }
        function extractWebAudioSpectrum8(analyser, freqBuf) {
            if (!analyser || !freqBuf || typeof analyser.getByteFrequencyData !== 'function') return null;
            analyser.getByteFrequencyData(freqBuf);
            const n = freqBuf.length;
            if (!n) return null;
            // Konuşma enerjisinin yoğun olduğu alt-orta bantları logaritmik benzeri dilimlere ayır.
            const maxBin = Math.min(n, Math.max(16, Math.floor(n * 0.55)));
            const out = new Array(VOICE_EQ_BARS);
            for (let b = 0; b < VOICE_EQ_BARS; b++) {
                const start = Math.floor((b * maxBin) / VOICE_EQ_BARS);
                const end = Math.max(start + 1, Math.floor(((b + 1) * maxBin) / VOICE_EQ_BARS));
                let sum = 0;
                for (let j = start; j < end; j++) sum += freqBuf[j];
                out[b] = Math.min(1, (sum / ((end - start) * 255)) * 1.45);
            }
            return out;
        }
        function paintVoiceEq(liveRippleNow) {
            const valFor = (i) => {
                const base = _voiceEqShown[i % VOICE_EQ_BARS] || 0;
                if (liveRippleNow > 0 && base < 0.03) {
                    return 0.03 + 0.04 * (0.5 + 0.5 * Math.sin(liveRippleNow * 0.0045 + i * 0.9));
                }
                return base;
            };
            const bars = document.querySelectorAll('.mode-eq > i');
            if (bars.length) {
                for (let i = 0; i < bars.length; i++) {
                    bars[i].style.setProperty('--h', valFor(i).toFixed(3));
                }
            }
            // Sayaç düğmesi göstergesi: kenar segmentleri ses şiddetine göre
            // DIŞTAN İÇE (rakama doğru) yanar; ses yükseldikçe aydınlık rakama uzanır.
            const tapLevel = Math.max(0, Math.min(1, _voiceEqLevelShown || 0));
            document.querySelectorAll('.tap-eq').forEach((band) => {
                const segs = band.querySelectorAll('i');
                const n = segs.length;
                if (!n) return;
                const isRight = band.classList && band.classList.contains('right');
                for (let i = 0; i < n; i++) {
                    // i = 0 düğmenin dış kenarı, i = n-1 rakama en yakın segment.
                    const t = n > 1 ? i / (n - 1) : 0;
                    // Segment eşiği dıştan içe artar: normal konuşmada da ortadaki rakam yanına kadar canlanır.
                    const need = 0.04 + t * 0.48;
                    const raw = Math.max(0, Math.min(1, (tapLevel - need) / Math.max(0.18, 0.92 - need)));
                    const over = raw > 0 ? Math.pow(raw, 0.72) : 0;
                    // Bant değeri yalnızca parlaklığı ince ayarlar (simetrik eşleme).
                    const bi = Math.round((isRight ? 1 - t : t) * (VOICE_EQ_BARS - 1));
                    const bandVal = valFor(bi);
                    const h = over <= 0 ? 0 : Math.min(1, over * (0.72 + 0.28 * bandVal));
                    segs[i].style.setProperty('--h', h.toFixed(3));
                }
            });
        }
        function voiceEqFrame() {
            _voiceEqRaf = 0;
            const now = Date.now();
            // 280 ms boyunca yeni ses örneği gelmezse hedefler sıfıra düşer (çubuk asılı kalmaz).
            if (_voiceEqLevelAt > 0 && (now - _voiceEqLevelAt) > 280) {
                for (let i = 0; i < VOICE_EQ_BARS; i++) _voiceEqBands[i] = 0;
            }
            let busy = false;
            for (let i = 0; i < VOICE_EQ_BARS; i++) {
                const target = _voiceEqBands[i] || 0;
                const cur = _voiceEqShown[i] || 0;
                // Ani yüksel, akıcı sönümle.
                const next = cur + (target - cur) * (target > cur ? 0.50 : 0.15);
                if (Math.abs(target - next) > 0.008) {
                    _voiceEqShown[i] = next;
                    busy = true;
                } else {
                    _voiceEqShown[i] = target;
                }
            }
            const voiced = isVoiceListeningActive() && getProgressMode() === 'voice';
            // Genel seviye yumuşatma (hızlı yükseliş, yavaş düşüş) — sayaç göstergesi bunu kullanır.
            const targetLevel = _voiceEqLevel || 0;
            _voiceEqLevelShown += (targetLevel - _voiceEqLevelShown) * (targetLevel > _voiceEqLevelShown ? 0.45 : 0.14);
            // Sessizlik takibi: "Sesle" modunda ses yokken kenarlar yanıp sönen işarete döner.
            if (voiced && _voiceEqLevelShown < VOICE_EQ_SILENCE) {
                if (!_voiceEqIdleSince) _voiceEqIdleSince = now;
            } else {
                _voiceEqIdleSince = 0;
            }
            const idle = voiced && _voiceEqIdleSince > 0 && (now - _voiceEqIdleSince) >= VOICE_EQ_IDLE_MS;
            if (document.body && document.body.classList) document.body.classList.toggle('voice-eq-idle', idle);
            paintVoiceEq(voiced ? now : 0);
            if (busy || voiced) _voiceEqRaf = requestAnimationFrame(voiceEqFrame);
        }
        function kickVoiceEq() {
            if (typeof requestAnimationFrame !== 'function') {
                for (let i = 0; i < VOICE_EQ_BARS; i++) _voiceEqShown[i] = _voiceEqBands[i] || 0;
                paintVoiceEq();
                return;
            }
            if (_voiceEqRaf) return;
            _voiceEqRaf = requestAnimationFrame(voiceEqFrame);
        }
        // Seviye çubuklarını (eski şerit göstergeleri) son seviyeyle günceller.
        function syncVoiceLevelFromEq() {
            try { setVoiceLevelMeter(_voiceEqLevel); } catch (_) {}
        }
        // Kelime tanırken de ses şiddetine canlı erişim: tarayıcı konuşma tanıma API'sinde
        // gerçek mikrofon şiddeti ve 8 bant spektrumu Web Audio metresinden okunur.
        var _voiceProbeStream = null;
        var _voiceProbeCtx = null;
        var _voiceProbeTimer = null;
        var _voiceProbeStartedAt = 0;
        var _voiceProbeTried = false;
        async function startVoiceLevelProbe() {
            if (_voiceProbeTried) return false;
            if (_voiceEqWebAudio || typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') return false;
            _voiceProbeTried = true;
            _voiceProbeStartedAt = Date.now();
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
                if (!isVoiceListeningActive() || _voiceListenRuntimeMode !== 'word') {
                    try { stream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
                    return false;
                }
                _voiceProbeStream = stream;
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return false;
                const ctx = new AC();
                _voiceProbeCtx = ctx;
                const src = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 512;
                analyser.smoothingTimeConstant = 0.6;
                src.connect(analyser);
                const buf = new Uint8Array(analyser.fftSize);
                const freqBuf = new Uint8Array(analyser.frequencyBinCount);
                _voiceEqWebAudio = true;
                _voiceProbeTimer = setInterval(() => {
                    if (!isVoiceListeningActive() || _voiceListenRuntimeMode !== 'word' || !analyser) return;
                    analyser.getByteTimeDomainData(buf);
                    let sumSq = 0;
                    for (let i = 0; i < buf.length; i++) {
                        const v = (buf[i] - 128) / 128;
                        sumSq += v * v;
                    }
                    const rms = Math.sqrt(sumSq / buf.length);
                    const spec8 = extractWebAudioSpectrum8(analyser, freqBuf);
                    applyVoiceEqLevel(Math.min(1, rms * 5.5), 'webaudio', spec8);
                    syncVoiceLevelFromEq();
                }, 50);
                return true;
            } catch (_) {
                _voiceEqWebAudio = false;
                return false;
            }
        }
        function stopVoiceLevelProbe() {
            _voiceEqWebAudio = false;
            _voiceProbeTried = false;
            if (_voiceProbeTimer) { clearInterval(_voiceProbeTimer); _voiceProbeTimer = null; }
            if (_voiceProbeStream) {
                try { _voiceProbeStream.getTracks().forEach((tr) => tr.stop()); } catch (_) {}
                _voiceProbeStream = null;
            }
            if (_voiceProbeCtx) {
                try { if (typeof _voiceProbeCtx.close === 'function') _voiceProbeCtx.close().catch(() => {}); } catch (_) {}
                _voiceProbeCtx = null;
            }
        }
        function setVoiceEqActive(active) {
            if (typeof document !== 'undefined' && document.body && document.body.classList) {
                document.body.classList.toggle('tap-eq-on', !!active);
                document.body.classList.toggle('voice-live', !!active);
            }
            if (!active) {
                _voiceEqBands = _voiceEqBands.map(() => 0);
                _voiceNativeLevelSeen = false;
                _voiceEqLevel = 0;
                _voiceEqLevelAt = 0;
                _voiceDbFloor = -2.0;
                _voiceNativeRmsVaried = false;
                _voiceEqLevelShown = 0;
                _voiceEqIdleSince = 0;
                if (document.body && document.body.classList) document.body.classList.remove('voice-eq-idle');
            }
            paintVoiceEq(active ? Date.now() : 0);
            kickVoiceEq();
        }
        // Odak/başlık çizimi: mikrofon dinlerken büyük sayaç ve şerit equalizer'ı görünür.
        function refreshModeMeterLive() {
            try { setVoiceEqActive(isVoiceListeningActive()); } catch (_) {}
        }
        function syncVoiceListenUI() {
            const active = isVoiceListeningActive();
            const mode = active && _voiceListenRuntimeMode ? _voiceListenRuntimeMode : getVoiceListenMode();
            const isRhythm = mode === 'rhythm';
            const btnLabel = active
                ? (window.t ? window.t('voice_listen_stop') : 'Durdur')
                : (window.t ? window.t('voice_listen_btn') : 'Sesli Zikir');
            const modeShort = isRhythm
                ? ('〰️ ' + (window.t ? window.t('voice_mode_rhythm_short') : 'Ritim') + ' ▾')
                : ('🗣️ ' + (window.t ? window.t('voice_mode_word_short') : 'Kelime') + ' ▾');
            ['voiceListenToggleBtn', 'sadeVoiceListenToggleBtn'].forEach(id => {
                const btn = document.getElementById(id);
                if (!btn) return;
                btn.style.background = active ? '#ef4444' : 'rgba(16,185,129,0.12)';
                btn.style.borderColor = active ? '#ef4444' : 'rgba(16,185,129,0.45)';
                btn.style.color = active ? '#fff' : 'var(--text, #f8fafc)';
            });
            ['voiceListenBtnIcon', 'sadeVoiceListenBtnIcon'].forEach(id => {
                const ic = document.getElementById(id);
                if (ic) ic.textContent = active ? '⏹' : '🎙️';
            });
            ['voiceListenBtnText', 'sadeVoiceListenBtnText'].forEach(id => {
                const sp = document.getElementById(id);
                if (sp) sp.textContent = btnLabel;
            });
            ['voiceListenModeBtn', 'sadeVoiceListenModeBtn'].forEach(id => {
                const mb = document.getElementById(id);
                if (mb) mb.textContent = modeShort;
            });
            ['voiceLevelTrack', 'sadeVoiceLevelTrack'].forEach(id => {
                const tr = document.getElementById(id);
                if (tr) tr.style.display = (active && isRhythm) ? 'block' : 'none';
            });
            if (!active) {
                setVoiceListenStatus(window.t ? window.t('voice_listen_hint') : 'Siz okuyun, cihaz saysın');
                setVoiceLevelMeter(0);
            }
            // Mikrofon seviyesi: mod panelindeki canlı çubuk (sahte değer yok — gerçek şiddet).
            try {
                const live = active && getProgressMode() === 'voice';
                modeViews.forEach((view) => {
                    const fill = document.getElementById(view + 'ModeMeterFill');
                    if (fill && !live) fill.style.width = '0%';
                });
                if (live) syncVoiceLevelFromEq();
            } catch (_) { /* mod paneli yok */ }
            try { refreshModeMeterLive(); } catch (_) {}
            // The browser may deny microphone access after the mode panel opens.
            if (typeof syncModePanel === 'function' && getProgressMode() === 'voice') syncModePanel();
        }
        function applyVoiceIncrement(times) {
            const n = Math.max(0, Math.min(5, Math.floor(Number(times) || 0)));
            for (let k = 0; k < n; k++) {
                if (!_voiceListenActive) break;
                const listIdBefore = (typeof state !== 'undefined' && state) ? state.activeListId : '';
                const idxBefore = (typeof state !== 'undefined' && state) ? Number(state.active) : 0;
                const isSingleBefore = (typeof state !== 'undefined' && state)
                    ? (state.activeListId === 'list_single_prayer' || state.activeListId === 'list_sayac' || (Array.isArray(state.items) && state.items.length === 1))
                    : false;
                if (typeof increment === 'function') increment(null, { fromAudio: true });
                const listIdAfter = (typeof state !== 'undefined' && state) ? state.activeListId : '';
                const idxAfter = (typeof state !== 'undefined' && state) ? Number(state.active) : 0;
                const curItem = (typeof state !== 'undefined' && state && Array.isArray(state.items)) ? state.items[idxAfter] : null;
                if (listIdAfter !== listIdBefore) {
                    stopVoiceListening();
                    return;
                }
                if (isSingleBefore && curItem && Number(curItem.count) >= Number(curItem.goal) && isVoiceSessionOverAfterGoal()) {
                    // Sade sayaçta hedef doldu → zikir oturumu bitti, mikrofon kapanır.
                    // Tek dua / kişisel liste oturumunda uygulama sıradaki duaya geçtiği
                    // için mikrofon AÇIK kalır (kullanıcı sıradaki duayı da okur).
                    stopVoiceListening();
                    return;
                }
                if (idxAfter !== idxBefore) {
                    resetVoiceItemProgress();
                    _voiceActiveItemStamp = getVoiceActiveItemStamp(curItem);
                    if (typeof state !== 'undefined' && state && state.activeListId !== 'list_sayac') {
                        _voiceCustomPhrase = '';
                    }
                    const nativeTtsSpoke = announceNextVoiceZikir(curItem);
                    if (_voiceListenRuntimeMode === 'word' && !nativeTtsSpoke) {
                        if (typeof window !== 'undefined' && window.AndroidSpeech && typeof window.AndroidSpeech.restart === 'function') {
                            try { window.AndroidSpeech.restart(); } catch (_) {}
                        } else if (_voiceWebRec) {
                            try { _voiceWebRec.stop(); } catch (_) {}
                        }
                    }
                    break;
                }
            }
        }
        function ensureVoiceListeningOnItemChange() {
            if (typeof getProgressMode !== 'function' || getProgressMode() !== 'voice') return;
            if (typeof state !== 'undefined' && state && state.activeListId === 'list_sayac') return;
            const curItem = (typeof state !== 'undefined' && state && Array.isArray(state.items)) ? state.items[state.active] : null;
            if (!isVoiceListeningActive()) {
                try { startVoiceListening(); } catch (_) {}
                return;
            }
            resetVoiceItemProgress();
            _voiceActiveItemStamp = getVoiceActiveItemStamp(curItem);
            _voiceCustomPhrase = '';
            if (_voiceListenRuntimeMode === 'word') {
                if (typeof window !== 'undefined' && window.AndroidSpeech && typeof window.AndroidSpeech.restart === 'function') {
                    try { window.AndroidSpeech.restart(); } catch (_) {}
                } else if (_voiceWebRec) {
                    try { _voiceWebRec.stop(); } catch (_) {}
                }
            }
        }
        function handleVoiceRecognitionResult(alternatives, isPartial) {
            if (!_voiceListenActive || _voiceListenRuntimeMode !== 'word') return;
            if (_voiceMuteUntil > 0 && Date.now() < _voiceMuteUntil) return;
            if (!_voiceNativeRmsVaried) applyVoiceEqLevel(0.72, 'speech');
            const list = Array.isArray(alternatives) ? alternatives : [String(alternatives || '')];
            const { it } = resolveActiveAudioTarget();
            syncVoiceActiveItemStamp(it);
            const isPurged = (typeof prayersPurged !== 'undefined' && prayersPurged);
            const targetInfo = isPurged ? { tokens: [], joined: '' } : extractVoiceKeywords(it, _voiceCustomPhrase, getVoiceLang());
            const itemKey = getUserAudioItemKey(it, false);
            const useHashed = isPurged || (!targetInfo.tokens.length && !!_voiceHashedTarget);
            const activeHashed = useHashed ? ((itemKey && _voiceListHashedTargets.get(itemKey)) || _voiceHashedTarget) : null;
            const activeTarget = useHashed ? activeHashed : targetInfo;
            let longPct = 0;
            if (activeTarget && activeTarget.isLong) {
                const res = evaluateLongVoiceProgress(list, !!isPartial, activeTarget, useHashed, Date.now());
                longPct = res.pct || 0;
                if (res.completed) {
                    applyVoiceIncrement(1);
                }
            } else {
                let bestCount = 0;
                for (const cand of list) {
                    const c = useHashed
                        ? countVoicePhraseOccurrencesHashed(cand, activeHashed)
                        : countVoicePhraseOccurrences(cand, targetInfo);
                    if (c > bestCount) bestCount = c;
                }
                const delta = Math.min(5, Math.max(0, bestCount - _voiceUtteranceCounted));
                if (delta > 0) {
                    _voiceUtteranceCounted = bestCount;
                    applyVoiceIncrement(delta);
                }
                if (!isPartial) {
                    _voiceUtteranceCounted = 0;
                }
            }
            if (_voiceListenActive) {
                const cur = (typeof state !== 'undefined' && state && Array.isArray(state.items)) ? state.items[state.active] : null;
                const listeningLbl = window.t ? window.t('voice_listening_status') : 'Dinliyor…';
                if (cur) {
                    const progSuffix = (_voiceLongState.startedAt > 0 && longPct > 0) ? (' • %' + longPct) : '';
                    setVoiceListenStatus(listeningLbl + ' (' + (cur.count || 0) + '/' + (cur.goal || 0) + progSuffix + ')');
                } else {
                    setVoiceListenStatus(listeningLbl);
                }
            }
        }
        function processVoiceRhythmSample(rms, nowMs, opts) {
            const o = opts || {};
            const vad = o.vadState || _voiceVadState;
            const sens = normalizeVoiceSensitivity(o.sensitivity);
            const cooldownMs = normalizeVoiceCooldownMs(o.cooldownMs);
            const baseThr = sens === 'high' ? 0.025 : (sens === 'low' ? 0.085 : 0.048);
            const thr = Math.max(baseThr, (Number(vad.noiseFloor) || 0.015) * 2.2);
            if (!vad.speaking && rms < baseThr) {
                vad.noiseFloor = 0.95 * (Number(vad.noiseFloor) || 0.015) + 0.05 * rms;
            }
            if (!o.isLong) {
                if (rms >= thr) {
                    if (!vad.speaking) {
                        vad.speaking = true;
                        vad.speechStartAt = nowMs;
                    }
                    vad.lastLoudAt = nowMs;
                    return false;
                }
                if (vad.speaking && (nowMs - vad.lastLoudAt) >= 300) {
                    const dur = vad.lastLoudAt - vad.speechStartAt;
                    vad.speaking = false;
                    if (dur >= 240 && (nowMs - vad.lastCountAt) >= cooldownMs) {
                        vad.lastCountAt = nowMs;
                        return true;
                    }
                }
                return false;
            }
            const minSpeechMs = Math.max(1200, Number(o.minSpeechMs) || 1200);
            const silenceEndMs = Math.max(600, Number(o.silenceEndMs) || 900);
            vad.accumSpeechMs = Number(vad.accumSpeechMs) || 0;
            if (rms >= thr) {
                if (!vad.speaking) {
                    vad.speaking = true;
                    vad.speechStartAt = nowMs;
                }
                vad.lastLoudAt = nowMs;
                return false;
            }
            if (vad.speaking && (nowMs - vad.lastLoudAt) >= 280) {
                const segDur = vad.lastLoudAt - vad.speechStartAt;
                vad.speaking = false;
                if (segDur >= 200) {
                    vad.accumSpeechMs += segDur;
                }
            }
            if (!vad.speaking && vad.accumSpeechMs > 0) {
                if ((nowMs - vad.lastLoudAt) >= silenceEndMs && vad.accumSpeechMs >= minSpeechMs && (nowMs - vad.lastCountAt) >= cooldownMs) {
                    vad.lastCountAt = nowMs;
                    vad.accumSpeechMs = 0;
                    return true;
                }
                if ((nowMs - vad.lastLoudAt) >= 12000) {
                    vad.accumSpeechMs = 0;
                }
            }
            return false;
        }
        function stopVoiceRhythmResources() {
            if (_voiceRhythmTimer) { clearInterval(_voiceRhythmTimer); _voiceRhythmTimer = null; }
            if (_voiceRhythmStream) {
                try { _voiceRhythmStream.getTracks().forEach(tr => tr.stop()); } catch (_) {}
                _voiceRhythmStream = null;
            }
            if (_voiceRhythmCtx) {
                try { if (typeof _voiceRhythmCtx.close === 'function') _voiceRhythmCtx.close().catch(() => {}); } catch (_) {}
                _voiceRhythmCtx = null;
            }
            _voiceRhythmAnalyser = null;
        }
        async function startVoiceRhythmMode() {
            stopVoiceRhythmResources();
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
                stopVoiceListening();
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
                return;
            }
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
                });
                if (!_voiceListenActive) {
                    try { stream.getTracks().forEach(tr => tr.stop()); } catch (_) {}
                    return;
                }
                _voiceRhythmStream = stream;
                const AC = window.AudioContext || window.webkitAudioContext;
                const ctx = new AC();
                _voiceRhythmCtx = ctx;
                const src = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 512;
                analyser.smoothingTimeConstant = 0.6;
                src.connect(analyser);
                _voiceRhythmAnalyser = analyser;
                const buf = new Uint8Array(analyser.fftSize);
                const freqBuf = new Uint8Array(analyser.frequencyBinCount);
                _voiceVadState = { speaking: false, speechStartAt: 0, lastLoudAt: 0, lastCountAt: 0, noiseFloor: 0.015, accumSpeechMs: 0 };
                _voiceListenRuntimeMode = 'rhythm';
                syncVoiceListenUI();
                setVoiceListenStatus(window.t ? window.t('voice_listening_status') : 'Dinliyor…');
                _voiceRhythmTimer = setInterval(() => {
                    if (!_voiceListenActive || _voiceListenRuntimeMode !== 'rhythm' || !_voiceRhythmAnalyser) return;
                    _voiceRhythmAnalyser.getByteTimeDomainData(buf);
                    let sumSq = 0;
                    for (let i = 0; i < buf.length; i++) {
                        const v = (buf[i] - 128) / 128;
                        sumSq += v * v;
                    }
                    const rms = Math.sqrt(sumSq / buf.length);
                    // Equalizer (mod şeridi + büyük düğme) gerçek frekans bantları ve ses şiddetiyle boy atar.
                    const spec8 = extractWebAudioSpectrum8(_voiceRhythmAnalyser, freqBuf);
                    applyVoiceEqLevel(Math.min(1, rms * 5.5), 'webaudio', spec8);
                    setVoiceLevelMeter(Math.min(1, rms * 5.5));
                    const nowMs = Date.now();
                    const meta = getActiveVoiceLengthMeta();
                    syncVoiceActiveItemStamp(meta.it);
                    if (!((_voiceMuteUntil > 0 && nowMs < _voiceMuteUntil) || (_voiceRhythmMuteUntil > 0 && nowMs < _voiceRhythmMuteUntil)) && processVoiceRhythmSample(rms, nowMs, {
                        sensitivity: getVoiceSensitivity(),
                        cooldownMs: getVoiceCooldownMs(),
                        vadState: _voiceVadState,
                        isLong: meta.isLong,
                        minSpeechMs: meta.minSpeechMs,
                        silenceEndMs: meta.isLong ? 900 : 300
                    })) {
                        applyVoiceIncrement(1);
                    }
                    if (_voiceListenActive && meta.isLong && meta.minSpeechMs > 0) {
                        const liveDur = (_voiceVadState.accumSpeechMs || 0) + (_voiceVadState.speaking ? Math.max(0, nowMs - _voiceVadState.speechStartAt) : 0);
                        if (liveDur > 0) {
                            const cur = (typeof state !== 'undefined' && state && Array.isArray(state.items)) ? state.items[state.active] : null;
                            const listeningLbl = window.t ? window.t('voice_listening_status') : 'Dinliyor…';
                            const pct = Math.min(99, Math.round((liveDur / meta.minSpeechMs) * 100));
                            if (cur) setVoiceListenStatus(listeningLbl + ' (' + (cur.count || 0) + '/' + (cur.goal || 0) + ' • %' + pct + ')');
                        }
                    }
                }, 50);
            } catch (_) {
                stopVoiceListening();
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
            }
        }
        // Kayıtlı mod "Sesle" ise mikrofon otomatik açılır: uygulama açılışında ve
        // yedek geri yüklendiğinde. Yalnızca bir kez denenir — izin hatasında tekrar
        // tekrar istem gönderilmez.
        let _voiceAutoStartDone = false;
        function maybeAutoStartVoiceForSavedMode(delayMs, force) {
            if (_voiceAutoStartDone) return;
            if (typeof getProgressMode !== 'function' || getProgressMode() !== 'voice') return;
            if (isVoiceLive()) { _voiceAutoStartDone = true; return; }
            // Karşılama ekranı (BAŞLA) hâlâ açıksa kullanıcı dokunuşu beklenir.
            const ov = (typeof document !== 'undefined' && document) ? document.getElementById('authOverlay') : null;
            const waitingUser = !!(ov && ov.style.display !== 'none');
            if (waitingUser && !force) return;
            _voiceAutoStartDone = true;
            const wait = Math.max(0, Number(delayMs) || 0);
            const start = () => {
                try {
                    if (getProgressMode() !== 'voice' || isVoiceLive()) return;
                    if (typeof startVoiceListening === 'function') startVoiceListening();
                } catch (_) {}
            };
            if (wait > 0 && typeof setTimeout === 'function') setTimeout(start, wait);
            else start();
        }
        function startVoiceListening() {
            if (typeof stopDuaAudio === 'function') stopDuaAudio();
            if (typeof stopUserAudioRecording === 'function') stopUserAudioRecording(true);
            _voiceListenActive = true;
            _voiceRhythmMuteUntil = 0;
            _voiceDbFloor = -2.0;
            _voiceNativeRmsVaried = false;
            resetVoiceItemProgress();
            const initTarget = resolveActiveAudioTarget();
            _voiceActiveItemStamp = getVoiceActiveItemStamp(initTarget && initTarget.it);
            acquireAudioWakeLock();
            const prefMode = getVoiceListenMode();
            const langTag = getVoiceLang();
            // Mikrofon açılır açılmaz equalizer/şerit görünür ve hep aynı hizzasında durur.
            try { refreshModeMeterLive(); } catch (_) {}
            kickVoiceEq();
            if (prefMode === 'word') {
                if (typeof window !== 'undefined' && window.AndroidSpeech && typeof window.AndroidSpeech.isAvailable === 'function' && window.AndroidSpeech.isAvailable()) {
                    _voiceListenRuntimeMode = 'word';
                    syncVoiceListenUI();
                    setVoiceListenStatus(window.t ? window.t('voice_listening_status') : 'Dinliyor…');
                    try { window.AndroidSpeech.start(langTag); } catch (_) { stopVoiceListening(); }
                    // Konuşma servisi dB seviyesi verdiyse onu kullan; (yerel tanıma servisi
                    // vermezse) tanıma başlar başlamaz Web Audio metresi devreye girer.
                    return;
                }
                const WebSR = (typeof window !== 'undefined') && (window.SpeechRecognition || window.webkitSpeechRecognition);
                if (WebSR) {
                    try {
                        const rec = new WebSR();
                        rec.continuous = true;
                        rec.interimResults = true;
                        rec.maxAlternatives = 3;
                        if (langTag !== 'auto') rec.lang = langTag;
                        rec.onresult = (ev) => {
                            if (!_voiceListenActive || _voiceListenRuntimeMode !== 'word' || !ev || !ev.results) return;
                            const lastIdx = ev.results.length - 1;
                            const res = ev.results[lastIdx];
                            if (!res) return;
                            const alts = [];
                            for (let a = 0; a < res.length; a++) if (res[a] && res[a].transcript) alts.push(res[a].transcript);
                            handleVoiceRecognitionResult(alts, !res.isFinal);
                        };
                        rec.onerror = (ev) => {
                            const errCode = ev && ev.error;
                            if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
                                stopVoiceListening();
                                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
                            } else if (errCode === 'network') {
                                stopVoiceListening();
                                if (typeof showToast === 'function') showToast(window.t ? window.t('voice_net_fallback') : 'İnternet/konuşma servisi hazır değil — Hızlı Ritim (İnternetsiz) moduna geçebilirsiniz.');
                            }
                        };
                        rec.onend = () => {
                            if (_voiceListenActive && _voiceListenRuntimeMode === 'word' && _voiceWebRec === rec) {
                                _voiceUtteranceCounted = 0;
                                try {
                                    rec.start();
                                } catch (_) {
                                    setTimeout(() => {
                                        if (_voiceListenActive && _voiceListenRuntimeMode === 'word' && _voiceWebRec === rec) {
                                            try { rec.start(); } catch (_) {}
                                        }
                                    }, 250);
                                }
                            }
                        };
                        rec.onaudiostart = () => { if (_voiceListenActive) kickVoiceEq(); };
                        _voiceWebRec = rec;
                        _voiceListenRuntimeMode = 'word';
                        syncVoiceListenUI();
                        setVoiceListenStatus(window.t ? window.t('voice_listening_status') : 'Dinliyor…');
                        rec.start();
                        // Tarayıcının konuşma tanıma API'si ses seviyesi vermez: şiddet
                        // metresi Web Audio mikrofonundan okunur.
                        startVoiceLevelProbe();
                        return;
                    } catch (_) {}
                }
                if (typeof showToast === 'function') {
                    showToast(window.t ? window.t('voice_unsupported_word') : 'Bu cihazda kelime tanıma desteklenmiyor; Hızlı Ritim (İnternetsiz) modu başlatıldı.');
                }
                startVoiceRhythmMode();
                return;
            }
            startVoiceRhythmMode();
        }
        function stopVoiceListening() {
            const wasActive = _voiceListenActive;
            _voiceListenActive = false;
            _voiceListenRuntimeMode = '';
            _voiceActiveItemStamp = '';
            resetVoiceItemProgress();
            stopVoiceAnnouncement();
            if (typeof window !== 'undefined' && window.AndroidSpeech && typeof window.AndroidSpeech.stop === 'function') {
                try { window.AndroidSpeech.stop(); } catch (_) {}
            }
            if (_voiceWebRec) {
                try { _voiceWebRec.onend = null; _voiceWebRec.stop(); } catch (_) {}
                _voiceWebRec = null;
            }
            stopVoiceRhythmResources();
            stopVoiceLevelProbe();
            clearVoiceHashedTargets();
            if (!isAudioAutoCountRunning()) releaseAudioWakeLock();
            try { refreshModeMeterLive(); } catch (_) {}
            if (wasActive || document.getElementById('voiceListenToggleBtn')) syncVoiceListenUI();
        }
        function toggleVoiceListening() {
            if (isVoiceListeningActive()) stopVoiceListening();
            else startVoiceListening();
        }
        if (typeof window !== 'undefined') {
            window.__onNativeSpeechResult = (matches, isPartial) => {
                handleVoiceRecognitionResult(matches, !!isPartial);
            };
            window.__onNativeTtsDone = () => {
                _voiceMuteUntil = Math.min(_voiceMuteUntil, Date.now() + 350);
            };
            // Android SpeechRecognizer.onRmsChanged → canlı ses şiddeti (equalizer).
            window.__onNativeVoiceLevel = (rmsdB, rmsRaw) => {
                if (!_voiceListenActive) return;
                onNativeVoiceLevel(rmsdB, rmsRaw);
            };
            window.__onNativeSpeechError = (code) => {
                if (!_voiceListenActive) return;
                stopVoiceListening();
                if (code === 'permission_denied') {
                    if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
                } else if (code === 'network') {
                    if (typeof showToast === 'function') showToast(window.t ? window.t('voice_net_fallback') : 'İnternet/konuşma servisi hazır değil — Hızlı Ritim (İnternetsiz) moduna geçebilirsiniz.');
                }
            };
        }
        function setVoiceListenMode(mode) {
            if (typeof state === 'undefined' || !state) return;
            state.voiceListenMode = normalizeVoiceListenMode(mode);
            if (typeof save === 'function') save();
            syncVoiceListenUI();
            if (isVoiceListeningActive()) {
                stopVoiceListening();
                startVoiceListening();
            }
            if (document.getElementById('voiceListenSettingsOverlay')) openVoiceListenSettings();
        }
        function setVoiceLang(langTag) {
            if (typeof state === 'undefined' || !state) return;
            state.voiceLang = normalizeVoiceLang(langTag);
            if (typeof save === 'function') save();
            if (isVoiceListeningActive() && _voiceListenRuntimeMode === 'word') {
                stopVoiceListening();
                startVoiceListening();
            }
            if (document.getElementById('voiceListenSettingsOverlay')) openVoiceListenSettings();
        }
        function setVoiceSensitivity(sens) {
            if (typeof state === 'undefined' || !state) return;
            state.voiceSensitivity = normalizeVoiceSensitivity(sens);
            if (typeof save === 'function') save();
            if (document.getElementById('voiceListenSettingsOverlay')) openVoiceListenSettings();
        }
        function setVoiceCooldownMs(ms) {
            if (typeof state === 'undefined' || !state) return;
            state.voiceCooldownMs = normalizeVoiceCooldownMs(ms);
            if (typeof save === 'function') save();
            if (document.getElementById('voiceListenSettingsOverlay')) openVoiceListenSettings();
        }
        function setVoiceCustomPhrase(val) {
            _voiceCustomPhrase = String(val || '').slice(0, 120);
            _voiceUtteranceCounted = 0;
        }
        function openVoiceListenSettings() {
            const eski = document.getElementById('voiceListenSettingsOverlay');
            if (eski) eski.remove();
            const m = document.createElement('div');
            m.id = 'voiceListenSettingsOverlay';
            m.onclick = (e) => { if (e.target === m) m.remove(); };
            m.style.cssText = 'position:fixed; inset:0; z-index:9500; background:rgba(0,0,0,.65); display:flex; align-items:flex-end; justify-content:center;';
            const mode = getVoiceListenMode();
            const lang = getVoiceLang();
            const sens = getVoiceSensitivity();
            const cooldown = getVoiceCooldownMs();
            const chimeOn = isVoiceTransitionChimeEnabled();
            const announceOn = isVoiceAnnounceNextEnabled();
            const chip = (active, actionAttrs, label) =>
                '<button type="button" ' + actionAttrs + ' style="flex:1; padding:10px 6px; border-radius:10px; border:1px solid ' + (active ? 'var(--accent)' : 'rgba(255,255,255,0.14)') + '; background:' + (active ? 'var(--accent)' : 'rgba(255,255,255,0.06)') + '; color:' + (active ? '#fff' : 'var(--text)') + '; font-size:0.82rem; font-weight:700; cursor:pointer;">' + label + '</button>';
            const wordHtml = '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('voice_lang_label') : 'Konuşma Dili') + '</div>'
                + '<div style="display:flex; gap:6px; margin-bottom:14px;">'
                + [['tr-TR', 'TR'], ['ar-SA', 'AR'], ['en-US', 'EN'], ['auto', 'Auto']].map(([code, lbl]) => chip(lang === code, 'data-on-click="setVoiceLang" data-arg0="' + code + '"', lbl)).join('')
                + '</div>'
                + '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:6px;">' + escapeHtml(window.t ? window.t('voice_custom_word_label') : 'Hedef Kelime (isteğe bağlı, sadece RAM)') + '</div>'
                + '<input id="voiceCustomPhraseInput" type="text" autocomplete="off" autocorrect="off" spellcheck="false" value="' + escapeHtml(_voiceCustomPhrase) + '" data-on-input="setVoiceCustomPhrase" placeholder="' + escapeHtml(window.t ? window.t('voice_custom_word_placeholder') : 'Örn: saymak istediğiniz ifade...') + '" style="width:100%; box-sizing:border-box; padding:10px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.16); background:rgba(255,255,255,0.06); color:var(--text); font-size:0.88rem; margin-bottom:14px;">';
            const rhythmHtml = '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('voice_sensitivity_label') : 'Mikrofon Hassasiyeti') + '</div>'
                + '<div style="display:flex; gap:6px; margin-bottom:14px;">'
                + chip(sens === 'high', 'data-on-click="setVoiceSensitivity" data-arg0="high"', escapeHtml(window.t ? window.t('voice_sens_high') : 'Yüksek (Sessiz)'))
                + chip(sens === 'medium', 'data-on-click="setVoiceSensitivity" data-arg0="medium"', escapeHtml(window.t ? window.t('voice_sens_medium') : 'Normal'))
                + chip(sens === 'low', 'data-on-click="setVoiceSensitivity" data-arg0="low"', escapeHtml(window.t ? window.t('voice_sens_low') : 'Düşük (Gürültülü)'))
                + '</div>'
                + '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('voice_cooldown_label') : 'Sayım Arası En Az Süre') + '</div>'
                + '<div style="display:flex; gap:6px; margin-bottom:14px;">'
                + [600, 800, 1200, 1800].map(ms => chip(cooldown === ms, 'data-on-click="setVoiceCooldownMs" data-arg0="' + ms + '"', (ms / 1000) + ' s')).join('')
                + '</div>';
            m.innerHTML = '<div style="width:100%; max-width:520px; background:var(--card); border-radius:20px 20px 0 0; padding:18px 16px calc(18px + env(safe-area-inset-bottom, 0px)); max-height:80vh; overflow-y:auto;">'
                + '<div style="font-size:1.05rem; font-weight:800; color:var(--text); margin-bottom:12px;">🎙️ ' + escapeHtml(window.t ? window.t('voice_settings_title') : 'Sesli Zikir Ayarları') + '</div>'
                + '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('voice_mode_label') : 'Dinleme Modu') + '</div>'
                + '<div style="display:flex; gap:8px; margin-bottom:14px;">'
                + chip(mode === 'word', 'data-on-click="setVoiceListenMode" data-arg0="word"', '🗣️ ' + escapeHtml(window.t ? window.t('voice_mode_word') : 'Kelime Tanıma'))
                + chip(mode === 'rhythm', 'data-on-click="setVoiceListenMode" data-arg0="rhythm"', '〰️ ' + escapeHtml(window.t ? window.t('voice_mode_rhythm') : 'Hızlı Ritim (İnternetsiz)'))
                + '</div>'
                + (mode === 'word' ? wordHtml : rhythmHtml)
                + '<div style="font-size:0.82rem; font-weight:700; color:var(--muted); margin-bottom:8px;">' + escapeHtml(window.t ? window.t('voice_transition_section') : 'Zikir Geçiş Bildirimi') + '</div>'
                + '<div style="display:grid; gap:8px; margin-bottom:14px;">'
                + '<button id="voiceTransitionChimeBtn" type="button" data-on-click="toggleVoiceTransitionChime" style="width:100%; display:flex; align-items:center; justify-content:space-between; padding:11px 12px; border-radius:12px; border:1px solid ' + (chimeOn ? 'var(--accent)' : 'rgba(255,255,255,0.12)') + '; background:' + (chimeOn ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.05)') + '; color:var(--text); font-weight:700; font-size:0.86rem; cursor:pointer;">'
                + '<span>🔔 ' + escapeHtml(window.t ? window.t('voice_transition_chime_label') : 'Geçiş Sinyali ve Bildirim') + '</span>'
                + '<span style="padding:3px 9px; border-radius:999px; background:' + (chimeOn ? 'var(--accent)' : 'rgba(255,255,255,0.12)') + '; color:#fff; font-size:0.74rem;">' + (chimeOn ? 'ON' : 'OFF') + '</span>'
                + '</button>'
                + '<button id="voiceAnnounceNextBtn" type="button" data-on-click="toggleVoiceAnnounceNext" style="width:100%; display:flex; align-items:center; justify-content:space-between; padding:11px 12px; border-radius:12px; border:1px solid ' + (announceOn ? 'var(--accent)' : 'rgba(255,255,255,0.12)') + '; background:' + (announceOn ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.05)') + '; color:var(--text); font-weight:700; font-size:0.86rem; cursor:pointer;">'
                + '<span>🗣️ ' + escapeHtml(window.t ? window.t('voice_announce_next_label') : 'Yeni Zikri Sesli Söyle') + '</span>'
                + '<span style="padding:3px 9px; border-radius:999px; background:' + (announceOn ? 'var(--accent)' : 'rgba(255,255,255,0.12)') + '; color:#fff; font-size:0.74rem;">' + (announceOn ? 'ON' : 'OFF') + '</span>'
                + '</button>'
                + '</div>'
                + '<div style="font-size:0.78rem; line-height:1.45; color:var(--muted); background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:10px 12px; margin-bottom:14px;">' + escapeHtml(window.t ? window.t('voice_privacy_note') : 'Mikrofon kaydı telefona yazılmaz. Kelime Tanıma cihazın konuşma servisini kullanır; Hızlı Ritim tamamen internetsizdir.') + '</div>'
                + '<button type="button" data-on-click="removeById" data-arg0="voiceListenSettingsOverlay" style="width:100%; padding:12px; background:rgba(255,255,255,0.08); color:var(--text); border:1px solid rgba(255,255,255,0.12); border-radius:12px; font-weight:700; cursor:pointer;">' + escapeHtml(window.t ? window.t('btn_close') : 'Kapat') + '</button>'
                + '</div>';
            document.body.appendChild(m);
        }
        function openKariPicker() {
            const eski = document.getElementById('kariPickerOverlay');
            if (eski) eski.remove();
            const m = document.createElement('div');
            m.id = 'kariPickerOverlay';
            m.onclick = (e) => { if (e.target === m) m.remove(); };
            m.style.cssText = 'position:fixed; inset:0; z-index:9500; background:rgba(0,0,0,.6); display:flex; align-items:flex-end; justify-content:center;';
            const kariSatirlari = AUDIO_KARILER.map(k => {
                const secili = k.id === getAudioKari();
                return '<button data-on-click="setAudioKari" data-arg0="' + k.id + '" style="display:block; width:100%; text-align:left; padding:12px 16px; background:' + (secili ? 'var(--accent)' : 'transparent') + '; color:' + (secili ? '#fff' : 'var(--text)') + '; border:none; border-radius:10px; font-size:0.95rem; font-weight:600; cursor:pointer;">' + (secili ? '✓ ' : '') + k.ad + '</button>';
            }).join('');
            // Seçilen kârinin kaynağı sunucuda bozuksa geçici yedek kâri çalıyor olabilir;
            // kullanıcı etiketteki yabancı ismi burada açıklamasını bulur.
            const geciciUyari = (duaAudioFiiliKari && duaAudioFiiliKari !== getAudioKari())
                ? '<div style="font-size:0.8rem; line-height:1.5; opacity:0.8; color:var(--text); margin:-4px 0 12px;">⚠️ Seçtiğiniz kârinin ses kaynağı şu anda sunucuda çalışmıyor; geçici olarak <b>' + kariAdi(duaAudioFiiliKari) + '</b> çalıyor. Yeni sure başladığında seçiminiz yeniden denenir.</div>'
                : '';
            m.innerHTML = '<div style="width:100%; max-width:520px; background:var(--card); border-radius:20px 20px 0 0; padding:18px 16px calc(18px + env(safe-area-inset-bottom, 0px)); max-height:70vh; overflow-y:auto;">'
                + '<div style="font-size:1.05rem; font-weight:800; color:var(--text); margin-bottom:12px;">🎧 Kâri Seç</div>'
                + geciciUyari
                + '<div style="display:grid; gap:2px;">' + kariSatirlari + '</div>'
                + '<button data-on-click="removeById" data-arg0="kariPickerOverlay" style="margin-top:16px; width:100%; padding:12px; background:rgba(255,255,255,0.08); color:var(--text); border:1px solid rgba(255,255,255,0.12); border-radius:12px; font-weight:700; cursor:pointer;">Kapat</button>'
                + '</div>';
            document.body.appendChild(m);
        }
        function setAudioKari(id) {
            if (!AUDIO_KARILER.some(k => k.id === id)) return;
            const ov = document.getElementById('kariPickerOverlay');
            if (ov) ov.remove();
            if (id === getAudioKari()) { openKariPicker(); return; }
            state.audioKari = id;
            if (typeof save === 'function') save();
            // Kâri değişince kaldığı yerden devam: Kur'an akışı sürüyorsa aynı
            // sure/ayet yeni kâriyle yeniden kurulur. Çalıyorsa anında sürer;
            // duraklatılmışsa konum korunur, oynat'a basınca aynı ayetten açılır.
            // Zikir/Esma ve kullanıcı kliplerinin ayet akışı olmadığı için o dal eskisi gibi durur.
            const kuranAkisi = duaAudioKey && !String(duaAudioKey).startsWith('zikir|') && !String(duaAudioKey).startsWith('user|')
                && duaAudioSure >= 1 && duaAudioAyet >= duaAudioBasAyet && duaAudioAyet <= duaAudioSonAyet;
            if (!kuranAkisi) { stopDuaAudio(); openKariPicker(); return; }
            const sure = duaAudioSure;
            const bas = Math.max(1, duaAudioBasAyet || 1);
            const son = Math.max(bas, duaAudioSonAyet);
            const ayet = Math.min(Math.max(duaAudioAyet, bas), son);
            const caliyordu = !!(duaAudioEl && !duaAudioEl.paused);
            duaAudioJeton++;                       // eski kâriyle süren indirmeleri iptal et
            if (duaAudioEl) { try { duaAudioEl.pause(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            sesBlobunuBirak();                     // eski kârinin baytları RAM'den bırakılır
            duaAudioKey = id + '|' + sure + '|' + bas;
            duaAudioBasAyet = bas; duaAudioSonAyet = son;
            duaAudioSure = sure; duaAudioAyet = ayet;
            duaAudioBitti = false;
            duaAudioFiiliKari = '';               // yeni seçim önce kendisi denenir; bozuksa ayetCal yedeği kurar
            setDuaAudioProgress(0);
            openKariPicker();
            if (caliyordu) {
                ayetCal(sure, ayet);               // aynı ayetten yeni kâriyle kesintisiz sürer
            } else {
                setDuaAudioLabel('🎧 ' + kariAdi(id) + audioIlerlemeEtiketi(ayet) + ' ▾');
            }
        }
        function setDuaView(view) {
            currentDuaView = view;
            updateUI();
            if (state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
        }

        let isTopHidden = false;
        function toggleTopVisibility() {
            isTopHidden = !isTopHidden;
            document.body.classList.toggle('top-hidden', isTopHidden);
            const header = document.querySelector('.header');
            const duaHeader = document.querySelector('.dua-header');
            const mainContainer = document.querySelector('.main-container');
            const iconPath = document.querySelector('#top_toggle_icon path');
            
            if (isTopHidden) {
                if (header) header.style.display = 'none';
                if (duaHeader) duaHeader.style.display = 'none';
                if (mainContainer) mainContainer.style.paddingTop = '';
                if (iconPath) iconPath.setAttribute('d', 'M6 9l6 6 6-6'); // Aşağı ok
            } else {
                if (header) header.style.display = 'flex';
                if (duaHeader) duaHeader.style.display = 'flex';
                if (mainContainer) mainContainer.style.paddingTop = ''; // Varsayılan CSS'e döner
                if (iconPath) iconPath.setAttribute('d', 'M18 15l-6-6-6 6'); // Yukarı ok
            }
            if (typeof fitTextToScreen === 'function' && state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
        }

        function getCurrentLang() {
            if (typeof window !== 'undefined' && window.currentLang) {
                return window.currentLang;
            }
            if (typeof window !== 'undefined' && window.I18N && window.I18N.currentLang) {
                return window.I18N.currentLang;
            }
            if (typeof state !== 'undefined' && state.language && state.language !== 'system') {
                return state.language;
            }
            return 'tr';
        }
        window.getCurrentLang = getCurrentLang;

        function getDuaTextValue(item, lang) {
            if (!item) return '';
            const l = lang || getCurrentLang();
            if (item.texts && item.texts[l]) return String(item.texts[l]);
            const pId = String(item.prayerId || item.id || '');
            if (pId && Array.isArray(prayerPool)) {
                const poolItem = prayerPool.find(p => String(p && p.id) === pId);
                if (poolItem?.texts && poolItem.texts[l]) return String(poolItem.texts[l]);
                if (poolItem && !item.text && poolItem.text) return String(poolItem.text);
            }
            return String(item.text ?? item.dua ?? item.note ?? '');
        }

        function getDuaMeaningValue(item, lang) {
            if (!item) return '';
            const l = lang || getCurrentLang();
            if (item.meanings && item.meanings[l]) return String(item.meanings[l]);
            const pId = String(item.prayerId || item.id || '');
            if (pId && Array.isArray(prayerPool)) {
                const poolItem = prayerPool.find(p => String(p && p.id) === pId);
                if (poolItem?.meanings && poolItem.meanings[l]) return String(poolItem.meanings[l]);
                if (poolItem && !item.meaning && poolItem.meaning) return String(poolItem.meaning);
            }
            return String(item.meaning ?? item.meal ?? item.translation ?? item.anlam ?? '');
        }

        function getDuaNameValue(item, lang) {
            if (!item) return '';
            const l = lang || getCurrentLang();
            if (item.names && item.names[l]) return String(item.names[l]);
            const pId = String(item.prayerId || item.id || '');
            if (pId && Array.isArray(prayerPool)) {
                const poolItem = prayerPool.find(p => String(p && p.id) === pId);
                if (poolItem?.names && poolItem.names[l]) return String(poolItem.names[l]);
                if (poolItem && !item.name && poolItem.name) return String(poolItem.name);
            }
            return String(item.name || item.title || '');
        }

        function getDuaArabicValue(item) {
            return String(item?.arabic ?? item?.arapca ?? '');
        }

        function getDuaSourceValue(item) {
            return String(item?.source ?? item?.kaynak ?? '');
        }

        // Eski sürüm ID'leri için isim eşlemesi ARTIK telefona gömülü değil.
        // Kutsal kelimeler telefona asla yazılmaz: legacyMap, GitHub'daki
        // dualar.json'dan yükleme sırasında çekilir (window.LEGACY_ID_MAP).

        function resolveDuaItem(it) {
            if (!it || typeof it !== 'object') return { id: generateId(), prayerId: '', name: 'Dua', text: '', meaning: '', goal: 33, count: 0 };
            const pId = String(it.prayerId || it.id || '');
            // Kur'an öğeleri (dualar2.json) ana veri tazelemesinde havuza geri konur.
            if (typeof kuranHavuzunuUygula === 'function') kuranHavuzunuUygula();
            // Eski sürüm ID'leri için eşleme GitHub'daki dualar.json'dan gelir.
            // Değer hem depo ID'si (d00001) hem eski ad olabilir; ikisi de denenir.
            const legacyRef = String((window.LEGACY_ID_MAP || {})[pId] || '');
            const pool = Array.isArray(prayerPool) ? prayerPool : [];
            let poolItem = pool.find(p => String(p.id) === pId)
                || (legacyRef ? pool.find(p => String(p.id) === legacyRef) : undefined)
                || (legacyRef ? pool.find(p => String(p.name || '').toLowerCase().trim() === legacyRef.toLowerCase().trim()) : undefined);
            // Kişisel dualar GitHub havuzunda yoktur; kullanıcının Drive alanında saklanır.
            // (Liste öğelerinde yalnızca ID + sayaç tutulur — gizlilik ilkesi gereği
            // metinler telefona asla yazılmaz, her görüntülemede buradan çözülür.)
            // Eğer ID ile bulunamadıysa ad üzerinden havuzda ara:
            if (!poolItem && it.name) {
                const sName = String(it.name).toLowerCase().trim();
                poolItem = pool.find(p => String(p.name || '').toLowerCase().trim() === sName);
            }

            const privItem = poolItem ? null : findPrivatePrayerById(pId);
            const target = poolItem || privItem || it;
            const lang = getCurrentLang();

            const localizedName = (target.names && target.names[lang])
                || (lang === 'tr' ? (poolItem?.name || privItem?.name || it.name || it.title) : null)
                || poolItem?.name || privItem?.name || it.name || it.title
                || (it.text ? (it.text.substring(0, 15) + '...') : 'Dua');

            const localizedText = (target.texts && target.texts[lang])
                || (lang === 'tr' ? (poolItem?.text || privItem?.text || it.text) : null)
                || poolItem?.text || privItem?.text || it.text || '';

            const localizedMeaning = (target.meanings && target.meanings[lang])
                || (lang === 'tr' ? (poolItem?.meaning || privItem?.meaning || it.meaning) : null)
                || poolItem?.meaning || privItem?.meaning || it.meaning || '';

            return {
                id: it.id || pId || generateId(),
                prayerId: (poolItem?.id) || (privItem?.id) || pId,
                name: localizedName,
                names: target.names || poolItem?.names || it.names || {},
                text: localizedText,
                texts: target.texts || poolItem?.texts || it.texts || {},
                meaning: localizedMeaning,
                meanings: target.meanings || poolItem?.meanings || it.meanings || {},
                arabic: poolItem?.arabic || poolItem?.arapca || privItem?.arabic || privItem?.arapca || it.arabic || it.arapca || '',
                source: poolItem?.source || poolItem?.kaynak || privItem?.source || privItem?.kaynak || it.source || it.kaynak || '',
                sure: Number(poolItem?.sure || privItem?.sure || it.sure) || 0,
                ayet: Number(poolItem?.ayet || privItem?.ayet || it.ayet) || 0,
                ses: poolItem?.ses || privItem?.ses || it.ses || '',
                goal: Math.max(1, Number(it.goal) || Number(poolItem?.goal) || Number(privItem?.goal) || 33),
                count: Math.max(0, Number(it.count) || 0)
            };
        }

        // Kişisel duayı ID ile bulur (bellekteki kopya + Drive'dan çekilen kopya).
        function findPrivatePrayerById(id) {
            const key = String(id || '');
            if (!key) return null;
            if (Array.isArray(state.customDepotPrayers)) {
                const hit = state.customDepotPrayers.find(p => p && String(p.id) === key);
                if (hit) return hit;
            }
            if (Array.isArray(window.cachedPrivatePrayers)) {
                return window.cachedPrivatePrayers.find(p => p && String(p.id) === key) || null;
            }
            return null;
        }

        function prepareMinimalStateForSaving(st) {
            if (!st || typeof st !== 'object') return st;
            const clone = JSON.parse(JSON.stringify(st));
            // İstatistikler sınırsız büyümesin diye buluta yalnızca son ~1 yıl gönderilir;
            // eski kayıtlar telefonda (localStorage) korunmaya devam eder.
            const capStats = (obj) => {
                if (!obj || typeof obj !== 'object') return obj;
                const keys = Object.keys(obj);
                if (keys.length <= 365) return obj;
                const sorted = keys.slice().sort();
                const out = {};
                sorted.slice(-365).forEach(k => { out[k] = obj[k]; });
                return out;
            };
            // state.items aktif listenin kopyasıdır (içeriği state.lists'te zaten var);
            // büyük dua metinlerini buluta taşımamak için çıkarılır — geri yüklemede
            // syncActiveListIntoState() onu aktif listeden yeniden kurar.
            // customDepotPrayers da yalnızca yerel bir önbellektir; asıl kopya
            // kullanıcının Drive alanında saklanır (fetchPrivatePrayersFromDrive).
            // selectedSharedList tam dua metinli bulut listesidir — GİZLİLİK gereği
            // kalıcı hafızaya asla yazılmaz.
            delete clone.items;
            delete clone.customDepotPrayers;
            delete clone.selectedSharedList;
            // Bulut durumunun ne zaman güncellendiğini kaydet: çakışmada en güncel olan kazanır
            clone.savedAt = new Date().toISOString();
            clone.stats = capStats(clone.stats);
            clone.itemStats = capStats(clone.itemStats);
            // Sistem listeleri (Sade Sayaç, Genel Liste) kullanıcının kendi listeleri değildir:
            // uygulama arayüzünde zaten gizlidirler. Buluta yazılmazlar; böylece yöneticiden
            // silinince telefonun bir sonraki kaydında GERİ GELMEZLER.
            if (Array.isArray(clone.lists)) {
                clone.lists = clone.lists.filter(l => {
                    const lid = String((l && (l.id || l.list_id)) || '');
                    return lid !== 'list_sayac' && lid !== 'list_default' && lid !== 'list_single_prayer';
                });
            }
            if (Array.isArray(clone.lists)) {
                clone.lists.forEach(list => {
                    if (Array.isArray(list.items)) {
                        list.items = list.items.map(it => ({
                            id: it.id || it.prayerId || generateId(),
                            prayerId: it.prayerId || it.id,
                            goal: normalizeGoal(it.goal),
                            count: Math.max(0, Number(it.count) || 0)
                        }));
                    }
                    list.stats = capStats(list.stats);
                    list.itemStats = capStats(list.itemStats);
                });
            }
            return clone;
        }

        function sanitizeDuaItem(it) {
            const item = it && typeof it === 'object' ? it : {};
            const goal = Math.max(1, Number(item.goal) || 33);
            const count = Math.max(0, Number(item.count) || 0);
            const pId = item.prayerId || item.id || '';
            return {
                id: item.id || generateId(),
                prayerId: pId,
                name: String(item.name || item.title || ''),
                names: item.names || {},
                texts: item.texts || {},
                meanings: item.meanings || {},
                goal,
                count,
                text: getDuaTextValue(item),
                meaning: getDuaMeaningValue(item),
                arabic: getDuaArabicValue(item),
                source: getDuaSourceValue(item)
            };
        }

        function createEmptyList(name = 'Yeni Liste') {
            return {
                id: 'list_' + generateId(),
                name: String(name || 'Yeni Liste').trim() || 'Yeni Liste',
                items: [],
                active: 0,
                stats: {},
                itemStats: {}
            };
        }

        function cloneDuaItemForPersonalList(item) {
            const safe = sanitizeDuaItem(item);
            return { ...safe, id: safe.prayerId || safe.id || generateId(), count: 0 };
        }

