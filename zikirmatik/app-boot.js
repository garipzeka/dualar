/* app-boot part 1 */
        // Hata ayıklama altyapısı: normal kullanımda sessizdir. Tarayıcı konsolunda
        // `window.__ZIKIRMATIK_DEBUG__ = true` yapıldığında yakalanan hatalar ve
        // bilgi log'ları görünür. Üretim davranışını değiştirmez.
        window.__ZIKIRMATIK_DEBUG__ = false;
        window.__debugErrors = [];
        window.__debugCatchBusy = false;
        window.__debugCatch = function (err) {
            if (window.__debugCatchBusy) return;
            window.__debugCatchBusy = true;
            try {
                window.__debugErrors.push({ t: Date.now(), m: (err && err.message) || String(err) });
                if (window.__debugErrors.length > 100) window.__debugErrors.shift();
                if (window.__ZIKIRMATIK_DEBUG__) window.__debugWarn && window.__debugWarn('[yakalanan]', err);
            } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
            window.__debugCatchBusy = false;
        };
        window.__debugLog = function () {
            if (!window.__ZIKIRMATIK_DEBUG__) return;
            try { console.log.apply(console, arguments); } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
        };
        window.__debugWarn = function () {
            if (!window.__ZIKIRMATIK_DEBUG__) return;
            try { console.warn.apply(console, arguments); } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
        };

        // Tanılama: yakalanmayan JS hatalarında ekranda kırmızı bant gösterir,
        // böylece hata anında telefonun ekranından okunup bildirilebilir.
        (function () {
            function showErr(msg) {
                try {
                    var b = document.getElementById('__errbanner');
                    if (!b) {
                        b = document.createElement('div');
                        b.id = '__errbanner';
                        b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#b91c1c;color:#fff;font:11px/1.5 monospace;padding:6px 10px;max-height:38%;overflow:auto;word-break:break-all;';
                        (document.body || document.documentElement).appendChild(b);
                    }
                    var d = document.createElement('div');
                    d.textContent = msg;
                    b.appendChild(d);
                } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
            }
            window.addEventListener('error', function (e) {
                showErr('JS HATASI: ' + ((e && e.message) || '?') + ' @ ' + ((e && e.filename) || '') + ':' + ((e && e.lineno) || ''));
            });
            window.addEventListener('unhandledrejection', function (e) {
                var r = e && e.reason;
                var t = (r && r.message) || (typeof r === 'string' ? r : '');
                if (!t) { try { t = JSON.stringify(r) || String(r); } catch (x) { t = String(r); } }
                showErr('PROMIS: ' + t);
            });
        })();

