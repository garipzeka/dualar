/* Zikirmatik Google TV / Android TV uyumluluk katmani.
 * Telefon ve tabletlerde tamamen pasiftir: detectTv() false dondugunde
 * hicbir DOM degisikligi veya tus dinleyicisi eklenmez. */
(function () {
    'use strict';

    var TV_UA_RE = /\b(Android\s+TV|GoogleTV|BRAVIA|AFT[A-Z0-9]+|MIBOX|SHIELD\s+Android\s+TV|SmartTV|SMART-TV|CrKey)\b/i;
    var NATIVE_FOCUSABLE = { BUTTON: 1, A: 1, INPUT: 1, SELECT: 1, TEXTAREA: 1, SUMMARY: 1 };
    var SCROLLABLE_SELECTORS = '.dua-scroll-wrapper, #listPreviewContent, #genelIstatistikRows, #tvPrivacyBody';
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

    function getActiveScope() {
        var tvPrivacy = document.getElementById('tvPrivacyModal');
        if (tvPrivacy && isElVisible(tvPrivacy)) return tvPrivacy;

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
        if (scope && scope.id === 'tvPrivacyModal') {
            preferredIds = ['tvPrivacyBody'];
        } else if (scope && scope.id === 'introOverlay') {
            preferredIds = ['introNextBtn'];
        } else if (scope && scope.id === 'authOverlay') {
            preferredIds = ['btnStartPrayer'];
        } else if (scope && scope.id === 'resumeModeModal') {
            preferredIds = ['resumeContinueBtn'];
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
        var tvPrivacy = document.getElementById('tvPrivacyModal');
        if (tvPrivacy && isElVisible(tvPrivacy)) {
            closeTvPrivacyModal();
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

    function onKeyDown(e) {
        var key = e && e.key;
        if (!key) return;
        var active = document.activeElement;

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

        if (key === 'MediaPlayPause') {
            if (!document.body.classList.contains('is-sayac') && typeof window.toggleDuaAudio === 'function') {
                e.preventDefault();
                window.toggleDuaAudio();
            }
        }
    }

    function initTv() {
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
                };
                if (typeof window.requestAnimationFrame === 'function') {
                    window.requestAnimationFrame(run);
                } else {
                    setTimeout(run, 16);
                }
            });
            observer.observe(document.body, { childList: true, subtree: true });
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
