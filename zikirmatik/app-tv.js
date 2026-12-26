/* Zikirmatik Google TV / Android TV uyumluluk katmani.
 * Telefon ve tabletlerde tamamen pasiftir: detectTv() false dondugunde
 * hicbir DOM degisikligi veya tus dinleyicisi eklenmez. */
(function () {
    'use strict';

    var TV_UA_RE = /\b(Android\s+TV|GoogleTV|BRAVIA|AFT[A-Z0-9]+|MIBOX|SHIELD\s+Android\s+TV|SmartTV|SMART-TV|CrKey)\b/i;
    var NATIVE_FOCUSABLE = { BUTTON: 1, A: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1, SUMMARY: 1 };
    var SCROLLABLE_SELECTORS = '.dua-scroll-wrapper, #listPreviewContent, #genelIstatistikRows, #tvPrivacyBody, #termsModalBody, #tvAyah';
    var DYNAMIC_OVERLAY_IDS = [
        'modeSegSettingsOverlay',
        'voiceListenSettingsOverlay',
        'audioRepeatSettingsOverlay',
        'kariPickerOverlay',
        'userAudioModalOverlay'
    ];
    var SHEET_IDS = ['qiblaMapSheet', 'qiblaSheet', 'appearanceSheet', 'settingsSheet', 'statsSheet'];
    var TEXT_INPUT_TYPES = { text: 1, search: 1, url: 1, tel: 1, password: 1, email: 1, number: 1 };

    function detectTv() {
        try {
            if (window.AndroidDevice && typeof window.AndroidDevice.isTv === 'function' && window.AndroidDevice.isTv() === true) {
                return true;
            }
        } catch (_) {}
        try {
            var ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
            if (ua && TV_UA_RE.test(ua)) return true;
        } catch (_) {}
        try {
            if (typeof location !== 'undefined' && /[?&]tv=1\b/.test(location.search || '')) return true;
        } catch (_) {}
        return false;
    }

    var isTv = detectTv();
    window.__ZIKIRMATIK_IS_TV__ = Boolean(isTv);

    if (!isTv) {
        window.ZikirmatikTV = { isTv: false };
        return;
    }

    var docEl = document.documentElement;
    if (docEl) {
        docEl.setAttribute('data-tv', '1');
        try {
            var dev = window.AndroidDevice;
            var hasBrowser = !(dev && typeof dev.hasBrowser === 'function' && !dev.hasBrowser());
            var hasMic = !(dev && typeof dev.hasMicrophone === 'function' && !dev.hasMicrophone());
            var hasCompass = !(dev && typeof dev.hasCompass === 'function' && !dev.hasCompass());
            if (!hasBrowser) docEl.setAttribute('data-tv-nobrowser', '1');
            if (!hasMic) docEl.setAttribute('data-tv-nomic', '1');
            if (!hasCompass) docEl.setAttribute('data-tv-nocompass', '1');
        } catch (_) {}
    }

    function isElVisible(el) {
        if (!el || !el.style) return false;
        if (el.hidden || el.disabled) return false;
        if (el.style.display === 'none' || el.style.visibility === 'hidden') return false;
        if (typeof window.getComputedStyle === 'function') {
            var cs = window.getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        }
        return true;
    }

    function hasLayoutSize(el) {
        if (!el) return false;
        if (el.offsetWidth > 0 && el.offsetHeight > 0) return true;
        if (typeof el.getBoundingClientRect === 'function') {
            var r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
        }
        return false;
    }

    function upgradeFocusable(root) {
        var scope = (root && typeof root.querySelectorAll === 'function') ? root : document;
        if (!scope || typeof scope.querySelectorAll !== 'function') return;

        var clickables = scope.querySelectorAll('[data-on-click]');
        for (var i = 0; i < clickables.length; i++) {
            var el = clickables[i];
            var tag = (el.tagName || '').toUpperCase();
            if (!NATIVE_FOCUSABLE[tag]) {
                if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
                if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
            }
        }

        var scrollables = scope.querySelectorAll(SCROLLABLE_SELECTORS);
        for (var j = 0; j < scrollables.length; j++) {
            var sc = scrollables[j];
            if (!sc.hasAttribute('tabindex')) sc.setAttribute('tabindex', '0');
        }
    }

    function closeTvPrivacyModal() {
        var modal = document.getElementById('tvPrivacyModal');
        if (modal) modal.style.display = 'none';
        focusActiveScope();
    }

    function ensureTvPrivacyModal() {
        var existing = document.getElementById('tvPrivacyModal');
        if (existing) return existing;

        var modal = document.createElement('div');
        modal.id = 'tvPrivacyModal';
        modal.className = 'modal';
        modal.style.cssText = 'display:none; z-index:9800;';

        var content = document.createElement('div');
        content.className = 'modal-content';
        content.style.cssText = 'max-width:760px; width:92%; max-height:86vh; display:flex; flex-direction:column;';

        var header = document.createElement('div');
        header.className = 'sheet-header';
        header.style.cssText = 'flex-shrink:0;';

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'icon-btn';
        closeBtn.setAttribute('aria-label', 'Kapat');
        closeBtn.setAttribute('data-tv-close-privacy', '1');
        closeBtn.textContent = '\u2715';
        closeBtn.addEventListener('click', closeTvPrivacyModal);

        var title = document.createElement('h3');
        title.style.margin = '0';
        title.textContent = 'Gizlilik Politikası';

        header.appendChild(closeBtn);
        header.appendChild(title);

        var body = document.createElement('div');
        body.id = 'tvPrivacyBody';
        body.tabIndex = 0;
        body.style.cssText = 'overflow-y:auto; flex:1; min-height:120px; padding:6px 4px; font-size:0.9rem; line-height:1.6;';

        content.appendChild(header);
        content.appendChild(body);
        modal.appendChild(content);
        if (document.body) document.body.appendChild(modal);
        return modal;
    }

    window.openTvPrivacyModal = function () {
        var modal = ensureTvPrivacyModal();
        var body = document.getElementById('tvPrivacyBody');
        modal.style.display = 'flex';
        if (body) body.textContent = 'Yükleniyor...';
        var closeBtn = modal.querySelector('[data-tv-close-privacy="1"]');
        if (closeBtn && typeof closeBtn.focus === 'function') {
            try { closeBtn.focus({ preventScroll: true }); } catch (_) { closeBtn.focus(); }
        }
        if (typeof fetch !== 'function') {
            if (body) body.textContent = 'Gizlilik politikası bu ortamda yüklenemedi.';
            return;
        }
        fetch('privacy.html', { cache: 'no-store' })
            .then(function (res) {
                if (!res || !res.ok) throw new Error('HTTP');
                return res.text();
            })
            .then(function (html) {
                if (!body) return;
                body.textContent = '';
                if (typeof DOMParser === 'function') {
                    var parsed = new DOMParser().parseFromString(html, 'text/html');
                    var container = parsed.querySelector('.container') || parsed.body;
                    if (container) {
                        var safe = container.cloneNode(true);
                        var scripts = safe.querySelectorAll('script, style, iframe, object, embed');
                        for (var i = 0; i < scripts.length; i++) scripts[i].remove();
                        var all = safe.querySelectorAll('*');
                        for (var j = 0; j < all.length; j++) {
                            var attrs = all[j].attributes;
                            for (var k = attrs.length - 1; k >= 0; k--) {
                                if (/^on/i.test(attrs[k].name)) all[j].removeAttribute(attrs[k].name);
                            }
                        }
                        while (safe.firstChild) body.appendChild(safe.firstChild);
                        return;
                    }
                }
                body.textContent = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            })
            .catch(function () {
                if (body) body.textContent = 'Gizlilik politikası yüklenemedi.';
            });
    };

    // Donanım geri tuşu: önce TV'ye özgü katmanlar, sonra uygulamanın ortak akışı.
    window.__tvGeriTusu = function () {
        settleFocus();
        var privacy = document.getElementById('tvPrivacyModal');
        if (privacy && isElVisible(privacy)) { closeTvPrivacyModal(); return true; }
        if (!lounge || lounge.hidden) return false;
        var scope = getActiveScope();
        if (scope !== lounge && scope !== lounge.panel) return false;
        window.__handleTvRootBack();
        return true;
    };

    function getActiveScope() {
        var tvPrivacy = document.getElementById('tvPrivacyModal');
        if (tvPrivacy && isElVisible(tvPrivacy)) return tvPrivacy;

        var termsMod = document.getElementById('termsModal');
        if (termsMod && isElVisible(termsMod)) return termsMod;

        var purgeBanner = document.getElementById('purgeConfirmBanner');
        if (purgeBanner && isElVisible(purgeBanner)) return purgeBanner;

        var intro = document.getElementById('introOverlay');
        if (intro && isElVisible(intro)) return intro;

        var auth = document.getElementById('authOverlay');
        if (auth && isElVisible(auth)) return auth;

        for (var i = 0; i < DYNAMIC_OVERLAY_IDS.length; i++) {
            var ov = document.getElementById(DYNAMIC_OVERLAY_IDS[i]);
            if (ov && isElVisible(ov)) return ov;
        }

        var modals = document.querySelectorAll('.modal');
        var bestModal = null;
        var bestZ = -1;
        for (var m = 0; m < modals.length; m++) {
            var mod = modals[m];
            if (mod.style.display === 'flex' || mod.style.display === 'block') {
                var z = parseInt((mod.style && mod.style.zIndex) || '0', 10);
                if (typeof window.getComputedStyle === 'function' && isNaN(z)) {
                    z = parseInt(window.getComputedStyle(mod).zIndex || '0', 10) || 0;
                }
                if (isNaN(z)) z = 0;
                if (!bestModal || z >= bestZ) {
                    bestModal = mod;
                    bestZ = z;
                }
            }
        }
        if (bestModal) {
            if (bestModal.id === 'listModal') {
                var editor = document.getElementById('listEditorPanel');
                if (editor && isElVisible(editor)) return editor;
            }
            return bestModal;
        }

        for (var s = 0; s < SHEET_IDS.length; s++) {
            var sheet = document.getElementById(SHEET_IDS[s]);
            if (sheet && sheet.classList.contains('open')) return sheet;
        }

        var menu = document.getElementById('topActionMenu');
        if (menu && menu.classList.contains('open')) return menu;

        if (lounge && !lounge.hidden) return lounge.panel.hidden ? lounge : lounge.panel;
        var modernSayac = document.getElementById('modernSayacContainer');
        if ((document.body && document.body.classList.contains('is-sayac')) || (modernSayac && isElVisible(modernSayac))) {
            if (modernSayac) return modernSayac;
        }

        return document.body || document.documentElement;
    }

    function getFocusableItems(scope) {
        if (!scope || typeof scope.querySelectorAll !== 'function') return [];
        var selector = 'button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"]), [data-on-click]';
        var nodes = scope.querySelectorAll(selector);
        var out = [];
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            if (el.disabled || el.hidden) continue;
            if (el.getAttribute && el.getAttribute('tabindex') === '-1') continue;
            if (el.tagName === 'INPUT' && el.type === 'hidden') continue;
            if (!isElVisible(el)) continue;
            if (typeof el.closest === 'function' && el.closest('#audioVoiceExtra, #sadeAudioVoiceExtra')) continue;
            if (typeof window.getComputedStyle === 'function' && !hasLayoutSize(el)) {
                var cs = window.getComputedStyle(el);
                if (cs.position !== 'fixed') continue;
            }
            out.push(el);
        }
        return out;
    }

    function isPrimaryCandidate(el) {
        return !!(el && isElVisible(el) && !el.disabled);
    }

    function findPrimaryElement(scope, items) {
        var preferredIds = [];
        if (scope && scope === lounge) {
            preferredIds = [lounge.primary().id];
        } else if (scope && scope.id === 'tvPrivacyModal') {
            preferredIds = ['tvPrivacyBody'];
        } else if (scope && scope.id === 'termsModal') {
            preferredIds = ['termsModalBody'];
        } else if (scope && scope.id === 'introOverlay') {
            preferredIds = ['introNextBtn'];
        } else if (scope && scope.id === 'authOverlay') {
            preferredIds = ['btnStartPrayer'];
        } else if (scope && scope.id === 'resumeModeModal') {
            preferredIds = ['resumeContinueBtn'];
        } else if (scope && scope.id === 'topActionMenu') {
            var first = scope.querySelector('.menu-shortcuts button');
            if (first && isPrimaryCandidate(first)) return first;
        } else if (scope && scope.id === 'modernSayacContainer') {
            preferredIds = ['modernTapBtn'];
        } else if (scope === document.body) {
            preferredIds = ['tapBtn'];
        }

        for (var i = 0; i < preferredIds.length; i++) {
            var pref = document.getElementById(preferredIds[i]);
            if (pref && scope.contains(pref) && isPrimaryCandidate(pref)) return pref;
        }
        if (scope && scope.id === 'authOverlay') {
            var guest = scope.querySelector('.btn-guest');
            if (guest && isPrimaryCandidate(guest)) return guest;
        }
        return items && items.length ? items[0] : null;
    }

    function applyFocus(el) {
        if (!el || typeof el.focus !== 'function') return false;
        try {
            el.focus({ preventScroll: true });
        } catch (_) {
            try { el.focus(); } catch (__) {}
        }
        if (typeof el.scrollIntoView === 'function') {
            try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) {}
        }
        return true;
    }

    function focusActiveScope() {
        var scope = getActiveScope();
        var items = getFocusableItems(scope);
        var target = findPrimaryElement(scope, items);
        return target ? applyFocus(target) : false;
    }

    function isScrollableContainer(el) {
        if (!el || typeof el.matches !== 'function') return false;
        try {
            return el.matches(SCROLLABLE_SELECTORS);
        } catch (_) {
            return false;
        }
    }

    function moveFocus(dir) {
        var scope = getActiveScope();
        var items = getFocusableItems(scope);
        if (!items.length) return false;

        var active = document.activeElement;
        if (active && isScrollableContainer(active) && scope.contains(active) && (dir === 'up' || dir === 'down')) {
            var maxScroll = Math.max(0, (active.scrollHeight || 0) - (active.clientHeight || 0));
            if (dir === 'down' && (active.scrollTop || 0) < maxScroll - 2) {
                active.scrollTop = Math.min(maxScroll, (active.scrollTop || 0) + 110);
                return true;
            }
            if (dir === 'up' && (active.scrollTop || 0) > 2) {
                active.scrollTop = Math.max(0, (active.scrollTop || 0) - 110);
                return true;
            }
        }
        if (scope === lounge && lounge.edge(dir, active)) return true;

        if (!active || active === document.body || active === document.documentElement || items.indexOf(active) === -1) {
            return focusActiveScope();
        }

        var rect = active.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;
        var best = null;
        var bestScore = Infinity;

        for (var i = 0; i < items.length; i++) {
            var cand = items[i];
            if (cand === active) continue;
            var cr = cand.getBoundingClientRect();
            var ccx = cr.left + cr.width / 2;
            var ccy = cr.top + cr.height / 2;
            var dx = ccx - cx;
            var dy = ccy - cy;
            var main = 0;
            var cross = 0;

            if (dir === 'right') {
                if (dx <= 1) continue;
                main = dx;
                cross = Math.abs(dy);
            } else if (dir === 'left') {
                if (dx >= -1) continue;
                main = -dx;
                cross = Math.abs(dy);
            } else if (dir === 'down') {
                if (dy <= 1) continue;
                main = dy;
                cross = Math.abs(dx);
            } else if (dir === 'up') {
                if (dy >= -1) continue;
                main = -dy;
                cross = Math.abs(dx);
            } else {
                continue;
            }

            var score = main + cross * 2.6;
            if (score < bestScore) {
                bestScore = score;
                best = cand;
            }
        }

        if (best) return applyFocus(best);
        return false;
    }

    function isTextEditable(el) {
        if (!el) return false;
        var tag = (el.tagName || '').toUpperCase();
        if (tag === 'TEXTAREA') return true;
        if (tag === 'INPUT') {
            var t = (el.type || 'text').toLowerCase();
            return Boolean(TEXT_INPUT_TYPES[t]);
        }
        return false;
    }

    function triggerCenterOnElement(el) {
        if (!el) return false;
        var tag = (el.tagName || '').toUpperCase();
        if (tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && TEXT_INPUT_TYPES[(el.type || 'text').toLowerCase()])) {
            try { el.focus(); } catch (_) {}
            return true;
        }
        if (typeof el.click === 'function') {
            el.click();
            return true;
        }
        return false;
    }

    function onDpadCenter() {
        settleFocus();
        var scope = getActiveScope();
        var items = getFocusableItems(scope);
        var active = document.activeElement;
        if (!active || active === document.body || active === document.documentElement || !scope.contains(active)) {
            var primary = findPrimaryElement(scope, items);
            if (primary) {
                applyFocus(primary);
                if (primary.id === 'modernTapBtn' || primary.id === 'tapBtn') {
                    primary.click();
                }
                return true;
            }
            return false;
        }
        return triggerCenterOnElement(active);
    }

    var lastRootBackAt = 0;
    window.__handleTvRootBack = function () {
        if (lounge && lounge.returnHome()) return;
        var now = Date.now();
        if (now - lastRootBackAt < 2500) {
            try {
                if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App && typeof window.Capacitor.Plugins.App.exitApp === 'function') {
                    window.Capacitor.Plugins.App.exitApp();
                }
            } catch (_) {}
            return;
        }
        lastRootBackAt = now;
        if (typeof window.showToast === 'function') {
            window.showToast('Çıkmak için Geri tuşuna tekrar basın', 2200);
        }
    };

    function handleTvBack() {
        if (window.__tvGeriTusu()) return;
        var tvPrivacy = document.getElementById('tvPrivacyModal');
        if (tvPrivacy && isElVisible(tvPrivacy)) {
            closeTvPrivacyModal();
            return;
        }
        var termsMod = document.getElementById('termsModal');
        if (termsMod && isElVisible(termsMod) && typeof window.closeTermsModal === 'function') {
            window.closeTermsModal();
            return;
        }
        var modeSegOv = document.getElementById('modeSegSettingsOverlay');
        if (modeSegOv) {
            modeSegOv.remove();
            focusActiveScope();
            return;
        }
        if (typeof window.handleAndroidBack === 'function') {
            window.handleAndroidBack();
            return;
        }
        window.__handleTvRootBack();
    }

    // Tuşla yeni bir pencere açıldıysa ya da kapandıysa odağı oraya taşı.
    var settleTimer = null;
    function settleFocus() {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(function () {
            var scope = getActiveScope(), active = document.activeElement;
            if (!active || active === document.body || active.id === 'menuClose' || !scope.contains(active) || !isElVisible(active)) focusActiveScope();
        }, 120);
    }

    function onKeyDown(e) {
        var key = e && e.key;
        if (!key) return;
        if (key === 'Enter' || key === ' ' || key === 'Escape' || key === 'GoBack') settleFocus();
        var active = document.activeElement;

        if (lounge && getActiveScope() === lounge && (key === 'PageDown' || key === 'PageUp')) {
            e.preventDefault();
            lounge.pageBy(key === 'PageDown' ? 1 : -1);
            return;
        }
        if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight') {
            var dir = key.slice(5).toLowerCase();
            if (isTextEditable(active) && (dir === 'left' || dir === 'right')) {
                var valLen = (active.value || '').length;
                var start = typeof active.selectionStart === 'number' ? active.selectionStart : -1;
                var end = typeof active.selectionEnd === 'number' ? active.selectionEnd : -1;
                if (start !== -1 && end !== -1) {
                    if (dir === 'left' && !(start === 0 && end === 0)) return;
                    if (dir === 'right' && !(start === valLen && end === valLen)) return;
                } else {
                    return;
                }
            }
            e.preventDefault();
            moveFocus(dir);
            return;
        }

        if (key === 'Enter' || key === ' ') {
            if (isTextEditable(active)) return;
            if (!active || active === document.body || active === document.documentElement) {
                e.preventDefault();
                onDpadCenter();
                return;
            }
            var tag = (active.tagName || '').toUpperCase();
            if (!NATIVE_FOCUSABLE[tag]) {
                e.preventDefault();
                if (typeof active.click === 'function') active.click();
            }
            return;
        }

        if (key === 'Escape' || key === 'GoBack' || key === 'BrowserBack' || (key === 'Backspace' && !isTextEditable(active))) {
            e.preventDefault();
            handleTvBack();
            return;
        }

        if (lounge && !lounge.hidden && (key === 'MediaTrackNext' || key === 'MediaTrackPrevious' || key === 'MediaFastForward' || key === 'MediaRewind')) {
            e.preventDefault();
            lounge.skip(key === 'MediaTrackNext' || key === 'MediaFastForward' ? 1 : -1);
            return;
        }
        if ((key === 'MediaPlayPause' || key === 'MediaPlay' || key === 'MediaPause') && lounge && getActiveScope() === lounge) {
            e.preventDefault();
            lounge.mediaToggle();
            return;
        }
        if (key === 'MediaPlayPause') {
            if (!document.body.classList.contains('is-sayac') && typeof window.toggleDuaAudio === 'function') {
                e.preventDefault();
                window.toggleDuaAudio();
            }
        }
    }

    // TV açılış ekranı: sûre dinleme ve öğrenme. Metin buluttan gelir, yalnızca bellekte
    // tutulur; cihaza sadece sûre/ayet numarası ve sayısal tercihler yazılır.
    var lounge = null;
    // TV kutularının işlemcisi zayıf: geçişler, bulanıklık ve konfeti varsayılan olarak kapalıdır.
    var confettiFn = window.confetti;
    function setEffects(on) {
        if (on) document.documentElement.setAttribute('data-tv-fx', '1');
        else document.documentElement.removeAttribute('data-tv-fx');
        if (typeof confettiFn === 'function') window.confetti = on ? confettiFn : function () {};
    }
    setEffects(false);
    // Kumandayla yanlışlıkla silmeyi önler: dua ve liste silme TV'de varsayılan olarak kapalıdır.
    function setDeleting(on) {
        window.__TV_SILME_KAPALI__ = !on;
        if (on) document.documentElement.setAttribute('data-tv-del', '1');
        else document.documentElement.removeAttribute('data-tv-del');
    }
    setDeleting(false);
    var LOUNGE_KEY = 'zikir_tv_v1';
    var REPEATS = [1, 3, 5, 10, 0];      // 0: sûre baştan sona sürekli
    var RATES = [0.8, 1, 1.25];
    function initListeningScreen() {
        if (typeof ayetCal !== 'function' || typeof AUDIO_SURE_AYET === 'undefined') return;
        var perPage = 8;
        var total = AUDIO_SURE_AYET.length;
        // Öğrenmeye kolay başlangıç: ilk sûre, ardından sondan başa kısa sûreler.
        var shortList = [1];
        for (var n = total; n >= 93; n--) shortList.push(n);
        var fullList = [];
        for (n = 1; n <= total; n++) fullList.push(n);

        // s: sûre, a: ayet, r: tekrar, v: görünüm, w: sıra sizde, t: sekme, e: efektler, d: dua silme
        var pref = {s: 1, a: 1, r: 1, v: 0, w: 0, t: 0, e: 0, d: 0};
        try {
            var stored = JSON.parse(localStorage.getItem(LOUNGE_KEY) || '{}');
            Object.keys(pref).forEach(function (k) {
                if (Number.isInteger(stored[k]) && stored[k] >= 0) pref[k] = stored[k];
            });
        } catch (_) {}
        if (!(pref.s >= 1 && pref.s <= total)) pref.s = 1;
        if (!(pref.a >= 1 && pref.a <= AUDIO_SURE_AYET[pref.s - 1])) pref.a = 1;
        if (REPEATS.indexOf(pref.r) === -1) pref.r = 1;
        if (pref.v > 4) pref.v = 0;
        setEffects(pref.e === 1);
        setDeleting(pref.d === 1);

        var page = 0, played = 0, waitTimer = null, retryTimer = null, tries = 0;
        var failed = false, reminded = false, verses = null;

        var el = document.createElement('section');
        el.id = 'tvListen';
        el.innerHTML =
            '<header><strong>Zikirmatik</strong><nav><button id="tvSettings"></button><button id="tvCounter"></button></nav></header>' +
            '<div class="tv-main" id="tvHome"><article><div class="tv-wave" aria-hidden="true"></div>' +
            '<div id="tvResumeLabel"></div><h1></h1><div id="tvDetails"></div><button id="tvPlay"></button></article>' +
            '<div class="tv-library"><div class="tv-pager"><button id="tvShort"></button><button id="tvAll"></button>' +
            '<button id="tvPrev">‹</button><strong dir="ltr"></strong><button id="tvNext">›</button></div>' +
            '<div id="tvChoices"></div></div></div>' +
            '<div id="tvStudy" hidden><div class="tv-line"><strong id="tvTitle"></strong><span id="tvStatus" role="status"></span></div>' +
            '<div id="tvAyah"><p id="tvIntro" dir="rtl" lang="ar"></p><p id="tvArabic" dir="rtl" lang="ar"></p>' +
            '<p id="tvReading"></p><p id="tvMeaning"></p></div>' +
            '<progress id="tvProgress" value="0" max="1"></progress>' +
            '<div class="tv-controls"><button id="tvBefore">⏮</button><button id="tvToggle"></button><button id="tvAfter">⏭</button>' +
            '<button data-pick="r"></button><button data-pick="v"></button><button data-pick="speed"></button><button data-pick="w"></button><button data-pick="kari"></button></div></div>' +
            '<div id="tvPanel" hidden><div class="tv-sheet"><h2></h2><div class="tv-options"></div></div></div>';
        document.body.appendChild(el);
        lounge = el;
        document.documentElement.setAttribute('data-tv-home', '1');
        var find = function (s) { return el.querySelector(s); };
        var home = find('#tvHome'), study = find('#tvStudy'), panel = find('#tvPanel');
        var grid = find('#tvChoices'), play = find('#tvPlay'), toggleBtn = find('#tvToggle');
        var ayahBox = find('#tvAyah'), progress = find('#tvProgress'), status = find('#tvStatus');
        var media = ensureDuaAudio();

        function words(key, fallback) {
            var list = String(window.t ? window.t(key) : '').split('|');
            var base = fallback.split('|');
            return list.length === base.length ? list : base;
        }
        // 0 Kur'an, 1 sûreleri aç, 2 sayaç, 3 duraklat, 4 tekrar dene, 5 önceki, 6 sonraki, 7 bağlantı
        function listenWords() { return words('tv_listen', 'Kur’an-ı Kerim|Sureleri aç|Sayaç|Duraklat|Tekrar dene|Önceki sayfa|Sonraki sayfa|Bağlantıyı kontrol edin'); }
        function learnWords() {
            return words('tv_learn', 'Kısa sureler|Tüm sureler|Kaldığınız yer|Devam et|Önceki ayet|Sonraki ayet|Ayet tekrarı|Okuma hızı|Görünüm|Kâri|Hepsi|Yalnız Arapça|Arapça ve okunuş|Arapça ve meal|Ezber: metin gizli|Sureyi sürekli çal|Sıra sizde|Açık|Kapalı|Ayarlar|Her ayetten sonra tekrar etmeniz için beklenir');
        }
        function put(node, value) { if (node && node.textContent !== value) node.textContent = value; }
        function remember() {
            try { localStorage.setItem(LOUNGE_KEY, JSON.stringify(pref)); } catch (_) {}
        }
        function ayahCount() { return AUDIO_SURE_AYET[pref.s - 1]; }
        function ours() { return String(duaAudioKey).indexOf('tv|') === 0; }
        function playing() { return ours() && (!media.paused || waitTimer !== null); }
        function loading() { return ours() && !duaAudioBitti && media.paused && waitTimer === null && !duaAudioBlobUrl; }
        function active() { return playing() || loading(); }
        function keepScreen(on) {
            try { if (window.AndroidDevice && window.AndroidDevice.keepScreenOn) window.AndroidDevice.keepScreenOn(on); } catch (_) {}
        }

        // ── Metin (yalnızca bellek) ─────────────────────────────────────────
        function chapter(no) {
            var id = 'k' + String(no).padStart(5, '0');
            var same = function (p) { return p && p.id === id && (p.arabic || p.text); };
            var data = window._kuranVeri && Array.isArray(window._kuranVeri.items) ? window._kuranVeri.items : [];
            return data.find(same) || (Array.isArray(prayerPool) ? prayerPool.find(same) : null) || null;
        }
        // Ad doğrudan yüklü sûreden alınır: ana dua listesi sonradan yenilenince havuz bir an boş kalabilir.
        function name(no) {
            var item = chapter(no), raw = item ? String(getDuaNameValue(item) || item.name || '') : '';
            return raw.replace(/^\d+\.\s*/, '').replace(/\s+s[ûu]resi$/i, '').trim() || window.t('tertip_sure_no', {n: no});
        }
        function numbered(text) {
            var out = {intro: ''}, last = 0;
            String(text || '').split('\n').forEach(function (line) {
                line = line.trim();
                if (!line) return;
                var hit = /^(\d+)\s*[.)-]\s*(.*)$/.exec(line);
                if (hit && Number(hit[1]) === last + 1) out[++last] = hit[2];
                else if (last) out[last] += ' ' + line;
                else out.intro = line;
            });
            return out;
        }
        function arabicVerses(item, count, hasIntro) {
            var all = getDuaArabicValue(item).trim().split(/\s+/);
            var raw = String(window.TV_AYET_KELIME || '').split('.')[pref.s - 1] || '';
            var out = {intro: ''}, at = 0;
            for (var i = 1; i <= count; i++) {
                var size = parseInt(raw.substr((i - 1) * 2, 2), 36);
                if (!(size > 0)) return {intro: '', 1: all.join(' '), whole: true};
                var part = all.slice(at, at + size);
                at += size;
                // Besmele ilk ayetin başında gelir; sesi ayrı okunmadığı için ayrı satırda durur.
                if (i === 1 && hasIntro && part.length > 4) out.intro = part.splice(0, 4).join(' ');
                out[i] = part.join(' ');
            }
            // Bulut metni değiştiyse yanlış bölmek yerine sûre bütün gösterilir.
            return at === all.length ? out : {intro: '', 1: all.join(' '), whole: true};
        }
        function prepare() {
            if (verses && verses.s === pref.s) return verses;
            var item = chapter(pref.s);
            if (!item) return null;
            var reading = numbered(getDuaTextValue(item));
            verses = {
                s: pref.s,
                reading: reading,
                meaning: numbered(getDuaMeaningValue(item)),
                arabic: arabicVerses(item, ayahCount(), Boolean(reading.intro) && pref.s !== 1)
            };
            return verses;
        }
        function ensureText() {
            clearTimeout(retryTimer);
            if (el.hidden || document.hidden || window._kuranYuklendi) return;
            if (!window._kuranYukleniyor) { tries++; requestKuranSection(false); }
            retryTimer = setTimeout(ensureText, 3000);
            renderText();
        }
        window.tvKuranHazir = function () {
            clearTimeout(retryTimer);
            tries = 0; verses = null;
            fill(); render(); renderText();
        };
        function fit() {
            var scale = 1;
            ayahBox.style.setProperty('--fit', scale);
            while (scale > 0.56 && ayahBox.scrollHeight > ayahBox.clientHeight + 1) {
                scale -= 0.06;
                ayahBox.style.setProperty('--fit', scale.toFixed(2));
            }
            ayahBox.scrollTop = 0;
            var overflow = ayahBox.scrollHeight > ayahBox.clientHeight + 2;
            ayahBox.setAttribute('tabindex', overflow ? '0' : '-1');
        }
        function renderText() {
            if (study.hidden) return;
            var data = prepare(), t = learnWords();
            var arabic = '', reading = '', meaning = '', intro = '';
            if (data && pref.v === 4) reading = '• • •';
            else if (data) {
                arabic = data.arabic.whole ? data.arabic[1] : data.arabic[pref.a] || '';
                if (pref.a === 1) intro = data.arabic.intro;
                if (pref.v === 0 || pref.v === 2) reading = data.reading[pref.a] || '';
                if (pref.v === 0 || pref.v === 3) meaning = data.meaning[pref.a] || '';
            } else reading = tries > 3 ? listenWords()[7] : window.t('loading');
            put(find('#tvIntro'), intro);
            put(find('#tvArabic'), arabic);
            put(find('#tvReading'), reading);
            put(find('#tvMeaning'), meaning);
            ayahBox.setAttribute('aria-label', t[8]);
            fit();
        }

        // ── Çizim ───────────────────────────────────────────────────────────
        function list() { return pref.t === 1 ? fullList : shortList; }
        function lastPage() { return Math.ceil(list().length / perPage) - 1; }
        function fill() {
            var t = learnWords(), l = listenWords(), items = list();
            page = Math.max(0, Math.min(page, lastPage()));
            put(find('#tvSettings'), t[19]);
            put(find('#tvCounter'), l[2] + '  ›');
            put(find('#tvShort'), t[0]);
            put(find('#tvAll'), t[1]);
            find('#tvShort').setAttribute('aria-pressed', String(pref.t !== 1));
            find('#tvAll').setAttribute('aria-pressed', String(pref.t === 1));
            find('#tvPrev').setAttribute('aria-label', l[5]);
            find('#tvNext').setAttribute('aria-label', l[6]);
            put(find('.tv-pager strong'), (page + 1) + ' / ' + (lastPage() + 1));
            var focused = grid.contains(document.activeElement) ? document.activeElement.dataset.surah : '';
            grid.replaceChildren();
            items.slice(page * perPage, (page + 1) * perPage).forEach(function (no) {
                var btn = document.createElement('button');
                btn.dataset.surah = no;
                var title = name(no);
                var label = document.createElement('b');
                label.textContent = (/^\d/.test(title) ? '' : no + '. ') + title;
                var info = document.createElement('small');
                info.textContent = AUDIO_SURE_AYET[no - 1] + ' ' + window.t('tertip_ayat_unit').toLocaleLowerCase();
                btn.append(label, info);
                btn.setAttribute('aria-pressed', String(no === pref.s));
                grid.appendChild(btn);
                if (String(no) === focused) applyFocus(btn);
            });
        }
        function render() {
            if (el.hidden) return;
            var t = learnWords(), l = listenWords();
            var where = window.t('tertip_ayat_unit') + ' ' + pref.a + ' / ' + ayahCount();
            put(find('#tvResumeLabel'), t[2]);
            put(find('h1'), name(pref.s));
            put(find('#tvDetails'), where);
            put(play, '▶  ' + t[3]);
            if (study.hidden) return;
            var title = name(pref.s);
            put(find('#tvTitle'), (/^\d/.test(title) ? '' : pref.s + '. ') + title + '  ·  ' + where);
            var kari = kariAdi((ours() && duaAudioFiiliKari) || getAudioKari());
            var round = pref.r > 1 && active() ? '  ·  ' + Math.min(pref.r, played + 1) + '/' + pref.r : '';
            put(status, failed ? l[7] : waitTimer !== null && pref.w ? '🎙  ' + t[16] : loading() ? window.t('loading') : kari + round);
            put(toggleBtn, failed ? '↻  ' + l[4] : active() ? 'Ⅱ  ' + l[3] : '▶  ' + window.t('btn_listen'));
            find('#tvBefore').setAttribute('aria-label', t[4]);
            find('#tvAfter').setAttribute('aria-label', t[5]);
            [].forEach.call(study.querySelectorAll('[data-pick]'), function (btn) {
                var now = options(btn.dataset.pick);
                if (btn.dataset.now === now.title + now.short) return;
                btn.dataset.now = now.title + now.short;
                btn.replaceChildren();
                var small = document.createElement('small');
                small.textContent = now.title;
                btn.append(small, now.short);
            });
            tick();
            el.classList.toggle('tv-playing', playing());
        }
        // Çalarken saniyede dört kez çağrılır; yalnızca ilerleme çizgisini günceller.
        function tick() {
            if (study.hidden) return;
            var part = ours() && !loading() && media.duration > 0 ? media.currentTime / media.duration : 0;
            progress.max = ayahCount();
            progress.value = Math.max(0, pref.a - 1 + part);
            if (ayahBox.scrollHeight > ayahBox.clientHeight + 2 && playing() && waitTimer === null && document.activeElement !== ayahBox) {
                ayahBox.scrollTop = (ayahBox.scrollHeight - ayahBox.clientHeight) * Math.max(0, Math.min(1, part * 1.25 - 0.12));
            }
        }

        // ── Seçenekler ──────────────────────────────────────────────────────
        function options(kind) {
            var t = learnWords(), choices, current;
            if (kind === 'r') {
                choices = REPEATS.map(function (r) { return [r, r ? r + '×' : '∞  ' + t[15], r ? r + '×' : '∞']; });
                current = pref.r;
                return pack(t[6], choices, current);
            }
            if (kind === 'v') {
                choices = [10, 11, 12, 13, 14].map(function (w, i) { return [i, t[w], t[w]]; });
                return pack(t[8], choices, pref.v);
            }
            if (kind === 'w') return pack(t[16], [[0, t[18], t[18]], [1, t[17] + '  ·  ' + t[20], t[17]]], pref.w ? 1 : 0);
            if (kind === 'd') return pack(window.t('tv_delete'), [[0, t[18], t[18]], [1, t[17], t[17]]], pref.d ? 1 : 0);
            if (kind === 'e') return pack(window.t('tv_effects'), [[0, t[18], t[18]], [1, t[17], t[17]]], pref.e ? 1 : 0);
            if (kind === 'speed') return pack(t[7], RATES.map(function (r) { return [r, r + '×', r + '×']; }), getAudioPlaybackRate());
            return pack(t[9], AUDIO_KARILER.map(function (k) { return [k.id, k.ad, k.ad]; }), getAudioKari());
        }
        function pack(title, choices, current) {
            var hit = choices.find(function (c) { return c[0] === current; }) || choices[0];
            return {title: title, choices: choices, current: current, short: hit[2]};
        }
        function applyOption(kind, value) {
            if (kind === 'kari') {
                if (value === getAudioKari()) return;
                var resume = active();
                halt();
                state.audioKari = value;
                if (typeof save === 'function') save();
                if (resume) start();
            } else if (kind === 'speed') setAudioPlaybackRate(value);
            else {
                pref[kind] = value;
                if (kind === 'r') played = 0;
                if (kind === 'e') setEffects(value === 1);
                if (kind === 'd') setDeleting(value === 1);
                remember();
            }
            render(); renderText();
        }
        var panelReturn = null;
        function openPanel(title, rows, focusIndex) {
            if (panel.hidden) panelReturn = document.activeElement;
            put(panel.querySelector('h2'), title);
            var box = panel.querySelector('.tv-options');
            box.replaceChildren();
            rows.forEach(function (row) {
                var btn = document.createElement('button');
                btn.textContent = row.text;
                if (row.on !== undefined) btn.setAttribute('aria-pressed', String(row.on));
                btn.onclick = row.run;
                box.appendChild(btn);
            });
            panel.hidden = false;
            applyFocus(box.children[focusIndex || 0]);
        }
        function closePanel() {
            if (panel.hidden) return false;
            panel.hidden = true;
            var target = panelReturn && el.contains(panelReturn) ? panelReturn : null;
            panelReturn = null;
            if (target) applyFocus(target); else focusActiveScope();
            return true;
        }
        function pick(kind, after) {
            var o = options(kind);
            var index = o.choices.findIndex(function (c) { return c[0] === o.current; });
            openPanel(o.title, o.choices.map(function (c) {
                return {text: c[1], on: c[0] === o.current, run: function () {
                    applyOption(kind, c[0]);
                    if (after) after(); else closePanel();
                }};
            }), Math.max(0, index));
        }
        function accountRow() {
            if (typeof driveIsConnected === 'function' && driveIsConnected()) {
                return {text: '✓  ' + (state.driveAccountEmail || 'Google Drive'), run: closePanel};
            }
            return {text: window.t('auth_google_btn'), run: function () { closePanel(); driveStartConnect(); }};
        }
        function openSettings(from) {
            var kinds = ['kari', 'r', 'speed', 'v', 'w', 'e', 'd'];
            openPanel(learnWords()[19], kinds.map(function (kind, i) {
                var o = options(kind);
                return {text: o.title + ':  ' + o.short, run: function () { pick(kind, function () { openSettings(i); }); }};
            }).concat(accountRow()), Number(from) || 0);
        }

        // ── Çalma ───────────────────────────────────────────────────────────
        function halt() {
            clearTimeout(waitTimer); waitTimer = null;
            played = 0;
            if (ours()) stopDuaAudio();
            keepScreen(false);
        }
        function fail() {
            if (!ours()) return;
            halt();
            failed = true;
            render();
        }
        function start() {
            clearTimeout(waitTimer); waitTimer = null;
            failed = false; played = 0;
            if (!ours()) stopDuaAudio();
            duaAudioKey = 'tv|' + pref.s;
            duaAudioBasAyet = 1;
            duaAudioSonAyet = ayahCount();
            duaAudioAutoCounting = false;
            keepScreen(true);
            ayetCal(pref.s, pref.a).catch(fail);
            render();
        }
        function toggle() {
            if (waitTimer !== null || loading()) halt();
            else if (playing()) { media.pause(); keepScreen(false); }
            else if (ours() && !duaAudioBitti && duaAudioBlobUrl && !failed) { keepScreen(true); media.play().catch(fail); }
            else {
                if (duaAudioBitti && pref.a === ayahCount()) { pref.a = 1; remember(); renderText(); }
                start();
            }
            render();
        }
        function go(ayah) {
            if (ayah < 1 || ayah > ayahCount()) return;
            var resume = active();
            halt();
            failed = false;
            pref.a = ayah;
            remember(); renderText();
            if (resume) start(); else render();
        }
        function wait(ms, next) {
            clearTimeout(waitTimer);
            var token = duaAudioJeton;
            waitTimer = setTimeout(function () {
                waitTimer = null;
                if (token === duaAudioJeton && ours()) next();
            }, ms);
            render();
        }
        window.tvAyetBitti = function () {
            if (!ours()) return false;
            var turn = pref.w && media.duration > 0 ? media.duration / getAudioPlaybackRate() * 1150 + 800 : 0;
            played++;
            if (played < pref.r) {
                wait(turn || 500, function () {
                    try { media.currentTime = 0; } catch (_) {}
                    media.play().catch(fail);
                });
                return true;
            }
            played = 0;
            var next = pref.a < ayahCount() ? pref.a + 1 : pref.r === 0 ? 1 : 0;
            if (!next) { keepScreen(false); setTimeout(render, 0); return false; }
            var advance = function () {
                pref.a = next;
                remember(); renderText();
                ayetCal(pref.s, next).catch(fail);
                render();
            };
            if (turn) wait(turn, advance); else advance();
            return true;
        };
        function openStudy(no, ayah) {
            if (no !== pref.s) { halt(); verses = null; }
            pref.s = no;
            pref.a = ayah;
            remember();
            home.hidden = true; study.hidden = false;
            el.classList.add('tv-reading');
            if (!reminded) { reminded = true; showWuduReminder(); }
            ensureText(); renderText(); start();
            applyFocus(toggleBtn);
        }
        function closeStudy() {
            halt();
            failed = false;
            study.hidden = true; home.hidden = false;
            el.classList.remove('tv-reading', 'tv-playing');
            fill(); render();
            applyFocus(grid.querySelector('[aria-pressed=true]') || play);
        }
        function turn(delta) {
            page = (page + delta + lastPage() + 1) % (lastPage() + 1);
            fill();
        }
        function tab(value) {
            pref.t = value; page = 0;
            remember(); fill();
        }

        find('#tvPrev').onclick = function () { turn(-1); };
        find('#tvNext').onclick = function () { turn(1); };
        find('#tvShort').onclick = function () { tab(0); };
        find('#tvAll').onclick = function () { tab(1); };
        find('#tvSettings').onclick = function () { openSettings(0); };
        find('#tvBefore').onclick = function () { go(pref.a - 1); };
        find('#tvAfter').onclick = function () { go(pref.a + 1); };
        toggleBtn.onclick = toggle;
        play.onclick = function () { openStudy(pref.s, pref.a); };
        grid.onclick = function (e) {
            var btn = e.target.closest ? e.target.closest('[data-surah]') : null;
            var no = Number(btn && btn.dataset.surah);
            if (no >= 1 && no <= total) openStudy(no, no === pref.s ? pref.a : 1);
        };
        study.addEventListener('click', function (e) {
            var btn = e.target.closest ? e.target.closest('[data-pick]') : null;
            if (btn) pick(btn.dataset.pick);
        });
        find('#tvCounter').onclick = function () {
            halt();
            el.hidden = true;
            document.documentElement.removeAttribute('data-tv-home');
            // Öğrenme ekranındayken çizilmeyen listeler şimdi hazırlanır.
            if (typeof renderListManager === 'function') renderListManager();
            if (typeof renderDepotByCategory === 'function') renderDepotByCategory();
            focusActiveScope();
        };

        // Bellek temizliği: metin ekrandan ve RAM'den gider, sûre/ayet numarası kalır.
        // Uygulama yeniden görününce aynı ayet buluttan geri gelir.
        window.clearTvListening = function () {
            halt();
            clearTimeout(retryTimer);
            verses = null; tries = 0;
            ['#tvIntro', '#tvArabic', '#tvReading', '#tvMeaning', '#tvTitle', 'h1'].forEach(function (s) { find(s).textContent = ''; });
            grid.replaceChildren();
        };
        function wake() {
            if (el.hidden || document.hidden) return;
            fill(); render(); renderText(); ensureText();
            if (!el.contains(document.activeElement)) focusActiveScope();
        }
        document.addEventListener('visibilitychange', wake);

        el.panel = panel;
        el.primary = function () { return study.hidden ? play : toggleBtn; };
        el.returnHome = function () {
            if (el.hidden) {
                if (isVoiceListeningActive()) stopVoiceListening();
                stopDuaAudio();
                el.hidden = false;
                document.documentElement.setAttribute('data-tv-home', '1');
                wake();
                applyFocus(play);
                return true;
            }
            if (closePanel()) return true;
            if (!study.hidden) { closeStudy(); return true; }
            return false;
        };
        el.mediaToggle = function () { if (study.hidden) openStudy(pref.s, pref.a); else toggle(); };
        el.skip = function (delta) { if (!study.hidden) go(pref.a + delta); };
        el.refresh = function () { verses = null; fill(); render(); renderText(); };
        el.pageBy = function (delta) {
            if (!study.hidden) { go(pref.a + delta); return; }
            turn(delta);
            applyFocus(grid.firstElementChild);
        };
        // Izgaranın kenarında ok tuşu sayfa çevirir; sayfa düğmesine gitmek gerekmez.
        el.edge = function (dir, from) {
            if (!grid.contains(from)) return false;
            var index = [].indexOf.call(grid.children, from);
            var column = index % 2, row = index - column;
            var rtl = getComputedStyle(grid).direction === 'rtl';
            // Keep directional focus inside a row before considering the tabs above it.
            if (index < 0) return false;
            var forward = dir === (rtl ? 'left' : 'right');
            var back = dir === (rtl ? 'right' : 'left');
            var down = dir === 'down';
            if (forward && !column && from.nextElementSibling) return applyFocus(from.nextElementSibling);
            if (back && column) return applyFocus(from.previousElementSibling);
            if (down && grid.children[index + 2]) return applyFocus(grid.children[index + 2]);
            if (dir === 'up' && index >= 2) return applyFocus(grid.children[index - 2]);
            if (dir === 'up') return applyFocus(find(column ? '#tvNext' : '#tvShort'));
            if (back && !page) return applyFocus(play);
            if ((forward || down) && page === lastPage()) return true;
            if ((forward || down) && page < lastPage()) {
                turn(1);
                applyFocus(grid.children[down ? column : Math.min(row, grid.children.length - 1)] || grid.lastElementChild);
                return true;
            }
            if (back && page > 0) {
                turn(-1);
                applyFocus(grid.children[row + 1] || grid.lastElementChild);
                return true;
            }
            return false;
        };
        media.addEventListener('timeupdate', function () { if (!el.hidden) tick(); });
        ['play', 'playing', 'pause', 'ended', 'emptied'].forEach(function (event) {
            media.addEventListener(event, function () { if (!el.hidden) render(); });
        });
        media.addEventListener('error', function () { if (media.getAttribute('src')) fail(); });
        window.tvPlaybackFailed = fail;

        find('.tv-wave').innerHTML = [14, 30, 54, 32, 70, 47, 86, 66, 38, 58, 30, 16].map(function (h) {
            return '<i style="height:' + h + '%"></i>';
        }).join('');
        if (!window.TV_AYET_KELIME) {
            var sizes = document.createElement('script');
            sizes.src = 'tv-ayet-olcu.js';
            sizes.onload = function () { verses = null; renderText(); };
            document.head.appendChild(sizes);
        }
        fill(); render();
        setTimeout(ensureText, 0);
    }

    function initTv() {
        initListeningScreen();
        upgradeFocusable(document);
        focusActiveScope();
        document.addEventListener('keydown', onKeyDown, true);

        if (typeof MutationObserver === 'function' && document.body) {
            var pending = false;
            var observer = new MutationObserver(function () {
                if (pending) return;
                pending = true;
                var run = function () {
                    pending = false;
                    upgradeFocusable(document);
                    if (lounge && !lounge.hidden && !lounge.contains(document.activeElement) && getActiveScope() === lounge) {
                        applyFocus(lounge.primary());
                    }
                };
                if (typeof window.requestAnimationFrame === 'function') {
                    window.requestAnimationFrame(run);
                } else {
                    setTimeout(run, 16);
                }
            });
            observer.observe(document.body, { childList: true, subtree: true });
            if (lounge) {
                new MutationObserver(function(){lounge.refresh();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
                ['introOverlay','authOverlay'].forEach(function(id){
                    var node=document.getElementById(id);
                    if(node) observer.observe(node,{attributes:true,attributeFilter:['style','class']});
                });
            }
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTv);
    } else {
        initTv();
    }

    window.ZikirmatikTV = {
        isTv: true,
        moveFocus: moveFocus,
        focusActiveScope: focusActiveScope,
        onDpadCenter: onDpadCenter,
        handleTvBack: handleTvBack,
        getActiveScope: getActiveScope,
        upgradeFocusable: upgradeFocusable
    };
})();