/* app-boot part 2 */
        // Ayarları İLK BOYAMADAN ÖNCE uygula (flicker önleme).
        // Not: güncel ayar anahtarı 'zikir_app_ui_settings'tir; eski
        // 'zikir_app_settings' anahtarı ölüdır ve hiçbir zaman dolmaz.
        try {
            const raw = localStorage.getItem('zikir_app_ui_settings');
            if (raw) {
                const saved = JSON.parse(raw);
                if (saved.language) {
                    let effLang = saved.language;
                    if (effLang === 'system') {
                        try {
                            let nl = (navigator.languages && navigator.languages.length) ? navigator.languages[0] : (navigator.language || 'tr');
                            let cd = nl.toLowerCase().split(/[-_]/)[0];
                            // Çeviri modülündeki SUPPORTED_LANGUAGES ile aynı liste tutulmalı; aksi halde
                            // bu erken script desteklenen bir dili 'en' sanıp ilk boyamada yanlış dil/RTL uygular.
                            effLang = ['tr','en','de','fr','ar','ru','es','id','ja','zh','hi','bn','pt','ur'].includes(cd) ? cd : 'en';
                        } catch(_) { effLang = 'tr'; }
                    }
                    document.documentElement.setAttribute('lang', effLang);
                    window.currentLang = effLang;
                    if (effLang === 'ar' || effLang === 'ur') {
                        document.documentElement.setAttribute('dir', 'rtl');
                        document.documentElement.classList.add('lang-rtl');
                    }
                }

                const st = document.documentElement.style;
                if (typeof saved.theme !== 'undefined') {
                    document.documentElement.setAttribute('data-theme', saved.theme);
                }
                if (saved.duaFontSize) st.setProperty('--dua-font-size', saved.duaFontSize + 'rem');
                if (saved.titleFontSize) st.setProperty('--title-font-size', saved.titleFontSize + 'rem');
                if (saved.countFontSize) st.setProperty('--count-font-size', saved.countFontSize + 'rem');
                if (saved.duaColor) st.setProperty('--dua-color', saved.duaColor);
                if (saved.accent) st.setProperty('--accent', saved.accent);
                if (saved.duaFontFamily) st.setProperty('--dua-font-family', saved.duaFontFamily);
                if (saved.duaFontWeight) st.setProperty('--dua-font-weight', saved.duaFontWeight);
                if (saved.duaFontStyle) st.setProperty('--dua-font-style', saved.duaFontStyle);
                if (saved.duaLineHeight) {
                    // 1.6 eski varsayılanıydı; kullanıcı değiştirmemişse yeni varsayılana (1.4) taşınmış sayılır
                    const lh = Number(saved.duaLineHeight);
                    st.setProperty('--dua-line-height', lh === 1.6 ? 1.4 : saved.duaLineHeight);
                }
                if (saved.bgColor) st.setProperty('--bg-color', saved.bgColor);
                if (saved.duaTextEffect && saved.duaTextEffect !== 'none') {
                    // Efekt gölge tonlarını ilk boyamadan önce türet (efektin "sonradan belirmesi" olmasın)
                    const fxShade = (hx, pc) => {
                        try {
                            let h = String(hx || '').replace('#', '');
                            if (h.length === 3) h = h.split('').map(c => c + c).join('');
                            if (!/^[0-9a-fA-F]{6}$/.test(h)) return hx;
                            const n = parseInt(h, 16), t = pc < 0 ? 0 : 255, p = Math.abs(pc);
                            const ch = v => Math.round((t - v) * p + v);
                            return '#' + ((1 << 24) + (ch((n >> 16) & 255) << 16) + (ch((n >> 8) & 255) << 8) + ch(n & 255)).toString(16).slice(1);
                        } catch (err) { return hx; }
                    };
                    const fxB = saved.duaColor || '#f8fafc';
                    st.setProperty('--dua-fx-dark', fxShade(fxB, -0.55));
                    st.setProperty('--dua-fx-darker', fxShade(fxB, -0.75));
                    document.documentElement.setAttribute('data-dua-fx', saved.duaTextEffect);
                }
            }
        } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
        
        if (window.location.pathname === '/zikir') {
            window.location.replace('/zikir/');
        }

/* app-boot part 3 */
        /* Kıble haritası yalnızca harita ekranı açılınca asenkron yüklenir
         * (ilk açılışı yavaşlatmaz). Google Maps API anahtarı boş bırakılırsa
         * ücretsiz etkileşimli Leaflet haritası (uydu + sokak haritası) ile
         * konumunuzdan Kâbe'ye uzanan gerçek jeodezik hat çizilir. */
        window.GOOGLE_MAPS_KEY = '';

/* app-boot part 4 */
        window.GITHUB_PRAYERS_URL = "https://raw.githubusercontent.com/garipzeka/dualar/main/dualar.json";
        window.DUA_SOURCES = [
            "https://raw.githubusercontent.com/garipzeka/dualar/main/dualar.json",
            "https://cdn.jsdelivr.net/gh/garipzeka/dualar@main/dualar.json",
            "https://dualar.garipzeka.workers.dev/dualar.json",
            "https://codeberg.org/garipzeka/dualar/raw/branch/main/dualar.json"
        ];
        window.KURAN_SOURCES = [
            "https://raw.githubusercontent.com/garipzeka/dualar/main/dualar2.json",
            "https://cdn.jsdelivr.net/gh/garipzeka/dualar@main/dualar2.json",
            "https://dualar.garipzeka.workers.dev/dualar2.json",
            "https://codeberg.org/garipzeka/dualar/raw/branch/main/dualar2.json"
        ];

        window.AUDIO_PROXY_URL = "https://dualar.garipzeka.workers.dev";
        window.AUDIO_PROXY_FALLBACK_URL = "https://dualar.garipzeka.workers.dev";

        // 🖥️ Yerel test (server.js - localhost:5500) veya yerel varlık (Capacitor / localhost):
        if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
            if (location.port === '5500') {
                window.AUDIO_PROXY_URL = location.origin;
            }
            window.DUA_SOURCES.unshift(location.origin + "/dualar.json");
            window.KURAN_SOURCES.unshift(location.origin + "/dualar2.json");
        }

/* app-boot part 5 */
        // Uygulama verileri yalnızca cihazda ve kullanıcının kendi Google Drive alanında tutulur.
