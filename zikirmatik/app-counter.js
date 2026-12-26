        // ─── Telefon bırakılınca sesi durdurma (Hafıza temizliği ile eşleşen ses) ───
        function togglePurgeStopsAudio() {
            state.purgeStopsAudio = !!(document.getElementById('purgeStopsAudioCheck') || {}).checked;
            showToast(state.purgeStopsAudio
                ? '🎧 Telefon bırakılınca ses de durdurulacak'
                : '🎧 Telefon bırakılınca ses çalmaya devam edecek');
            if (typeof save === 'function') save();
        }
        // ─── Ekran Uyanık Kalsın (Wake Lock) ───
        let wakeLockSentinel = null;
        async function requestWakeLock() {
            if (!state.keepAwake) return;
            try {
                if (!wakeLockSentinel && navigator.wakeLock) {
                    wakeLockSentinel = await navigator.wakeLock.request('screen');
                    wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
                }
            } catch (_) { wakeLockSentinel = null; }
        }
        function releaseWakeLock() {
            try { if (wakeLockSentinel) { wakeLockSentinel.release(); wakeLockSentinel = null; } } catch (_) { wakeLockSentinel = null; }
        }
        function toggleKeepAwake() {
            state.keepAwake = document.getElementById('keepAwakeCheck').checked;
            save();
            const lbl = window.t ? window.t('keep_awake_title') : "Ekran Uyanık Kalsın";
            const st = state.keepAwake ? (window.t ? window.t('state_on') : "AÇIK") : (window.t ? window.t('state_off') : "KAPALI");
            if (state.keepAwake) { requestWakeLock(); } else { releaseWakeLock(); }
            showToast(`${lbl}: ${st}`);
        }

        // ─── GÜNLÜK ZİKİR HATIRLATICILARI (sabah + akşam, listeye bağlı akıllı bildirim) ───
        // Mantık: seçilen liste hatırlatma saatine kadar tamamlanmazsa bildirim gelir;
        // tamamlanırsa o günkü bildirim iptal edilir. Uygulama her açıldığında / ön plana
        // geldiğinde / liste tamamlandığında yeniden değerlendirilir. Ayrıca ertesi güne
        // yedek bildirim de kurulur ki kullanıcı gün boyu uygulamayı açmasa bile hatırlatma
        // bir sonraki gün çalışsın.
        const REMINDER_IDS = { reminderSabah: [20260831, 20260832], reminderAksam: [20260833, 20260834] };
        function reminderPlugin() {
            try {
                if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) {
                    return window.Capacitor.Plugins.LocalNotifications;
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            return null;
        }
        function hatirlaticiVarsayilanla(anahtar) {
            const varsayilan = anahtar === 'reminderSabah' ? '09:00' : '20:00';
            if (!state[anahtar] || typeof state[anahtar] !== 'object') state[anahtar] = { enabled: false, time: varsayilan, listId: '' };
            if (typeof state[anahtar].enabled !== 'boolean') state[anahtar].enabled = false;
            if (!state[anahtar].time) state[anahtar].time = varsayilan;
            if (typeof state[anahtar].listId !== 'string') state[anahtar].listId = '';
        }
        function listeBugunTamamlandi(listId, when) {
            try {
                if (!listId || !state || !state.listCompletionStats) return false;
                const today = localTodayStr(when);
                const t = state.listCompletionStats[listId];
                if (t && Number(t[today]) > 0) return true;
                if (typeof personalListGroups === 'function' && Array.isArray(state.lists)) {
                    const grp = personalListGroups(state.lists).find(g => g.members.some(m => m && m.id === listId));
                    if (grp && grp.members.some(m => {
                        const mt = m && state.listCompletionStats[m.id];
                        return !!(mt && Number(mt[today]) > 0);
                    })) return true;
                }
                return false;
            } catch (_) { return false; }
        }
        function listeAdiBul(listId) {
            const l = (state.lists || []).find(x => x && x.id === listId);
            return l ? String(getLocalizedListName(l) || 'Liste') : 'Liste';
        }
        let hatirlaticiGuncelleniyor = false;
        async function hatirlaticilariGuncelle(sessiz = false) {
            if (hatirlaticiGuncelleniyor) return;
            hatirlaticiGuncelleniyor = true;
            try {
                const LN = reminderPlugin();
                if (!LN) { if (!sessiz) showToast('Bildirim özelliği bu sürümde kullanılamıyor'); return; }
                hatirlaticiVarsayilanla('reminderSabah');
                hatirlaticiVarsayilanla('reminderAksam');
                if (!sessiz) {
                    // Bildirim izni yalnızca kullanıcı anahtarı açarken (dokunuşla) istenir
                    const perm = await LN.checkPermissions();
                    if (perm && perm.display !== 'granted') {
                        const req = await LN.requestPermissions();
                        if (!req || req.display !== 'granted') {
                            showToast('Bildirim izni verilmedi — telefon ayarlarından açabilirsiniz');
                            ['reminderSabah', 'reminderAksam'].forEach(k => { state[k].enabled = false; });
                            const s = document.getElementById('reminderSabahCheck'); if (s) s.checked = false;
                            const a = document.getElementById('reminderAksamCheck'); if (a) a.checked = false;
                            saveAppSettingsToPhone();
                            syncInputs();
                            return;
                        }
                    }
                } else {
                    // Açılışta/ön planda sessiz değerlendirme: izin yoksa istemeden çık
                    const perm = await LN.checkPermissions().catch(() => null);
                    if (!perm || perm.display !== 'granted') return;
                }
                try { await LN.createChannel({ id: 'zikir-hatirlatici', name: 'Zikir Hatırlatıcısı', importance: 4, description: 'Günlük zikir hatırlatması' }); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

                const toSchedule = [];
                for (const anahtar of ['reminderSabah', 'reminderAksam']) {
                    const r = state[anahtar];
                    const ids = REMINDER_IDS[anahtar];
                    for (const id of ids) { try { await LN.cancel({ notifications: [{ id }] }); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
                    if (!r || !r.enabled) continue;

                    const parcalar = String(r.time || '20:00').split(':');
                    const saatHam = parseInt(parcalar[0], 10);
                    // Saat 0 (00:xx) geçerli bir değerdir; yanlışlıkla varsayılana dönmesin.
                    const saat = Math.max(0, Math.min(23, Number.isNaN(saatHam) ? 20 : saatHam));
                    const dakika = Math.max(0, Math.min(59, parseInt(parcalar[1], 10) || 0));
                    const baslik = anahtar === 'reminderSabah' ? '🌅 Sabah zikri vakti' : '🌙 Akşam zikri vakti';
                    const icerik = 'Bugünün zikrini henüz yapmadınız gibi görünüyor. Birkaç dakika ayırın.';

                    const bugun = new Date();
                    const bugunGecti = bugun.getHours() > saat || (bugun.getHours() === saat && bugun.getMinutes() >= dakika);
                    // Bugün tamamlandıysa bugünkü bildirim kurulmaz (akıllı kısım)
                    bugun.setHours(saat, dakika, 0, 0);
                    if (!bugunGecti && !listeBugunTamamlandi(r.listId, bugun)) {
                        toSchedule.push({
                            id: ids[0],
                            title: baslik,
                            body: icerik,
                            channelId: 'zikir-hatirlatici',
                            isExactNotification: false,
                            isExactMandatory: false,
                            schedule: {
                                on: { year: bugun.getFullYear(), month: bugun.getMonth() + 1, day: bugun.getDate(), hour: saat, minute: dakika },
                                allowWhileIdle: true
                            }
                        });
                    }
                    // Yarın için yedek bildirim (her gün yenilenir)
                    const yarin = new Date(bugun);
                    yarin.setDate(yarin.getDate() + 1);
                    yarin.setHours(saat, dakika, 0, 0);
                    if (listeBugunTamamlandi(r.listId, yarin)) continue;
                    toSchedule.push({
                        id: ids[1],
                        title: baslik,
                        body: icerik,
                        channelId: 'zikir-hatirlatici',
                        isExactNotification: false,
                        isExactMandatory: false,
                        schedule: {
                            on: { year: yarin.getFullYear(), month: yarin.getMonth() + 1, day: yarin.getDate(), hour: saat, minute: dakika },
                            allowWhileIdle: true
                        }
                    });
                }

                if (toSchedule.length > 0) {
                    try {
                        await LN.schedule({ notifications: toSchedule });
                    } catch (schedErr) {
                        console.error('Bildirim zamanlama hatası:', schedErr);
                    }
                }
                if (!sessiz) showToast('Hatırlatıcılar güncellendi ⏰');
            } catch (e) {
                console.error('Hatırlatıcı hatası:', e);
                if (!sessiz) showToast('Hatırlatıcı ayarlanamadı');
            } finally {
                hatirlaticiGuncelleniyor = false;
            }
        }
        function toggleReminderKey(anahtar) {
            hatirlaticiVarsayilanla(anahtar);
            const chk = document.getElementById(anahtar + 'Check');
            state[anahtar].enabled = !!(chk && chk.checked);
            const detay = document.getElementById(anahtar + 'Detay');
            if (detay) detay.style.display = state[anahtar].enabled ? 'flex' : 'none';
            saveAppSettingsToPhone();
            hatirlaticilariGuncelle(false);
        }
        function reminderAlanDegisti(anahtar) {
            hatirlaticiVarsayilanla(anahtar);
            const t = document.getElementById(anahtar + 'Time');
            if (t && t.value) state[anahtar].time = t.value;
            const l = document.getElementById(anahtar + 'List');
            if (l) state[anahtar].listId = l.value || '';
            saveAppSettingsToPhone();
            hatirlaticilariGuncelle(true);
        }
        // Uygulama ön plana her geldiğinde (sabah açıldığında vb.) bugünün durumu
        // yeniden değerlendirilir: tamamlanan listenin bildirimi iptal, eksikse planlanır.
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') hatirlaticilariGuncelle(true);
        });

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && state.keepAwake) requestWakeLock();
        });
        function toggleReaderMode(e) {
            if (e) e.stopPropagation();
            state.readerMode = !state.readerMode;
            syncInputs();
            applyReaderMode();
            save();
            const lbl = window.t ? window.t('reader_mode_title') : "Tam Ekran Okuma Modu";
            const st = state.readerMode ? (window.t ? window.t('state_on') : "AÇIK 📖") : (window.t ? window.t('state_off') : "KAPALI");
            showToast(`${lbl}: ${st}`);
        }
        function applyReaderMode() { const active = !!state.readerMode; document.body.classList.toggle('reader-mode', active); const btn = document.getElementById('readerModeBtn'); if (btn) btn.classList.toggle('active', active); }
        function updateDuaScrollHint() {
            const wrapper = document.getElementById('duaText')?.closest('.dua-scroll-wrapper');
            const hint = document.getElementById('duaScrollDown');
            if (!wrapper || !hint) return;
            const canScroll = wrapper.clientHeight > 0 && wrapper.scrollHeight - wrapper.clientHeight > 3;
            const atBottom = wrapper.scrollHeight - wrapper.clientHeight - wrapper.scrollTop <= 3;
            hint.hidden = !canScroll;
            hint.textContent = atBottom ? '↑' : '↓';
            const label = atBottom
                ? (window.t ? window.t('scroll_top') : 'En Başa Dön')
                : (window.t ? window.t('reading_more') : 'Metnin devamı aşağıda');
            hint.title = label;
            hint.setAttribute('aria-label', label);
        }
        function scrollDuaDown(e) {
            if (e) e.stopPropagation();
            const wrapper = document.getElementById('duaText')?.closest('.dua-scroll-wrapper');
            if (!wrapper) return;
            const atBottom = wrapper.scrollHeight - wrapper.clientHeight - wrapper.scrollTop <= 3;
            if (atBottom) scrollToDuaTop();
            else wrapper.scrollBy({top: Math.max(40, wrapper.clientHeight * 0.7), behavior: 'smooth'});
        }
        function initScrollWrapperListener() {
            const wrappers = document.querySelectorAll('.dua-scroll-wrapper');
            wrappers.forEach(w => {
                if (w._scrollBound) return;
                w._scrollBound = true;
                w.addEventListener('scroll', () => {
                    updateDuaScrollHint();
                });
                if (typeof ResizeObserver !== 'undefined') {
                    const observer = new ResizeObserver(() => {
                        requestAnimationFrame(() => { fitTextToScreen(); updateDuaScrollHint(); });
                    });
                    observer.observe(w);
                    const text = document.getElementById('duaText');
                    if (text) observer.observe(text);
                }
            });
            updateDuaScrollHint();
        }
        function scrollToDuaTop(e) {
            if (e) e.stopPropagation();
            const wrappers = document.querySelectorAll('.dua-scroll-wrapper');
            wrappers.forEach(w => w.scrollTo({ top: 0, behavior: 'smooth' }));
        }

        function fitTextToScreen() {
            if (!state.autoFitEnabled) return;
            const textEl = document.getElementById('duaText');
            const container = textEl && textEl.closest('.dua-scroll-wrapper');
            if (!container || container.clientWidth <= 0 || container.clientHeight <= 0) return;
            const padding = getComputedStyle(container);
            const availableWidth = container.clientWidth - (parseFloat(padding.paddingLeft) || 0) - (parseFloat(padding.paddingRight) || 0);
            if (availableWidth <= 0) return;
            const textStyle = getComputedStyle(textEl);
            const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
            const fitKey = JSON.stringify([textEl.textContent, container.clientWidth, container.clientHeight,
                availableWidth, rootSize, textStyle.fontFamily, textStyle.fontWeight,
                textStyle.fontStyle, Number.isFinite(parseFloat(textStyle.lineHeight) / parseFloat(textStyle.fontSize))
                    ? Math.round(parseFloat(textStyle.lineHeight) / parseFloat(textStyle.fontSize) * 1000) : textStyle.lineHeight,
                textStyle.letterSpacing, textStyle.textAlign,
                textStyle.direction, document.getElementById('duaTitleReader')?.textContent,
                document.body?.classList.contains('reader-mode')]);
            if (textEl._fitKey === fitKey && textEl.style.fontSize === textEl._fitFontSize) return;
            const readingScrollTop = container.scrollTop;
            textEl.classList.add('dua-text-autofit');
            textEl.style.overflowWrap = '';
            const originalTransition = textEl.style.transition;
            textEl.style.transition = 'none';
            const fitsHorizontally = () => textEl.scrollWidth <= availableWidth
                && (!container.scrollWidth || container.scrollWidth <= container.clientWidth);
            // Alt sınırda uzun sureler kaydırılabilir kalır; başlık ve iç boşluklar
            // dahil gerçek okuma alanına sığan en büyük boyut seçilir.
            // Sabit 4.5rem tavanı kısa duaları küçük bırakır. Arama tavanı
            // görünür alanla büyür; sonuç yine hem yatay hem dikey ölçülür.
            let low = 1.6, high = Math.max(4.5, 2 * Math.max(container.clientWidth, container.clientHeight) / rootSize), best = low;
            for (let step = 0; step < 12; step++) {
                const size = (low + high) / 2;
                textEl.style.fontSize = size + 'rem';
                if (container.scrollHeight <= container.clientHeight && fitsHorizontally()) {
                    best = size; low = size;
                } else high = size;
            }
            textEl.style.fontSize = best + 'rem';
            // Uzun tek bir kelime 1.6rem tabanında bile
            // yatayda taşıyorsa, kelimeyi bölmeden yatay sığana kadar küçült.
            if (!fitsHorizontally()) {
                let hLow = 0.6, hHigh = best, hBest = hLow;
                for (let step = 0; step < 10; step++) {
                    const size = (hLow + hHigh) / 2;
                    textEl.style.fontSize = size + 'rem';
                    if (fitsHorizontally()) {
                        hBest = size; hLow = size;
                    } else hHigh = size;
                }
                textEl.style.fontSize = Math.max(0.6, Math.round(hBest * 0.98 * 1000) / 1000) + 'rem';
                if (!fitsHorizontally()) textEl.style.overflowWrap = 'anywhere';
            }
            // Son boyutu geçiş kapalıyken uygula; sonraki ölçüm eski animasyonu okumasın.
            void textEl.offsetWidth;
            textEl.style.transition = originalTransition;
            // Ölçüm sırasında geçici font boyutları kaydırmayı daraltabilir.
            // Font yükleme, resize ve eşitleme okuma konumunu sıfırlamamalı.
            container.scrollTop = readingScrollTop;
            textEl._fitKey = fitKey;
            textEl._fitFontSize = textEl.style.fontSize;
        }

        // Web fontları display=swap ile geç yüklenir; yedek fontla yapılan sığdırma gerçek font
        // gelince taşabilir. Font yüklenince ve ekran boyutu değişince metin yeniden sığdırılır.
        if (document.fonts) {
            const refitOnFonts = () => {
                const textEl = document.getElementById('duaText');
                if (textEl) textEl._fitKey = null;
                if (typeof state !== 'undefined' && state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
            };
            if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refitOnFonts);
            else if (document.fonts.ready) document.fonts.ready.then(refitOnFonts).catch(() => { });
        }
        let fitResizeTimer = null;
        window.addEventListener('resize', () => {
            if (typeof state === 'undefined' || !state.autoFitEnabled) return;
            clearTimeout(fitResizeTimer); fitResizeTimer = setTimeout(fitTextToScreen, 150);
        });


        // Kişisel dua metni buluttan çözülemediğinde (bağlantı yok / henüz yüklenmedi)
        // metin alanında kullanıcıya durum bilgisi gösterilir; boş ekran yerine net mesaj olur.
        function kisiselDuaBeklemeMesaji(it) {
            const pId = String((it && (it.prayerId || it.id)) || '');
            if (!pId) return '';
            if (prayersPurged) return window.t ? window.t('prayer_memory_cleared') : 'Dua metinleri hafızadan temizlendi.';
            if (/^k(?:d)?\d+$/.test(pId) && !(prayerPool || []).some(p => String(p.id) === pId)) {
                requestKuranSection(false);
                return window.t ? window.t('loading') : 'Yükleniyor...';
            }
            // GitHub havuzundaki duaların metni yereldir; boşsa gerçekten metinsizdir.
            if ((prayerPool || []).some(p => String(p.id) === pId)) return '';
            if (!currentUser || currentUser === 'guest_user') {
                return window.t ? window.t('cloud_prayer_guest_lock') : '🔒 Bu dua bulut hesabınızda saklanıyor. Metni görmek için 3 nokta menüden Google ile giriş yapın.';
            }
            if (fbConnState === 'fail') {
                return window.t ? window.t('cloud_prayer_offline') : '☁️ Buluta şu an bağlanılamıyor. Bağlantı sizin için otomatik olarak izleniyor — internet geldiğinde dua metniniz kendiliğinden yüklenecek.';
            }
            // Bulut kopyasında metin varsa çözüm geçici takılmıştır; boş gözükmesin
            const bulut = (window.cachedPrivatePrayers || []).find(p => String(p.id) === pId);
            if (bulut && bulut.text) return '';
            // Bağlantı var ama kişisel dualar henüz yüklenmedi: arka planda tekrar dene
            // (fonksiyon 3 sn'lik isteği tekelleştirir, istek fırtınası olmaz)
            fetchPrivatePrayersFromDrive().catch(() => { });
            return '☁️ Kişisel dualarınız buluttan yükleniyor... Birkaç saniye içinde görünecek.';
        }

        function updateCounterValues() {
            const item = state.items && state.items[state.active];
            if (!item) return;
            const goal = Math.max(1, Number(item.goal) || 33);
            const left = Math.max(0, goal - item.count);
            const percent = Math.min(100, item.count / goal * 100);
            const text = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
            const tapBtnEl = document.getElementById('tapBtn');
            const tapCountEl = (tapBtnEl && typeof tapBtnEl.querySelector === 'function') ? tapBtnEl.querySelector('#tapBtnCount') : null;
            if (tapCountEl) tapCountEl.textContent = item.count;
            else text('tapBtn', item.count);
            text('modernCountText', item.count);
            paintCounterRing(item.count, percent);
            text('bgCounterDisplay', left);
            text('modernProgressText', `${item.count} / ${goal} ${window.t ? window.t('completed_text') : 'tamamlandı'}`);
            const badge = document.querySelector('#targetBadge b'); if (badge) badge.textContent = left;
            for (const id of ['progressFill', 'titleProgress']) {
                const el = document.getElementById(id); if (el) el.style.width = percent + '%';
            }
            const dots = document.querySelectorAll('#modernProgressDots .m-dot');
            const filled = Math.floor(percent / (100 / (dots.length || 1))) || (item.count > 0 ? 1 : 0);
            dots.forEach((el, i) => el.classList.toggle('active', i < filled));
            updateStopwatchUI();
        }

        function paintCounterRing(count, percent) {
            const ring = document.getElementById('counterRing');
            if (!ring?.style?.setProperty) return;
            ring.style.setProperty('--filled', Math.max(0, Math.min(100, percent)) + '%');
            ring.style.setProperty('--digits', String(count).length);
        }

        function updateQuranMemoryIndicator() {
            const indicator = document.getElementById('quranMemoryIndicator');
            if (!indicator) return;
            indicator.hidden = !(window._kuranYuklendi && window._kuranVeri);
            const message = window.t ? window.t('quran_memory_warning') : indicator.title;
            indicator.title = message;
            indicator.setAttribute('aria-label', message);
        }

        function updateUI() {
            updateQuranMemoryIndicator();
            ensureStateLists();
            initScrollWrapperListener();

            if (!state.activeListId) state.activeListId = 'list_sayac';

            // 📖 Hatim konumu: aktif madde/ayet değiştiği anda kayda yazılır.
            try { hatimKonumuKaydet(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

            // Dropdown'u güncelle (Kişisel listeler en üstte, sistem listeleri altında)
            const selectEl = document.getElementById('userListSelect');
            if (selectEl) {
                let optionsHtml = `<option value="list_sayac" ${state.activeListId === 'list_sayac' ? 'selected' : ''}>${window.t ? window.t('sade_counter_opt') : '🌱 Sade Sayaç (Dua Seçilmedi)'}</option>`;
                
                // 1. Kişisel Listeler (User created lists in state.lists)
                // "Genel Liste" (list_default) kullanıcının listelerinde gösterilmez: kullanıcı istemiyor.
                // Aktif liste o ise seçim görünürlüğü bozulmasın diye listede tutulur.
                const personalLists = visiblePersonalLists().filter(l => l.id !== 'list_sayac' && (l.id !== 'list_default' || state.activeListId === 'list_default') && !l.isSystem && !l.virtualSharedList && !l.autoSingleList);
                if (personalLists.length > 0) {
                    optionsHtml += `<optgroup label="${window.t ? window.t('personal_lists_group') : '👤 Kişisel Listeleriniz'}">`;
                    personalLists.forEach(lst => {
                        optionsHtml += `<option value="${escapeHtml(lst.id)}" ${lst.id === state.activeListId ? 'selected' : ''}>${escapeHtml(getLocalizedListName(lst))} (${(lst.items||[]).length} ${window.t ? window.t('prayers_suffix') : 'Dua'})</option>`;
                    });
                    optionsHtml += `</optgroup>`;
                }
                
                // 2. Hazır ve Sistem Listeleri (Shared/cloud/system lists)
                const systemStateLists = (state.lists || []).filter(l => l.id !== 'list_sayac' && (l.isSystem || l.virtualSharedList));
                const allSystemLists = [...systemStateLists];
                if (Array.isArray(sharedLists)) {
                    sharedLists.forEach(sl => {
                        if (!allSystemLists.some(x => x.id === sl.id) && !personalLists.some(l => templateListGroupKey(l) === templateListGroupKey(sl))) {
                            allSystemLists.push(sl);
                        }
                    });
                }
                
                if (allSystemLists.length > 0) {
                    optionsHtml += `<optgroup label="${window.t ? window.t('system_lists_group') : '📋 Hazır ve Sistem Listeleri'}">`;
                    allSystemLists.forEach(lst => {
                        optionsHtml += `<option value="${escapeHtml(lst.id)}" ${lst.id === state.activeListId ? 'selected' : ''}>${escapeHtml(getLocalizedListName(lst))}</option>`;
                    });
                    optionsHtml += `</optgroup>`;
                }
                
                selectEl.innerHTML = optionsHtml;
            }

            const isSayac = state.activeListId === 'list_sayac';
            const isSingle = state.activeListId === 'list_single_prayer';
            // "Tekli Başlat"ta hedef baştan sorulduğu için (askGoalInput) ekranda
            // bir daha gösterilmez; seçenekler yalnızca Sade Sayaçta ve eski tekli
            // ekranda kalır.
            const targetArea = document.getElementById('targetSelectionArea');
            if (targetArea) targetArea.style.display = (isSayac || isSingle) ? 'flex' : 'none';

            const actionButtonsBar = document.getElementById('actionButtonsBar');
            if (actionButtonsBar) actionButtonsBar.style.display = 'none'; // Her zaman gizle

            const counterArea = document.querySelector('.counter-area');
            if (counterArea) counterArea.style.display = isSayac ? 'none' : 'block';

            const modernSayacContainer = document.getElementById('modernSayacContainer');
            if (modernSayacContainer) modernSayacContainer.style.display = isSayac ? 'flex' : 'none';

            document.body.classList.toggle('is-sayac', isSayac);
            const appHeader = document.getElementById('appHeader') || document.querySelector('.header');
            if (appHeader) appHeader.style.display = (isSayac || isTopHidden) ? 'none' : 'flex';

            // Klasik (eski) görünüm yalnızca gerçek bir dua listesi aktifken gösterilir.
            // Başlangıçta varsayılan "Sade Sayaç" modunda asla görünmez (açılışta eski yapı yanıp sönmesin).
            const mainContainer = document.querySelector('.main-container');
            if (mainContainer) mainContainer.style.display = isSayac ? 'none' : 'flex';

            const titleWrapper = document.getElementById('duaTitleWrapper');
            if (titleWrapper) titleWrapper.style.display = isSayac ? 'none' : 'flex';

            const contentTabs = document.getElementById('duaContentTabs');
            if (contentTabs) contentTabs.style.display = isSayac ? 'none' : 'flex';
            // Üstü gizle/göster chevron'u sağ üstteki sabit menüde durur; dua görünümüyle birlikte görünür.
            const topToggleBtn = document.getElementById('btn_toggle_top');
            if (topToggleBtn) topToggleBtn.style.display = isSayac ? 'none' : 'flex';
            const tiltBtn = document.getElementById('tiltScrollBtn');
            if (tiltBtn) tiltBtn.style.display = isSayac ? 'none' : 'inline-flex';

            const swipeArea = document.getElementById('swipeArea');
            if (swipeArea) swipeArea.style.display = isSayac ? 'none' : 'flex';

            syncStateBackToActiveList();
            
            // Yalnızca "Sade Sayaç" (list_sayac) boşsa varsayılan sayaç öğesini ekle.
            // Yeni oluşturulan boş listeler asla "Sade Sayaç" ile doldurulmaz.
            if (isSayac && (!state.items || state.items.length === 0)) {
                state.items = [{ id: 'sayac_default_' + Date.now(), name: 'Sade Sayaç', count: 0, goal: getLastCustomGoalFromStorage() || 33, meaning: '', text: '' }];
                syncStateBackToActiveList();
                save();
            }

            const items = state.items;
            state.active = Math.max(0, Math.min(Number(state.active) || 0, items.length - 1));
            syncStateBackToActiveList();
            const rawIt = items[state.active];
            const it = resolveDuaItem(rawIt);
            
            // Dua / Zikir Başlığı & Metni
            const isFreeSayac = isSayac && (it.name === 'Sade Sayaç' || !it.text);
            const isEmptyList = !isSayac && items.length === 0;
            const resolvedName = getDuaNameValue(it);
            let displayTitle = isFreeSayac ? (window.t ? window.t('no_selection_yet') : 'Henüz seçim yapılmadı') : (isEmptyList ? (window.t ? window.t('list_empty') : 'Liste boş') : ((it.name === 'Dua' || !resolvedName) && window.t ? window.t('default_prayer_name') : resolvedName));
            if (!isFreeSayac && items.length > 1) {
                displayTitle = `${state.active + 1}/${items.length} • ${displayTitle}`;
            }
            const displayText = isFreeSayac ? (window.t ? window.t('free_counter_hint') : 'Kafanızdaki dua veya zikri okuyarak doğrudan sayaca basabilirsiniz.') : (isEmptyList ? (window.t ? window.t('empty_list_hint') : 'Bu listede dua yok. Dua Deposu sekmesinden dua ekleyebilirsiniz.') : (getDuaTextValue(it) || ''));
            
            const duaTitleEl = document.getElementById('duaTitle');
            if (duaTitleEl) duaTitleEl.textContent = displayTitle;
            const titleReaderEl = document.getElementById('duaTitleReader');
            if (titleReaderEl) titleReaderEl.textContent = displayTitle;
            
            // Update Active Tab Button
            ['okunus', 'arapca', 'meal', 'kaynak'].forEach(tab => {
                const btn = document.getElementById('tab_' + tab);
                if (btn) {
                    if (tab === currentDuaView) btn.classList.add('active');
                    else btn.classList.remove('active');
                }
            });

            // Sade Sayaçta dua metni olmadığı için Otomatik Zikir modu kullanılmaz.
            if (isSayac && typeof getProgressMode === 'function' && getProgressMode() === 'auto' && typeof setProgressMode === 'function') {
                setProgressMode('manual', { silent: true });
            }
            // Ses çubuğu: hazır sesli dualarda veya kullanıcının kendi sesinde görünür
            updateAudioBar(isSayac ? null : it, isSayac);

            const duaTextEl = document.getElementById('duaText');
            const readingWrapper = duaTextEl && duaTextEl.closest('.dua-scroll-wrapper');
            const readingScrollTop = readingWrapper ? readingWrapper.scrollTop : 0;
            const readingKey = JSON.stringify([state.activeListId, state.active, it.id, currentDuaView]);
            const sameReading = duaTextEl && duaTextEl._readingKey === readingKey;
            if (duaTextEl) {
                duaTextEl._readingKey = readingKey;
                let textToShow = '';
                
                if (isFreeSayac) {
                    textToShow = 'Kafanızdaki dua veya zikri okuyarak doğrudan sayaca basabilirsiniz.';
                } else if (isEmptyList) {
                    textToShow = 'Bu listede dua yok. Dua Deposu sekmesinden dua ekleyebilirsiniz.';
                } else {
                    if (currentDuaView === 'okunus') {
                        textToShow = getDuaTextValue(it);
                        if (!textToShow) textToShow = kisiselDuaBeklemeMesaji(it);
                    }
                    else if (currentDuaView === 'arapca') textToShow = getDuaArabicValue(it) || (window.t ? window.t('arabic_not_found') : 'Arapça metin bulunmuyor.');
                    else if (currentDuaView === 'meal') textToShow = getDuaMeaningValue(it) || (window.t ? window.t('meaning_not_found') : 'Meal bulunmuyor.');
                    else if (currentDuaView === 'kaynak') textToShow = getDuaSourceValue(it) || (window.t ? window.t('source_not_found') : 'Kaynak bilgisi bulunmuyor.');
                }                const formatted = formatNumberedLines(textToShow);
                const isNumbered = formatted !== textToShow;
                // Kur'an (sure) görünümünde satırlar ayet ayet işaretlenir; böylece
                // ses çalınırken okunan ayet vurgulanabilir.
                const ayetSatirlari = (isSayac || isFreeSayac || isEmptyList)
                    ? null : ayetSatirlariAyir(it, formatted, currentDuaView);
                const renderKey = JSON.stringify([textToShow, formatted, ayetSatirlari]);
                if (duaTextEl._renderKey !== renderKey) {
                if (ayetSatirlari) {
                    duaTextEl.style.textAlign = "left"; duaTextEl.style.alignSelf = "stretch";
                    duaTextEl.innerHTML = ayetSatirlari.map(s =>
                        '<span class="ayet-satir"' + (s.no > 0 ? ' data-ayet="' + s.no + '" data-on-click="ayettenCal" data-arg0="' + s.no + '"' : '') + '>' +
                        escapeHtml(s.metin) + '</span>').join('');
                } else if (isNumbered) {
                    duaTextEl.style.textAlign = "left"; duaTextEl.style.alignSelf = "stretch"; duaTextEl.innerHTML = escapeHtml(formatted).replace(/\n/g, "<br>");
                } else {
                    duaTextEl.style.textAlign = ""; duaTextEl.style.alignSelf = "";
                    duaTextEl.textContent = textToShow;
                }
                duaTextEl._renderKey = renderKey;
                }
                // Ses hâlâ çalıyorsa vurgu yeniden kurulur: updateUI her dokunuşta
                // çalıştığı için metin yeniden yazılır ve vurgu kaybolurdu.
                if (duaAudioAyet > 0) ayetVurgula(duaAudioAyet);
                
                // Add styling for Arabic
                if (currentDuaView === 'arapca' && !isFreeSayac && getDuaArabicValue(it)) {
                    duaTextEl.style.direction = "rtl";
                    duaTextEl.style.fontFamily = state.arabicFontFamily || "'Amiri', 'Traditional Arabic', serif";
                    // Arapça metnin kendi boyut ayarı vardır (auto-fit açıksa o devreye girer)
                    if (!state.autoFitEnabled) duaTextEl.style.fontSize = (Number(state.arabicFontSize) || 1.3) + 'rem';
                } else {
                    duaTextEl.style.direction = "ltr";
                    duaTextEl.style.fontFamily = "";
                    if (!state.autoFitEnabled) duaTextEl.style.fontSize = "";
                }
            }

            // Target Butonları Vurgulama (7, 10, 33, 50, 100, Kendi Hedefim)
            const currentGoal = Math.max(1, Number(it.goal) || 33);
            const presetGoals = [7, 10, 33, 50, 100];
            presetGoals.forEach(g => {
                const btn = document.getElementById('targetBtn_' + g);
                if (btn) {
                    if (currentGoal === g) {
                        btn.style.background = 'var(--accent)';
                        btn.style.color = '#fff';
                        btn.style.fontWeight = 'bold';
                    } else {
                        btn.style.background = 'rgba(255,255,255,0.08)';
                        btn.style.color = 'var(--text)';
                        btn.style.fontWeight = 'normal';
                    }
                }
            });
            const customBtn = document.getElementById('targetBtn_custom');
            if (customBtn) {
                const isPreset = presetGoals.includes(currentGoal);
                if (!isPreset) {
                    customBtn.style.background = 'var(--accent)';
                    customBtn.style.color = '#fff';
                    customBtn.style.fontWeight = 'bold';
                    customBtn.textContent = 'Kendi Hedefim (' + currentGoal + ')';
                } else {
                    customBtn.style.background = 'var(--muted)';
                    customBtn.style.color = 'var(--text)';
                    customBtn.style.fontWeight = 'normal';
                    customBtn.textContent = 'Kendi Hedefim';
                }
            }

            // Liste İlerleme Navigasyonu Kontrolü (Oklar)
            const navPrevBtn = document.getElementById('navPrevBtn');
            const navNextBtn = document.getElementById('navNextBtn');
            if (navPrevBtn && navNextBtn) {
                if (!isSayac && items.length > 1) {
                    navPrevBtn.style.display = 'flex';
                    navNextBtn.style.display = 'flex';
                } else {
                    navPrevBtn.style.display = 'none';
                    navNextBtn.style.display = 'none';
                }
            }

            // Dua görünümünde Elle/Sesle/Otomatik şeridinin yerini layoutModeStackBesideCounter ayarlar.
            try {
                layoutModeStackBesideCounter();
            } catch (_) { /* yerleşim değişikliği görsel: hata sessizce yutulur */ }

            // Sayaç metni kendi span'inde: düğme içindeki equalizer bandı korunur.
            const tapCountEl = document.getElementById('tapBtnCount');
            if (tapCountEl) tapCountEl.textContent = it.count;
            else document.getElementById('tapBtn').textContent = it.count;
            const left = Math.max(0, currentGoal - it.count);
            document.getElementById('targetBadge').innerHTML = `<b>${left}</b> <span>/ ${currentGoal}</span>`;
            const progress = Math.min(100, (it.count / currentGoal) * 100);
            document.getElementById('progressFill').style.width = progress + '%';
            document.getElementById('titleProgress').style.width = progress + '%';

            // Update Modern UI
            if (isSayac) {
                const modernCountEl = document.getElementById('modernCountText');
                if (modernCountEl) {
                    modernCountEl.textContent = it.count;
                    paintCounterRing(it.count, progress);
                    void modernCountEl.offsetWidth; // Force WebKit repaint
                }
                
                const modernProgText = document.getElementById('modernProgressText');
                if (modernProgText) modernProgText.textContent = `${it.count} / ${currentGoal} ${window.t ? window.t('completed_text') : 'tamamlandı'}`;
                
                // Update modern target buttons
                const isPreset = presetGoals.includes(currentGoal);
                presetGoals.forEach(g => {
                    const btn = document.querySelector(`#modernTargetButtons button[data-goal="${g}"]`);
                    if (btn) {
                        if (currentGoal === g) btn.classList.add('active');
                        else btn.classList.remove('active');
                    }
                });
                
                const mCustomBtn = document.getElementById('modernCustomTargetBtn');
                if (mCustomBtn) {
                    if (!isPreset) {
                        mCustomBtn.style.background = 'rgba(59,130,246,0.3)';
                        mCustomBtn.style.borderColor = '#3b82f6';
                        mCustomBtn.style.color = '#fff';
                        mCustomBtn.textContent = window.t ? window.t('target_is_set', { n: currentGoal }) : ('Hedef: ' + currentGoal + ' ✎');
                    } else {
                        mCustomBtn.style.background = 'rgba(255,255,255,0.05)';
                        mCustomBtn.style.borderColor = 'rgba(255,255,255,0.1)';
                        mCustomBtn.style.color = 'rgba(255,255,255,0.7)';
                        mCustomBtn.textContent = window.t ? window.t('custom_target_edit') : 'Kendi Hedefim ✎';
                    }
                }
                
                // Update progress dots (max 10 dots visually)
                const dotsContainer = document.getElementById('modernProgressDots');
                if (dotsContainer) {
                    const numDots = Math.min(10, currentGoal);
                    let dotsHtml = '';
                    const dotsToFill = Math.floor(progress / (100 / numDots)) || (it.count > 0 ? 1 : 0);
                    for(let i=0; i<numDots; i++) {
                        if(i < dotsToFill) dotsHtml += '<div class="m-dot active"></div>';
                        else dotsHtml += '<div class="m-dot"></div>';
                    }
                    dotsContainer.innerHTML = dotsHtml;
                }
            }

            const bgCounterEl = document.getElementById('bgCounterDisplay');
            if (bgCounterEl) {
                if (state.bgCounterMode) {
                    bgCounterEl.style.display = 'block';
                    bgCounterEl.style.opacity = normalizeBgCounterOpacity(state.bgCounterOpacity);
                    bgCounterEl.textContent = left;
                } else {
                    bgCounterEl.style.display = 'none';
                }
            }
            const autoFitBtn = document.getElementById('autoFitBtn');
            if (autoFitBtn) autoFitBtn.classList.toggle('active', state.autoFitEnabled);

            // Oto sığdırma açıkken kelimeler bölünmesin (duaText'e autofit sınıfını uygula)
            const duaTextFitEl = document.getElementById('duaText');
            if (duaTextFitEl) {
                duaTextFitEl.classList.toggle('dua-text-autofit', !!state.autoFitEnabled);
            }
            
            const flipCardEl = document.getElementById('flipCard');
            if (flipCardEl) flipCardEl.classList.remove('flipped');

            // Kronometre ekranı ayarı her güncellemede uygula (açılışta da görünsün)
            updateStopwatchUI();
            // Metin ve yerleşim tamamlanınca, tarayıcı çizmeden önce sığdır.
            // Sayaç/bulut güncellemeleri sığdırılmış boyutu küçük ayara döndürmesin.
            if (state.autoFitEnabled) fitTextToScreen();
            // Aynı dua yeniden çizildiğinde konumu koru; yeni dua/sekme baştan açılır.
            if (readingWrapper) readingWrapper.scrollTop = sameReading ? readingScrollTop : 0;
            if (typeof updateDuaScrollHint === 'function') updateDuaScrollHint();
        }

        function initSwipe() {
            const area = document.getElementById('swipeArea');
            area.addEventListener('touchstart', e => { swipeState.startX = e.touches[0].clientX; swipeState.startY = e.touches[0].clientY; });
            area.addEventListener('touchend', e => {
                const diffX = swipeState.startX - e.changedTouches[0].clientX;
                const diffY = swipeState.startY - e.changedTouches[0].clientY;
                if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 50) {
                    if (diffX > 0) nextDua(); else prevDua();
                }
            });
        }

        function applyPageTransition(dir) {
            const card = document.getElementById('flipCard');
            if (!card || !state.pageTransition || state.pageTransition === 'none') return;
            const cls = 'page-trans-' + state.pageTransition + (dir === 'prev' ? '-rev' : '');
            // slide-prev için ayrı keyframe; diğerleri yön bağımsız
            const animName = (state.pageTransition === 'slide' && dir === 'prev')
                ? 'pageTransSlideRev'
                : 'pageTrans' + state.pageTransition.charAt(0).toUpperCase() + state.pageTransition.slice(1);
            card.style.animation = 'none';
            void card.offsetWidth;
            card.style.animation = animName + ' 0.75s ease forwards';
        }

        function nextDua() {
            if (!Array.isArray(state.items) || state.items.length === 0) return;
            if (state.active < state.items.length - 1) state.active++; else state.active = 0;
            // Manuel dua geçişi (ok/kaydırma): sesli sinyal — titreşim kapalıyken de anlaşılsın
            if (state.items.length > 1) playTransitionSound();
            syncStateBackToActiveList();
            applyPageTransition('next');
            updateUI();
            if (state.items.length > 1 && typeof ensureVoiceListeningOnItemChange === 'function') {
                try { ensureVoiceListeningOnItemChange(); } catch (_) {}
            }
            save(); if (state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
        }

        function prevDua() {
            if (!Array.isArray(state.items) || state.items.length === 0) return;
            if (state.active > 0) state.active--; else state.active = state.items.length - 1;
            if (state.items.length > 1) playTransitionSound();
            syncStateBackToActiveList();
            applyPageTransition('prev');
            updateUI();
            if (state.items.length > 1 && typeof ensureVoiceListeningOnItemChange === 'function') {
                try { ensureVoiceListeningOnItemChange(); } catch (_) {}
            }
            save(); if (state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
        }

        function toggleMeaning() {
            const card = document.getElementById('flipCard');
            const titleEl = document.getElementById('duaTitle');
            const rawItem = Array.isArray(state.items) ? state.items[state.active] : null;
            const activeItem = rawItem ? resolveDuaItem(rawItem) : null;
            const meaningText = getDuaMeaningValue(activeItem).trim();
            let overlay = document.getElementById('meaningOverlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'meaningOverlay';
                overlay.onclick = (event) => { event.stopPropagation(); toggleMeaning(); };
                document.body.appendChild(overlay);
            }

            const isOpen = overlay.style.display === 'block';
            if (isOpen) {
                overlay.style.opacity = '0';
                overlay.style.transform = 'perspective(900px) rotateY(90deg) scale(0.96)';
                setTimeout(() => {
                    overlay.style.display = 'none';
                    if (card) card.classList.remove('flipped');
                    if (!overlay.isConnected) return;
                    const activeName = getDuaNameValue(activeItem);
                    if (titleEl) titleEl.textContent = (activeName === 'Dua' || !activeName) ? (window.t ? window.t('default_prayer_name') : 'Dua') : activeName;
                }, 260);
                return;
            }

            const mealTitle = window.t ? window.t('tab_meaning') : 'MEAL';
            const closeHint = window.t ? window.t('tap_to_close') : 'Kapatmak için tekrar dokunun';
            const emptyMeal = window.t ? window.t('meaning_not_found') : 'Meal bulunmuyor.';
            overlay.style.cssText = 'display:block; position:fixed; top:115px; left:18px; right:18px; bottom:95px; z-index:9000; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:24px; border-radius:24px; background:linear-gradient(180deg,#ffffff 0%,#dff6ff 100%); color:#0f172a; border:3px solid var(--accent); box-shadow:0 20px 70px rgba(0,0,0,.55); font-family:Inter,sans-serif; font-size:1.2rem; line-height:1.75; font-weight:800; text-align:center; overflow-wrap:normal; word-break:normal; opacity:0; transform:perspective(900px) rotateY(-90deg) scale(0.96); transform-origin:center center; transition:transform .38s cubic-bezier(.2,.8,.2,1), opacity .25s ease; backface-visibility:hidden;';
            overlay.innerHTML = '<div style="color:#16a34a;font-size:.9rem;font-weight:900;letter-spacing:3px;margin-bottom:14px;">' + escapeHtml(mealTitle) + '</div><div>' + (meaningText ? escapeHtml(meaningText).replace(/\n/g, '<br>') : escapeHtml(emptyMeal)) + '</div><div style="margin-top:18px;font-size:.75rem;opacity:.55;">' + escapeHtml(closeHint) + '</div>';
            if (card) card.classList.add('flipped');
            if (titleEl) titleEl.textContent = mealTitle;
            overlay.scrollTop = 0;
            requestAnimationFrame(() => {
                overlay.style.opacity = '1';
                overlay.style.transform = 'perspective(900px) rotateY(0deg) scale(1)';
            });
        }

        function tone(freq, duration, type = 'sine', vol = 0.1, delay = 0) {
            const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
            osc.type = type; osc.frequency.value = freq;
            osc.connect(gain); gain.connect(audioCtx.destination);
            const start = audioCtx.currentTime + delay;
            gain.gain.setValueAtTime(vol, start);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
            osc.start(start); osc.stop(start + duration + 0.03);
        }

        function playSound() {
            if (state.soundMode === 'none') return;
            if (!audioCtx) {
                try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; }
            }
            try { if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try {
                const m = state.soundMode;
                if (m === 'beep') tone(880, 0.12, 'square', 0.06);
                else if (m === 'click') tone(150, 0.05, 'square', 0.1);
                else if (m === 'soft') tone(440, 0.15, 'triangle', 0.05);
                else if (m === 'bell') { tone(1046.5, 0.5, 'sine', 0.12); tone(1568, 0.6, 'sine', 0.06, 0.02); }
                else if (m === 'chime') { tone(659.25, 0.35, 'sine', 0.1); tone(880, 0.5, 'sine', 0.1, 0.14); }
                else if (m === 'drop') {
                    // Su damlası: tizden alçağa kayan ses
                    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
                    osc.type = 'sine'; osc.connect(gain); gain.connect(audioCtx.destination);
                    const now = audioCtx.currentTime;
                    osc.frequency.setValueAtTime(1400, now);
                    osc.frequency.exponentialRampToValueAtTime(350, now + 0.14);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
                    osc.start(now); osc.stop(now + 0.22);
                }
                else if (m === 'bird') {
                    // Kuş trili: hızlı frekans değişimleri
                    for (let i = 0; i < 7; i++) tone(i % 2 === 0 ? 1900 : 2600, 0.07, 'sine', 0.05, i * 0.09);
                }
                else if (m === 'marimba') {
                    // Marimba: yumuşak, kısa vuruşlu notalar
                    const notes = [523.25, 659.25, 783.99, 1046.5];
                    const n = notes[Math.floor(Math.random() * notes.length)];
                    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
                    osc.type = 'triangle'; osc.connect(gain); gain.connect(audioCtx.destination);
                    const now = audioCtx.currentTime;
                    osc.frequency.setValueAtTime(n, now);
                    gain.gain.setValueAtTime(0.12, now);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
                    osc.start(now); osc.stop(now + 0.15);
                }
                else if (m === 'twinkle') {
                    // Yıldız pırıltısı: tizden inen iki notalı parıltı
                    tone(1567.98, 0.12, 'sine', 0.06);
                    tone(1046.5, 0.2, 'sine', 0.06, 0.08);
                }
                else if (m === 'rain') {
                    // Yağmur: hızlı ve yumuşak tiz damlalar
                    for (let i = 0; i < 5; i++) tone(1800 - i * 120, 0.06, 'sine', 0.04, i * 0.055);
                }
                else if (m === 'zen') {
                    // Derin zil: uzun rezonanslı düşük ses + yumuşak oktav
                    tone(196, 1.1, 'sine', 0.14);
                    tone(392, 0.7, 'sine', 0.05, 0.01);
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        // ─── DUA GEÇİŞ / BİTİŞ SİNYALLERİ ───
        // Titreşim kapalıyken bile kullanıcı bir duanın bitip sıradakine geçtiğini
        // duyabilsin diye ses bilinçli olarak soundMode ayarından bağımsız çalınır.
        function playTransitionSound() {
            try {
                if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                // Yükselen iki nota: "sıradaki duaya geçildi"
                tone(659.25, 0.28, 'sine', 0.16);
                tone(987.77, 0.4, 'sine', 0.14, 0.16);
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }
        function playFinishSound() {
            try {
                if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                // Yükselen üçlü akor: "dua/liste tamamlandı"
                tone(523.25, 0.3, 'sine', 0.15);
                tone(659.25, 0.3, 'sine', 0.15, 0.16);
                tone(783.99, 0.55, 'sine', 0.16, 0.32);
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }


        // --- KRONOMETRE VE SÜRE MANTIĞI ---
        window.stopwatchInterval = null;
        window.stopwatchSeconds = 0;
        window.lastTapTime = 0;
        window.stopwatchItemId = null;       // kronometrenin bağlı olduğu dua id'si
        window.stopwatchTrackedCount = null; // sıfırlanma / yeni tur tespiti için son görülen sayaç

        // Yerel (cihaz) tarihi YYYY-MM-DD olarak verir.
        // toISOString UTC kullandığı için Türkiye saatinde (00:00-03:00 arası)
        // "Bugün" istatistiği bir gün önceyi gösteriyordu — bu fonksiyon bunu düzeltir.
        // Statistics use a local wall-clock boundary. Backups keep their civil date.
        function statsDayStart() {
            try {
                const value = localStorage.getItem('zikir_stats_day_start');
                if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return value;
            } catch (_) {}
            return '04:00';
        }

        function localTodayStr(when = new Date(), scope = 'stats') {
            const time = String(when.getHours()).padStart(2,'0') + ':' + String(when.getMinutes()).padStart(2,'0');
            const previous = scope !== 'calendar' && time < statsDayStart();
            // Subtract a calendar day, never a fixed number of elapsed hours across DST.
            return new Date(Date.UTC(when.getFullYear(), when.getMonth(), when.getDate() - Number(previous))).toISOString().slice(0,10);
        }

        function syncStatsDayStart() {
            const input = document.getElementById('statsDayStart');
            if (!input) return;
            input.value = statsDayStart();
            document.querySelectorAll('[data-day-start]').forEach(btn => {
                btn.setAttribute('aria-pressed', String(btn.dataset.dayStart === input.value));
            });
        }

        function setStatsDayStart(value) {
            if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
                try {
                    localStorage.setItem('zikir_stats_day_start', value);
                    hatirlaticilariGuncelle(true);
                } catch (_) { showToast(window.t('chart_labels').split('|').pop()); }
            }
            syncStatsDayStart();
        }

        function formatTime(totalSeconds) {
            const h = Math.floor(totalSeconds / 3600);
            const m = Math.floor((totalSeconds % 3600) / 60);
            const s = totalSeconds % 60;
            if (h > 0) {
                return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
            }
            return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        }

        function toggleStopwatch() {
            state.showStopwatch = document.getElementById('showStopwatchCheck').checked;
            updateStopwatchUI();
            save();
        }

        function updateStopwatchUI() {
            const show = !!state.showStopwatch;
            // Dua başına süre ölçümü:
            //  - Aktif dua değiştiyse (başka duaya geçildi) süre sıfırlanır.
            //  - Sayaç geriye gittiyse (sıfırlandı / hedeften sonra yeni tur başladı) süre sıfırlanır.
            const activeIt = Array.isArray(state.items) ? state.items[state.active || 0] : null;
            const activeId = activeIt ? String(activeIt.id || '') : '';
            const prevId = window.stopwatchItemId;
            if (activeId && prevId !== null && prevId !== undefined && activeId !== prevId) {
                // Farklı duaya geçildi → kronometreyi sıfırla
                stopStopwatch();
                window.stopwatchSeconds = 0;
                window.lastTapTime = Date.now(); // kullanıcı hâlâ aktif: eylemsizlik sayacı buradan başlar
            } else if (activeIt && window.stopwatchTrackedCount !== null && window.stopwatchTrackedCount !== undefined &&
                       activeIt.count < window.stopwatchTrackedCount) {
                // Sayaç sıfırlandı veya hedeften sonra 1'den başladı → yeni tur: süreyi sıfırla
                stopStopwatch();
                window.stopwatchSeconds = 0;
                window.lastTapTime = Date.now();
            }
            window.stopwatchItemId = activeId || null;
            window.stopwatchTrackedCount = activeIt ? activeIt.count : null;

            const t = formatTime(window.stopwatchSeconds || 0);
            // Klasik dua ekranı
            const display = document.getElementById('stopwatchDisplay');
            if (display) {
                display.style.display = show ? 'block' : 'none';
                display.textContent = t;
            }
            // Modern Sade Sayaç ekranı
            const mDisplay = document.getElementById('modernStopwatchDisplay');
            if (mDisplay) {
                mDisplay.style.display = show ? 'block' : 'none';
                mDisplay.textContent = '⏱ ' + t;
            }
        }

        // ─── LİSTE TAMAMLAMA İSTATİSTİĞİ (Genel İstatistik ekranı için) ───
        // state.listCompletionStats = { listeId: { 'YYYY-AA-GG': tamamlamaAdedi } }
        // state.listTimeStats      = { listeId: { 'YYYY-AA-GG': saniye } }
        function listeTamamlamaEkle(listId, today = localTodayStr()) {
            try {
                if (!listId || listId === 'list_sayac' || listId === 'list_default') return;
                const lst = (state.lists || []).find(l => l && l.id === listId)
                    || (state.selectedSharedList && state.selectedSharedList.id === listId ? state.selectedSharedList : null);
                if (!lst || lst.autoSingleList) return; // geçici tekli listeler sayılmaz
                if (!state.listCompletionStats || typeof state.listCompletionStats !== 'object') state.listCompletionStats = {};
                if (!state.listCompletionStats[listId] || typeof state.listCompletionStats[listId] !== 'object') state.listCompletionStats[listId] = {};
                state.listCompletionStats[listId][today] = (state.listCompletionStats[listId][today] || 0) + 1;
                // Liste bugün tamamlandı → bugüne planlı hatırlatıcıyı iptal etmek için
                // bildirimler hemen yeniden değerlendirilir (uygulama açık, dokunuyor)
                hatirlaticilariGuncelle(true);
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        function stopStopwatch() {
            if (window.stopwatchInterval) {
                clearInterval(window.stopwatchInterval);
                window.stopwatchInterval = null;
            }
        }

        // ─── UYGULAMADA GEÇEN VAKİT SAYACI (her zaman açık) ───
        // Uygulama ön plandayken saniye saniye işlenir; kronometre açılsın ya da
        // açılmasın "Bugün / Dün / Bu Ay / Toplam" vakit kartları gerçek kullanımı gösterir.
        // Eski davranışta süre yalnızca kronometre dolarken sayıyordu, bu yüzden çoğu
        // kullanıcıda "00:00" kalıyordu.
        let _vakitTickSayac = 0;
        setInterval(() => {
            try {
                if (document.visibilityState !== 'visible') return;
                const today = localTodayStr();
                if (!state.timeStats || typeof state.timeStats !== 'object') state.timeStats = {};
                state.timeStats[today] = (state.timeStats[today] || 0) + 1;
                state.timeStats['total'] = (state.timeStats['total'] || 0) + 1;
                // Aktif listenin vakit istatistiği — Genel İstatistik ekranında liste bazlı gösterilir
                if (state.activeListId) {
                    if (!state.listTimeStats || typeof state.listTimeStats !== 'object') state.listTimeStats = {};
                    if (!state.listTimeStats[state.activeListId] || typeof state.listTimeStats[state.activeListId] !== 'object') state.listTimeStats[state.activeListId] = {};
                    state.listTimeStats[state.activeListId][today] = (state.listTimeStats[state.activeListId][today] || 0) + 1;
                }
                // Her ~60 saniyede bir sessizce kaydet (arka plana geçişte zaten flush var)
                if (++_vakitTickSayac % 60 === 0) save(false);
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }, 1000);

        window.resetStopwatch = function() {
            stopStopwatch();
            window.stopwatchSeconds = 0;
            window.lastTapTime = Date.now();
            window.stopwatchItemId = null;
            window.stopwatchTrackedCount = null;
            updateStopwatchUI();
        };

        function startOrUpdateStopwatch() {
            const now = Date.now();
            window.lastTapTime = now;

            if (!window.stopwatchInterval) {
                window.stopwatchInterval = setInterval(() => {
                    const currentTime = Date.now();
                    // 30 saniye boyunca tıklanmazsa veya hedef dolduysa eylemsizlik varsay
                    const it = state.items[state.active];
                    const isGoalReached = (it && it.goal > 0 && it.count >= it.goal);
                    
                    if (currentTime - window.lastTapTime > 30000 || isGoalReached) {
                        clearInterval(window.stopwatchInterval);
                        window.stopwatchInterval = null;
                        if (isGoalReached) {
                            // save on goal reached
                            save();
                        }
                    } else {
                        window.stopwatchSeconds++;
                        updateStopwatchUI();
                        // Günlük vakit sayacı artık her zaman açık olan global sayaçta;
                        // burada saymak çift sayım olurdu.

                        // Her 10 saniyede bir arkaplanda save yap
                        if (window.stopwatchSeconds % 10 === 0) {
                            save(false);
                        }
                    }
                }, 1000);
            }
        }

        // ─── GÜVENLİK: DUALARI RAM'DEN TEMİZLEME (telefon elde değilken) ───
        // Kural: kutsal dualar telefonda kalmaz. Temizlik YALNIZCA telefon
        // bırakıldığında tetiklenir — telefon eldeyken/ekran açıkken asla:
        //  - Uygulama arka plana geçerse / ekran kapanırsa (telefon çaldı, kilitlendi): hemen
        //  - Ekran açıkken telefon düz zeminde yatıyorsa (deviceorientation): 3 sn hareketsizlik sonrası
        // Kaldığı yer YALNIZCA ID + liste + sayaç olarak kaydedilir ve tüm dua
        // metinleri RAM'den silinir. Tekrar dokunulduğunda GitHub'dan geri yüklenir.
        const PRAYER_IDLE_CLEAR_MS = 3000; // düz zeminde 3 saniye hareketsizlik (istediğiniz gibi ayarlayın)
        let prayerIdleCheckTimer = null;
        let prayersPurged = false;

        function purgePrayersFromMemory() {
            const opts = arguments[0];
            // Temizlikten önce bekleyen kişisel dua yazmasını hemen başlat: liste istek
            // gövdesine alınıp Drive'a gider; RAM'den silinse bile yükleme tamamlanır.
            // (Aksi hâlde ekran kilitlenince kaydedilmemiş dua kaybolur.)
            if (typeof _drivePrivDirty !== 'undefined' && _drivePrivDirty && typeof drivePushPrivatePrayers === 'function') {
                if (_drivePrivPushTimer) { clearTimeout(_drivePrivPushTimer); _drivePrivPushTimer = null; }
                try { drivePushPrivatePrayers().catch(() => {}); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            }
            window._prayerMemoryGeneration = (window._prayerMemoryGeneration || 0) + 1;
            if (typeof resetPrivAudioFormState === 'function') resetPrivAudioFormState(null);
            if (typeof feedbackResimKaldir === 'function') feedbackResimKaldir();
            window._kuranIstendi = false;
            window._kuranTalepPromise = null;
            if (window.clearTvListening) window.clearTvListening();
            if (typeof stopUserAudioRecording === 'function') {
                try { stopUserAudioRecording(true); } catch (_) {}
            }
            const keepVoice = Boolean(opts && opts.keepVoiceListening && !document.hidden && typeof isVoiceListeningActive === 'function' && isVoiceListeningActive());
            if (keepVoice) {
                if (typeof snapshotVoiceHashedTargets === 'function') {
                    try { snapshotVoiceHashedTargets(); } catch (_) {}
                }
            } else if (typeof stopVoiceListening === 'function') {
                try { stopVoiceListening(); } catch (_) {}
            }
            if (typeof _voiceCustomPhrase !== 'undefined') _voiceCustomPhrase = '';
            // 🎧 Ayar açıkken (varsayılan) hafıza temizlenirken tilavet de durdurulur:
            // ses baytları RAM'den bırakılır, telefon bırakıldığında ses susar.
            if (state.purgeStopsAudio !== false && typeof stopDuaAudio === 'function') {
                try { stopDuaAudio(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                if (typeof clearUserAudioRamCache === 'function') {
                    try { clearUserAudioRamCache(); } catch (_) {}
                }
            } else if (typeof clearUserAudioRamCache === 'function') {
                const activePlayingUser = (typeof duaAudioEl !== 'undefined' && duaAudioEl && !duaAudioEl.paused && String(duaAudioKey || '').startsWith('user|') && typeof duaAudioActiveItemKey === 'string') ? duaAudioActiveItemKey : '';
                try { clearUserAudioRamCache({ keepItemKey: activePlayingUser }); } catch (_) {}
            }
            // Önce kaldığı yeri kaydet (sadece ID + liste + sayaç; metin asla telefona yazılmaz)
            try { syncStateBackToActiveList(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try { save(true); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            try { if (window.resetStopwatch) window.resetStopwatch(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            // Tüm dua metinlerini/anlamlarını/Arapçalarını RAM'den sil
            const strip = (arr) => {
                (Array.isArray(arr) ? arr : []).forEach(it => {
                    if (it && typeof it === 'object') {
                        it.text = ''; it.meaning = ''; it.arabic = ''; it.source = '';
                        it.name = ''; it.title = '';
                        delete it.meanings; delete it.names; delete it.texts;
                        delete it.arapca; delete it.kaynak; delete it.description;
                    }
                });
            };
            try {
                (state.lists || []).forEach(l => { strip(l.items); l.name = ''; delete l.names; delete l.copiedFromSharedListName; });
                strip(state.items);
                strip(prayerPool);
                (sharedLists || []).forEach(l => { strip(l.items); l.name = ''; delete l.names; delete l.copiedFromSharedListName; });
                strip(state.customDepotPrayers);
                strip(window.cachedPrivatePrayers);
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            // Görünmeyen liste kartları da adları metin ve HTML özniteliklerinde tutar.
            ['listPreviewContent', 'listPreviewTitle', 'depotRows', 'prayerPickerRows', 'listEditorRows',
                'listManagerRows', 'listRows', 'listEditorTitle', 'genelIstatistikRows',
                'statsCardsContainer', 'statsSheetTitle', 'statsDetailBody', 'goalInputMsg',
                'tertipKnownGrid', 'tertipStepsContainer', 'tertipMatrixContainer', 'tertipPrayerNote', 'tertipKnownSummary'].forEach(id => {
                const container = document.getElementById(id);
                if (container) container.replaceChildren();
            });
            document.getElementById('statsSheet')?.classList?.remove('open');
            document.getElementById('drivePreviewApplyBtn')?.closest('.auth-overlay')?.remove();
            if (document.getElementById('listPreviewModal')?.style?.display === 'flex') closeListPreview();
            if (document.getElementById('goalInputModal')?.style?.display === 'flex') closeGoalInput();
            const meaning = document.getElementById('meaningOverlay');
            if (meaning) {
                meaning.remove();
                document.getElementById('flipCard')?.classList.remove('flipped');
            }
            if (window._privLocalOps instanceof Map) {
                window._privLocalOps.forEach((op, id) => {
                    if (op.op === 'set') window._privLocalOps.delete(id);
                });
            }
            // A stripped private cache must never be uploaded over the cloud original.
            window.cachedPrivatePrayers = [];
            state.customDepotPrayers = [];
            window._privCacheLoaded = false;
            window._lastPrivateFetchAt = 0;
            if (typeof _drivePrivDirty !== 'undefined') _drivePrivDirty = false;
            if (typeof _driveLocalRecord !== 'undefined') _driveLocalRecord = null;
            if (state.selectedSharedList) { strip(state.selectedSharedList.items); state.selectedSharedList.name = ''; delete state.selectedSharedList.names; }
            ['duaText', 'duaTitleReader'].forEach(id => {
                const el = document.getElementById(id);
                if (el) { el.textContent = ''; delete el._renderKey; delete el._fitKey; }
            });
            document.querySelectorAll('input[type="text"], input:not([type]), textarea').forEach(el => { el.value = ''; });
            window._lastBackupJson = '';
            window._serverSharedLists = null;
            window.LEGACY_ID_MAP = {};
            window.CONGRATS_TEXT = '';
            // Kur'an öğeleri havuzdaki AYNI nesneleri paylaştığı için onların da
            // metni silindi. Geriye gizli bir kopya BIRAKILMAZ (gizlilik kuralı):
            // eldeki veri unutulur ve telefon yeniden ele alındığında dualar2.json
            // baştan indirilir.
            window._kuranVeri = null;
            window._kuranIsaret = null;
            window._kuranYuklendi = false;
            updateQuranMemoryIndicator();
            prayersPurged = true;
            updateUI();
            // TV kaldığı ayete kendiliğinden döner; "temizlendi" uyarısı gösterilmez.
            if (!window.__ZIKIRMATIK_IS_TV__) showToast(window.t ? window.t('prayer_memory_cleared') : 'Dua metinleri hafızadan temizlendi. İlerlemeniz korundu.', 5000);
        }

        async function refreshPrayersFromGitHub() {
            const memoryGeneration = window._prayerMemoryGeneration || 0;
            const { data, fetchedOk } = await fetchPublicPrayersWithDriveCache();
            if (memoryGeneration !== (window._prayerMemoryGeneration || 0) || document.hidden) return false;
            if (!fetchedOk || !data) return false;
            if (Array.isArray(data.items) && data.items.length > 0) {
                prayerPool = data.items;
            } else if (Array.isArray(data.lists)) {
                prayerPool = data.lists.flatMap(lst => lst.items || []);
            } else if (Array.isArray(data)) {
                prayerPool = data;
            } else {
                prayerPool = [];
            }
            window._serverSharedLists = (data && Array.isArray(data.lists)) ? data.lists : null;
            // 📖 Kur'an-ı Kerim ayrı dosyadan gelir. Bu tazeleme, telefon bırakılıp
            // yeniden alındığında da çalıştığı için (hafıza temizliğinden sonra)
            // Kur'an verisi buradan yeniden indirilir; aksi hâlde Kur'an bölümü
            // yalnızca Dua Deposu açılınca geri gelirdi.
            if (!window._kuranYuklendi && !window._kuranYukleniyor && typeof kuranVerisiniYukle === 'function') {
                kuranVerisiniYukle().catch(() => { });
            }
            if (typeof driveIsConnected === 'function' && driveIsConnected() && typeof _userAudioDriveLoaded !== 'undefined' && !_userAudioDriveLoaded && typeof refreshUserAudioDriveIndex === 'function') {
                refreshUserAudioDriveIndex().catch(() => { });
            }
            // ── İLERLEME KORUMASI (baştan başlama düzeltmesi) ──
            // Aşağıda listeler/bulut listeleri yeniden kurulurken (buildSharedListsFromServer
            // her öğeyi count:0 ile yeniden yaratır, transferProgress ise eski kopya
            // yoksa hiçbir şey aktarmaz) aktif listenin konumu ve sayaçları SIFIRLANIYORDU.
            // Bu yüzden restore başlamadan önce aktif listenin anlık görüntüsü alınır
            // ve sonunda geri yazılır.
            const _restoreSnapshot = (() => {
                try {
                    syncStateBackToActiveList();
                    const list = getActiveList();
                    if (!list) return null;
                    return {
                        id: String(list.id || ''),
                        active: Math.max(0, Number(list.active) || 0),
                        counts: new Map((Array.isArray(list.items) ? list.items : [])
                            .map(it => [String((it && (it.prayerId || it.id)) || ''), Math.max(0, Number(it && it.count) || 0)]))
                    };
                } catch (_) { return null; }
            })();
            const oldSharedLists = Array.isArray(sharedLists) ? sharedLists : [];
            // Şablon (bulut) listeleri kişisel listeden ayrılır; istatistikleri
            // devralınır ve sharedLists yeniden kurulduktan sonra geri yazılır.
            const tasinanIstatistik = removeServerListsFromPersonal();
            window.LEGACY_ID_MAP = (data && data.legacyMap) || {};
            window.CONGRATS_TEXT = (data && data.congratsText) || '';
            // Dua metinlerini kayıtlı listelere geri uygula (ID + legacyMap bazlı)
            if (prayerPool.length > 0 && Array.isArray(state.lists)) {
                const poolMap = new Map(prayerPool.map(p => [String(p.id), p]));
                const legacyMap = window.LEGACY_ID_MAP || {};
                state.lists.forEach(list => {
                    if (!Array.isArray(list.items)) return;
                    list.items.forEach(it => {
                        const legacyRef = String(legacyMap[String(it.prayerId || it.id || '')] || '');
                        const fresh = poolMap.get(String(it.id))
                            || poolMap.get(String(it.prayerId || ''))
                            || (legacyRef ? (poolMap.get(legacyRef) || prayerPool.find(p => String(p.name || '').toLowerCase().trim() === legacyRef.toLowerCase().trim())) : null);
                        if (fresh) {
                            if (!it.prayerId || legacyMap[String(it.prayerId)]) {
                                it.prayerId = String(fresh.id || it.prayerId);
                            }
                            it.name = fresh.name || it.name;
                            if (fresh.text !== undefined) it.text = fresh.text;
                            if (fresh.meaning !== undefined) it.meaning = fresh.meaning;
                            if (fresh.arabic !== undefined) it.arabic = fresh.arabic;
                            if (fresh.source !== undefined) it.source = fresh.source;
                            if (fresh.names) it.names = fresh.names;
                            if (fresh.texts) it.texts = fresh.texts;
                            if (fresh.meanings) it.meanings = fresh.meanings;
                        }
                    });
                });
            }
            sharedLists = buildSharedListsFromServer(window._serverSharedLists, prayerPool);
            if (typeof refreshPersonalTemplateLinks === "function") {
                refreshPersonalTemplateLinks(sharedLists);
            }
            if (oldSharedLists.length > 0 && Array.isArray(sharedLists)) {
                sharedLists.forEach(newSl => {
                    const oldSl = oldSharedLists.find(l => l && l.id === newSl.id);
                    if (!oldSl) return;
                    if (oldSl.active !== undefined) newSl.active = oldSl.active;
                    newSl.stats = mergeMax(newSl.stats || {}, oldSl.stats || {});
                    newSl.itemStats = itemStatsBirlestir(newSl.itemStats || {}, oldSl.itemStats || {});
                    if (Array.isArray(oldSl.items) && Array.isArray(newSl.items)) {
                        const oldMap = new Map(oldSl.items.map(it => [String(it.prayerId || it.id), it]));
                        newSl.items.forEach(newIt => {
                            const match = oldMap.get(String(newIt.prayerId || newIt.id));
                            if (match) newIt.count = Math.max(Number(newIt.count) || 0, Number(match.count) || 0);
                        });
                    }
                });
            }
            // Kaldırılan şablon listelerinin istatistikleri yeni listeye geri yazılır.
            tasinanIstatistikleriGeriYaz(tasinanIstatistik);
            // Kasa: düşen her istatistik buradan geri gelir.
            statsVaultUygula();
            const transferProgress = (oldL, newL) => {
                if (!oldL || !newL) return;
                if (oldL.active !== undefined) newL.active = oldL.active;
                if (oldL.stats) newL.stats = { ...oldL.stats };
                if (oldL.itemStats) newL.itemStats = { ...oldL.itemStats };
                if (Array.isArray(oldL.items) && Array.isArray(newL.items)) {
                    newL.items.forEach(newIt => {
                        const oldIt = oldL.items.find(o => (o.prayerId || o.id) === (newIt.prayerId || newIt.id));
                        if (oldIt && oldIt.count !== undefined) newIt.count = oldIt.count;
                    });
                }
            };

            if (state.activeListId && state.activeListId.startsWith('cloud_')) {
                const newActive = sharedLists.find(l => l.id === state.activeListId);
                if (newActive) {
                    newActive.virtualSharedList = true;
                    transferProgress(state.selectedSharedList, newActive);
                    state.selectedSharedList = newActive;
                }
            } else if (state.selectedSharedList) {
                const newActive = sharedLists.find(l => l.id === state.selectedSharedList.id);
                if (newActive) {
                    transferProgress(state.selectedSharedList, newActive);
                    state.selectedSharedList = newActive;
                }
            }
            syncActiveListIntoState();
            // Yeniden kurulan aktif listede konumu ve sayaçları geri yaz:
            // restore sonrası kullanıcı KALDIĞI YERDEN devam eder (baştan başlamaz).
            if (_restoreSnapshot) {
                try {
                    const cur = getActiveList();
                    if (cur && String(cur.id || '') === _restoreSnapshot.id) {
                        const maxIdx = Math.max(0, (Array.isArray(cur.items) ? cur.items.length : 1) - 1);
                        cur.active = Math.min(_restoreSnapshot.active, maxIdx);
                        (Array.isArray(cur.items) ? cur.items : []).forEach(it => {
                            const k = String((it && (it.prayerId || it.id)) || '');
                            if (_restoreSnapshot.counts.has(k)) {
                                it.count = Math.max(Number(it.count) || 0, _restoreSnapshot.counts.get(k));
                            }
                        });
                        syncActiveListIntoState();
                    }
                } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            }
            // Kullanıcının kendi özel dualarını da geri çek (giriş yapmışsa)
            if (typeof fetchPrivatePrayersFromDrive === 'function') {
                fetchPrivatePrayersFromDrive().catch(() => { });
            }
            prayersPurged = false;
            if (typeof clearVoiceHashedTargets === 'function') clearVoiceHashedTargets();
            if (typeof renderDepotByCategory === 'function') renderDepotByCategory();
            if (typeof renderListManager === 'function') renderListManager();
            if (typeof renderListEditorRows === 'function' && typeof _editingListId !== 'undefined' && _editingListId) renderListEditorRows(_editingListId);
            if (document.getElementById('genelIstatistikModal')?.style.display === 'flex') openGenelIstatistik();
            if (document.getElementById('namazTertipModal')?.style.display === 'flex') renderNamazTertipModal();
            applyTheme(); syncInputs(); applyViewSettingsToCSS(); applyReaderMode(); updateUI();
            if (state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
            if (!window.__ZIKIRMATIK_IS_TV__) showToast('Dualar yeniden yüklendi 🌿');
            return true;
        }

        // ─── KUR'AN-I KERİM (AYRI DOSYA: dualar2.json) ──────────────────────────
        // dualar.json'a DOKUNULMAZ: Kur'an kendi dosyasından gelir ve arka planda
        // havuza eklenir. Ağdan gelir, YALNIZCA RAM'de tutulur — kutsal kelime
        // telefona yazılmaz (gizlilik ilkesi). Kaynaklar SIRALI denenir: ilk cevap
        // veren kaynak yeterlidir.
        //
        // 🔄 SÜRÜM AKIŞI (dualar.json ile aynı mantık):
        //   1) Kullanıcının KENDİ Google Drive'ında zikirmatik_kuran_cache.json okunur.
        //   2) Uzak sürüm YALNIZCA ilk baytlar okunarak öğrenilir (3 MB indirilmez).
        //   3) Uzak sürüm ilerlemediyse HİÇ indirme yapılmaz; Drive kopyası kullanılır.
        //   4) Sürüm ilerlediyse dosya indirilir ve kullanıcının Drive'ına yazılır.
        const KURAN_CACHE_FILE = 'zikirmatik_kuran_cache.json';

        // Uzak sürümü ucuz yolla öğrenir: dosyanın yalnızca ilk 200 karakteri okunur
        // Uzak sürümü ucuz yolla öğrenir: dosyanın yalnızca ilk 200 karakteri okunur
        // (dualar2.json'da ilk alan "version"). getReader ile ilk yığın okunup istek hemen iptal edilir.
        async function kuranUzakSurumu(url) {
            try {
                const bustUrl = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 4000);
                // NOT: "Range" başlığı cross-origin isteklerde GitHub/CDN'lerde CORS preflight hatası verir.
                // Bu yüzden Range başlığı olmadan normal GET yapılır; getReader ile ilk 200 karakter okunup akış hemen cancel edilir.
                const yanit = await fetch(bustUrl, { cache: 'no-store', signal: controller.signal });
                clearTimeout(timeoutId);
                if (!yanit.ok || !yanit.body) return null;
                const okuyucu = yanit.body.getReader();
                const cozucu = new TextDecoder();
                let parca = '';
                try {
                    while (parca.length < 200) {
                        const adim = await okuyucu.read();
                        if (adim.done) break;
                        parca += cozucu.decode(adim.value, { stream: true });
                    }
                } finally {
                    try { await okuyucu.cancel(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                const eslesme = /"version"\s*:\s*(\d+)/.exec(parca);
                return eslesme ? Number(eslesme[1]) : null;
            } catch (_) { return null; }
        }

        // Dosyayı tam indirir (yalnızca sürüm değiştiğinde çağrılır).
        async function kuranTamIndir(urls) {
            for (const url of urls) {
                const bustUrl = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
                try {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 12000);
                    const yanit = await fetch(bustUrl, { cache: 'no-store', signal: controller.signal });
                    clearTimeout(timeoutId);
                    if (yanit.ok) {
                        const aday = await yanit.json();
                        if (aday && Array.isArray(aday.items) && aday.items.length > 0) {
                            if (typeof verifyDuaDatasetSignature === 'function' && !(await verifyDuaDatasetSignature(aday))) {
                                if (typeof window !== 'undefined' && window.__debugWarn) window.__debugWarn("[Kur'an] İmza doğrulamasından geçemedi:", url);
                            } else {
                                return aday;
                            }
                        }
                    }
                } catch (_) { /* sıradaki aynaya geç */ }

                if (window.Capacitor?.Plugins?.CapacitorHttp) {
                    try {
                        const nativeRes = await Promise.race([
                            window.Capacitor.Plugins.CapacitorHttp.get({ url: bustUrl }),
                            new Promise((_, reject) => setTimeout(() => reject(new Error('Zaman aşımı')), 12000))
                        ]);
                        if (nativeRes?.status === 200 && nativeRes.data) {
                            const aday = typeof nativeRes.data === 'string' ? JSON.parse(nativeRes.data) : nativeRes.data;
                            if (aday && Array.isArray(aday.items) && aday.items.length > 0) {
                                if (typeof verifyDuaDatasetSignature === 'function' && !(await verifyDuaDatasetSignature(aday))) {
                                    if (typeof window !== 'undefined' && window.__debugWarn) window.__debugWarn("[Kur'an] İmza doğrulamasından geçemedi:", url);
                                } else {
                                    return aday;
                                }
                            }
                        }
                    } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
            }
            return null;
        }

        function remindWuduForList(list) {
            if (!list || !(list.lazyKuran || (list.items || []).some(it => /^k(?:d)?\d+$/.test(String(it.prayerId || it.id || ''))))) return;
            showWuduReminder();
        }

        function showWuduReminder() {
            showToast('📖 ' + (window.t ? window.t('wudu_reminder') : 'Kur’an-ı Kerim ve namaz surelerini okumadan önce abdestli olmayı unutmayınız.'), 7000);
        }

        async function ensureKuranTemplateReady(id) {
            const template = (sharedLists || []).find(l => l.id === id);
            remindWuduForList(template);
            if (!template?.lazyKuran) return true;
            await requestKuranSection(false);
            if (!window._kuranYuklendi) {
                showToast('Kur\u2019an verisi y\u00fcklenemedi. Ba\u011flant\u0131n\u0131z\u0131 kontrol edip tekrar deneyiniz.', 5000);
                return false;
            }
            return true;
        }

        function requestKuranSection(remind = true) {
            if (!window._kuranIstendi) {
                window._kuranIstendi = true;
                if (remind) showWuduReminder();
            }
            if (!window._kuranYuklendi && !window._kuranYukleniyor) {
                window._kuranTalepPromise = kuranVerisiniYukle().catch(() => false);
            }
            return window._kuranTalepPromise || Promise.resolve(!!window._kuranYuklendi);
        }

        async function kuranVerisiniYukle() {
            if (!window._kuranIstendi || window._kuranYuklendi || window._kuranYukleniyor) return false;
            const memoryGeneration = window._prayerMemoryGeneration || 0;
            const defaultKuranSources = [
                "https://raw.githubusercontent.com/garipzeka/dualar/main/dualar2.json",
                "https://cdn.jsdelivr.net/gh/garipzeka/dualar@main/dualar2.json",
                "https://dualar.garipzeka.workers.dev/dualar2.json",
                "https://codeberg.org/garipzeka/dualar/raw/branch/main/dualar2.json"
            ];
            const rawKuran = (Array.isArray(window.KURAN_SOURCES) && window.KURAN_SOURCES.length > 0) ? window.KURAN_SOURCES : defaultKuranSources;
            const urls = rawKuran.filter(u => typeof u === 'string' && (/^https?:\/\//i.test(u) || u.endsWith('.json')));
            if (urls.length === 0) return false;
            window._kuranYukleniyor = true;
            try {
                const driveVar = typeof driveIsConnected === 'function' && driveIsConnected()
                    && typeof driveDownloadJson === 'function';

                // Sürüm kontrolü Drive okumasıyla eşzamanlı yürür.
                const uzakSurumPromise = (async () => {
                    if (!driveVar) return {surum: null, url: null};
                    for (const url of urls) {
                        const surum = await kuranUzakSurumu(url);
                        if (surum !== null) return {surum, url};
                    }
                    return {surum: null, url: null};
                })();
                // 1) Kullanıcının kendi Google Drive önbelleği
                let onbellek = null;
                let onbellekSurum = -1;
                if (driveVar) {
                    try {
                        const jsonStr = await driveDownloadJson(KURAN_CACHE_FILE);
                        if (jsonStr) {
                            const aday = JSON.parse(jsonStr);
                            if (aday && Array.isArray(aday.items) && aday.items.length > 0) {
                                onbellek = aday;
                                onbellekSurum = Number(aday.version) || 0;
                                window.__debugLog && window.__debugLog(`[Kur'an] Drive önbelleği okundu (v${onbellekSurum}).`);
                            }
                        }
                    } catch (e) { window.__debugWarn && window.__debugWarn("[Kur'an] Drive önbelleği okunamadı:", e); }
                }

                // Drive yoksa ayrı sürüm isteği gerekmez; tam dosya doğrudan indirilir.
                const uzak = await uzakSurumPromise;
                const uzakSurum = uzak.surum;
                const uzakUrl = uzak.url;
                window.__debugLog && window.__debugLog(`[Kur'an] Sürüm durumu — Drive: ${onbellekSurum}, uzak: ${uzakSurum === null ? 'bilinmiyor' : uzakSurum}`);

                let veri = null;
                if (onbellek) sanitizeDuaDataset(onbellek);
                if (onbellek && (uzakSurum === null || uzakSurum <= onbellekSurum)) {
                    // 3) Sürüm ilerlemedi → indirme yok, Drive kopyası kullanılır
                    veri = onbellek;
                } else {
                    const sirali = uzakUrl ? [uzakUrl].concat(urls.filter(u => u !== uzakUrl)) : urls;
                    veri = await kuranTamIndir(sirali);
                    if (!veri) veri = onbellek;
                    if (veri && veri !== onbellek) sanitizeDuaDataset(veri);
                    // 4) Yeni sürümü kullanıcının Drive'ına yaz (arka planda)
                    if (veri && veri !== onbellek && driveVar && typeof driveUploadJson === 'function') {
                        driveUploadJson(KURAN_CACHE_FILE, JSON.stringify(veri))
                            .then(() => window.__debugLog && window.__debugLog(`[Kur'an] Drive önbelleği v${Number(veri.version) || 0} olarak güncellendi.`))
                            .catch((e) => window.__debugWarn && window.__debugWarn("[Kur'an] Drive'a yazılamadı:", e));
                    }
                }
                if (!veri) {
                    // Başarısız olduysa kısa süre sonra tekrar dene
                    setTimeout(() => {
                        if (!window._kuranYuklendi && typeof kuranVerisiniYukle === 'function') {
                            kuranVerisiniYukle().catch(() => {});
                        }
                    }, 6000);
                    return false;
                }

                if (memoryGeneration !== (window._prayerMemoryGeneration || 0) || document.hidden) return false;
                if (Array.isArray(veri.items)) {
                    veri.items.forEach(p => {
                        if (p && p.id && String(p.id).startsWith('kd')) {
                            p.tur = 'sureler';
                        }
                    });
                }
                // Havuza ekle: mevcut dualar AYNEN korunur, id çakışması olmaz.
                const mevcutIdler = new Set((prayerPool || []).map(p => String(p && p.id)));
                const eklenecek = veri.items.filter(p => p && p.id && !mevcutIdler.has(String(p.id)));
                window._kuranVeri = veri;
                window._kuranIsaret = null;   // yeniden uygulanacak
                kuranHavuzunuUygula();
                if (typeof buildSharedListsFromServer === 'function') {
                    sharedLists = buildSharedListsFromServer(window._serverSharedLists, prayerPool);
                    if (typeof refreshPersonalTemplateLinks === "function") {
                        refreshPersonalTemplateLinks(sharedLists);
                    }
                }
                window._kuranYuklendi = true;
                updateQuranMemoryIndicator();
                if (window.tvKuranHazir) window.tvKuranHazir();
                window._loadedKuranVersion = Number(veri.version) || 0;
                if (typeof renderListManager === 'function') renderListManager();
                if (typeof _editingListId !== 'undefined' && _editingListId && typeof renderListEditorRows === 'function') {
                    renderListEditorRows(_editingListId);
                }
                window.__debugLog && window.__debugLog(`[Kur'an] ${eklenecek.length} sure eklendi (dualar2.json v${veri.version}).`);
                if (typeof populateTypeFilters === 'function') populateTypeFilters();
                if (typeof renderDepotByCategory === 'function') renderDepotByCategory();
                if (typeof updateUI === 'function') updateUI();
                return true;
            } catch (e) {
                window.__debugWarn && window.__debugWarn("[Kur'an] Veri yüklenemedi:", e);
                setTimeout(() => {
                    if (!window._kuranYuklendi && typeof kuranVerisiniYukle === 'function') {
                        kuranVerisiniYukle().catch(() => {});
                    }
                }, 6000);
                return false;
            } finally {
                window._kuranYukleniyor = false;
            }
        }

        window.addEventListener('online', () => {
            if (!window._kuranYuklendi && typeof kuranVerisiniYukle === 'function') {
                kuranVerisiniYukle().catch(() => {});
            }
        });

        function restorePrayersIfPurged() {
            if (!prayersPurged || document.hidden) return;
            refreshPrayersFromGitHub().catch(() => { });
        }

        // ── TELEFON ELE ALININCA OTOMATİK GERİ YÜKLEME ──
        // Dualar temizlendikten sonra telefon ele alındığında sensörler bunu anlar
        // ve dualar hiçbir tuşa basmadan ağdan kendiliğinden geri yüklenir.
        // (Sensör sinyali saniyede çok kez gelir; 500 ms debounce + 3 sn
        // başarısız-deneme soğuması ile ağ rahatsız edilmez.)
        let pickupRestoreTimer = null;
        let lastPickupRestoreAttempt = 0;
        function schedulePickupRestore() {
            if (!prayersPurged || document.hidden) return;
            if (pickupRestoreTimer) return;
            pickupRestoreTimer = setTimeout(() => {
                pickupRestoreTimer = null;
                if (!prayersPurged || document.hidden) return;
                if (isDevicePutDown()) return; // hâlâ bırakılmış/arka planda (sensör titremesi)
                if (Date.now() - lastPickupRestoreAttempt < 3000) return;
                lastPickupRestoreAttempt = Date.now();
                refreshPrayersFromGitHub().catch(() => { });
            }, 500);
        }

        // Telefon "elde değil" mi? (iki sinyal:
        //  1) Ekran kapalı / uygulama arka planda
        //  2) Cihaz düz zemine bırakılmış — ekran yukarı (beta≈0) VEYA ekran aşağı (beta≈±180),
        //     yana eğik değil (gamma küçük) ve bu konumda bir süre sabit kalmış.
        //     DİKKAT: Telefon elde dik tutulduğunda beta≈±90 olur; bu asla "bırakıldı" sayılmaz.
        let lastDeviceBeta = null, lastDeviceGamma = null;
        let deviceFlatSince = null; // telefonun düz zeminde kalmaya başladığı an
        try {
            window.addEventListener('deviceorientation', (e) => {
                if (window.__ZIKIRMATIK_IS_TV__) return;
                if (e && typeof e.beta === 'number' && typeof e.gamma === 'number') {
                    lastDeviceBeta = e.beta; lastDeviceGamma = e.gamma;
                    const b = Math.abs(e.beta), g = Math.abs(e.gamma);
                    const flat = (b <= 25 || b >= 155) && g <= 30;
                    deviceFlatSince = flat ? (deviceFlatSince || Date.now()) : null;
                    if (!flat) {
                        // TELEFON ELE ALINDI (sensör sinyali):
                        // 1) Bekleyen temizlik geri sayımı varsa iptal et — kullanıcı geri geldi.
                        if (purgeScheduled) cancelPendingPurge();
                        // 2) Temizlenmiş duaları hiçbir tuşa basmadan kendiliğinden geri yükle.
                        schedulePickupRestore();
                    }
                }
            }, { passive: true });
        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        function isDevicePutDown() {
            if (document.hidden) return true;
            if (deviceFlatSince === null) return false; // sensör yok/izin yok ya da şu an telefonda değil
            return Date.now() - deviceFlatSince >= PRAYER_IDLE_CLEAR_MS;
        }

        // ── Onay bildirimi: temizlemeden önce 10 saniye iptal penceresi ──
        const PRAYER_PURGE_CANCEL_MS = 10000;
        let purgeScheduled = false;
        let purgeCountdownTimer = null;
        let purgeCountdownValue = 10;

        function showPurgeBanner() {
            const banner = document.getElementById('purgeConfirmBanner');
            const keepVoiceArgs = () => ({
                keepVoiceListening: !document.hidden && typeof isVoiceListeningActive === 'function' && isVoiceListeningActive()
            });
            if (!banner) { purgePrayersFromMemory(keepVoiceArgs()); return; } // eleman yoksa doğrudan temizle
            banner.style.display = 'block';
            purgeCountdownValue = Math.round(PRAYER_PURGE_CANCEL_MS / 1000);
            const countEl = document.getElementById('purgeCountdown');
            if (countEl) countEl.textContent = String(purgeCountdownValue);
            clearInterval(purgeCountdownTimer);
            purgeCountdownTimer = setInterval(() => {
                purgeCountdownValue--;
                if (countEl) countEl.textContent = String(Math.max(0, purgeCountdownValue));
                if (purgeCountdownValue <= 0) {
                    clearInterval(purgeCountdownTimer);
                    purgeCountdownTimer = null;
                    hidePurgeBanner();
                    purgeScheduled = false;
                    purgePrayersFromMemory(keepVoiceArgs());
                }
            }, 1000);
        }

        function hidePurgeBanner() {
            if (purgeCountdownTimer) { clearInterval(purgeCountdownTimer); purgeCountdownTimer = null; }
            const banner = document.getElementById('purgeConfirmBanner');
            if (banner) banner.style.display = 'none';
        }

        function schedulePrayerPurge() {
            if (prayersPurged || purgeScheduled) return;
            if (!window.lastTapTime && !(typeof isVoiceListeningActive === 'function' && isVoiceListeningActive())) return; // henüz zikir başlamadı
            purgeScheduled = true;
            showPurgeBanner();
        }

        function cancelPendingPurge() {
            purgeScheduled = false;
            hidePurgeBanner();
            // İptal edildi: hareketsizlik sayacını sıfırla ki hemen tekrar sormasın
            window.lastTapTime = Date.now();
        }

        // Ayarlar / panel / modal açıkken kullanıcı aktif: temizlik uyarısı asla çıkmasın
        function isAnySheetOrModalOpen() {
            if (document.querySelector('.sheet.open')) return true;
            const menu = document.getElementById('topActionMenu');
            if (menu && menu.classList.contains('open')) return true;
            const modals = document.querySelectorAll('.modal');
            for (const m of modals) {
                const st = m.style.display;
                if (st === 'flex' || st === 'block') return true;
            }
            return false;
        }

        function checkPrayerIdle() {
            if (prayersPurged) return;
            if (!document.hidden && ((typeof isAudioAutoCountRunning === 'function' && isAudioAutoCountRunning()) || (typeof isUserAudioRecording === 'function' && isUserAudioRecording()))) {
                if (purgeScheduled) cancelPendingPurge();
                return;
            }
            // Ayar/panel açıkken asla sorma (kullanıcı ayar yapıyor);
            // bekleyen bir uyarı varsa onu da hemen iptal et
            if (isAnySheetOrModalOpen()) {
                if (purgeScheduled) cancelPendingPurge();
                return;
            }
            if (!document.hidden && typeof isVoiceListeningActive === 'function' && isVoiceListeningActive()) {
                if (isDevicePutDown()) schedulePrayerPurge();
                return;
            }
            if (!window.lastTapTime) return; // henüz zikir başlamadı
            // Sadece telefon düz zemine bırakıldıysa sor (elde + ekran açıkken asla)
            if (Date.now() - window.lastTapTime > PRAYER_IDLE_CLEAR_MS && isDevicePutDown()) {
                schedulePrayerPurge();
            }
        }
        if (!prayerIdleCheckTimer) {
            prayerIdleCheckTimer = setInterval(checkPrayerIdle, 1000);
        }
        // Uygulama arka plana geçince (telefon çaldı/kilitlendi) önce bildirim sor;
        // iptal edilmezse temizle. Geri dönünce temizlenen duaları otomatik geri yükle.
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                // 🔒 Ekran kapandığında veya uygulama gizlendiğinde kutsal kelimeleri RAM'den ANINDA temizle
                purgePrayersFromMemory();
            } else if (prayersPurged) {
                hidePurgeBanner();
                restorePrayersIfPurged();
            }
        });

        // Uygulama veya webview kapanırken RAM'i tamamen sıfırla
        window.addEventListener('pagehide', () => { purgePrayersFromMemory(); });
        window.addEventListener('beforeunload', () => { purgePrayersFromMemory(); });

        // Kullanıcı herhangi bir şeye dokunduğunda bekleyen temizlik uyarısını iptal et
        // (ayar yaparken telefon elde dursa bile uyarı kendiliğinden çıkmasın).
        // Ayrıca temizlenmiş dualar sensör algılanmadan dokunulursa da geri yüklensin.
        document.addEventListener('touchstart', () => {
            window.lastTapTime = Date.now();
            if (purgeScheduled) cancelPendingPurge();
            schedulePickupRestore();
        }, { passive: true });
        document.addEventListener('click', () => {
            window.lastTapTime = Date.now();
            if (purgeScheduled) cancelPendingPurge();
        });

        // Stats Render
        const originalOpenStats = window.openStats;
        // targetItemId aynen iletilir: okuma modundaki istatistik simgesi basılan
        // duanın kartını açar; sarmalayıcı düşürürse tüm liste açılırdı.
        window.openStats = function(targetListId, isShared, targetItemId) {
            if (originalOpenStats) {
                originalOpenStats(targetListId, isShared, targetItemId);
            } else {
                const statsSheet = document.getElementById('statsSheet');
                if (statsSheet) statsSheet.classList.add('open');
            }

            const today = localTodayStr();
            // Dün: YYYY-AA-GG biçiminde bir önceki gün
            const dunTarih = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0,10);
            const ayOnek = today.slice(0, 7);
            const ts = (state.timeStats && typeof state.timeStats === 'object') ? state.timeStats : {};
            const timeToday = ts[today] || 0;
            const timeYesterday = ts[dunTarih] || 0;
            let timeMonth = 0;
            let timeDailySum = 0;
            Object.keys(ts).forEach(k => {
                if (k === 'total') return;
                const val = Number(ts[k]) || 0;
                if (/^\d{4}-\d{2}-\d{2}$/.test(k)) timeDailySum += val;
                if (String(k).startsWith(ayOnek)) timeMonth += val;
            });
            const timeAll = Math.max(Number(ts['total']) || 0, timeDailySum);

            const statsTimeTodayEl = document.getElementById('statsTimeToday');
            if(statsTimeTodayEl) statsTimeTodayEl.textContent = formatTime(timeToday);

            const statsTimeYesterdayEl = document.getElementById('statsTimeYesterday');
            if(statsTimeYesterdayEl) statsTimeYesterdayEl.textContent = formatTime(timeYesterday);

            const statsTimeMonthEl = document.getElementById('statsTimeMonth');
            if(statsTimeMonthEl) statsTimeMonthEl.textContent = formatTime(timeMonth);

            const statsTimeAllEl = document.getElementById('statsTimeAll');
            if(statsTimeAllEl) statsTimeAllEl.textContent = formatTime(timeAll);
        };

        
        const originalUpdateUI = window.updateUI;
        window.updateUI = function() {
            if (originalUpdateUI) originalUpdateUI();
            updateStopwatchUI();
        };

        let _lastIncrementTime = 0;
        // Çift basma koruması: aynı dokunuşun iki kez sayılmasını önlemek için
        // 300 ms içindeki ikinci tetikleme tamamen yok sayılır (bilinçli tercih).
        // Sesle otomatik saymadan gelen tetiklemeler (opts.fromAudio) bu eşiği aşar.
        function increment(tapButton, opts) {
            const now = Date.now();
            if (!(opts && opts.fromAudio) && now - _lastIncrementTime < 300) return;
            _lastIncrementTime = now;
            // RAM'den temizlenen duaları ilk fiziksel dokunuşta geri yükle (sesli sayım düz zeminde metin indirmez)
            if (!(opts && opts.fromAudio)) restorePrayersIfPurged();
            if (!Array.isArray(state.items) || state.items.length === 0) {
                showToast('Aktif listede dua yok');
                return;
            }

            const idxBefore = Math.max(0, Math.min(Number(state.active) || 0, state.items.length - 1));
            state.active = idxBefore;
            const it = state.items[idxBefore];
            
            it.count++;
            const btn = tapButton || [document.getElementById('tapBtn'), document.getElementById('modernTapBtn')].find(el => el && el.getClientRects().length);
            if (btn) {
                clearTimeout(btn._tapEffectTimer);
                btn.classList.remove('counted-tap', 'fun-mode-active');
                void btn.offsetWidth;
                btn.classList.add('counted-tap');
                if (state.funMode && state.funEffect !== 'none') btn.classList.add('fun-mode-active');
                btn._tapEffectTimer = setTimeout(() => btn.classList.remove('counted-tap', 'fun-mode-active'), 400);
            }
            startOrUpdateStopwatch();

            const today = localTodayStr();
            state.stats[today] = (state.stats[today] || 0) + 1;
            if (!state.itemStats) state.itemStats = {};
            if (!state.itemStats[today]) state.itemStats[today] = {};
            state.itemStats[today][it.id] = (state.itemStats[today][it.id] || 0) + 1;

            playSound();

            if (state.funMode && state.funEffect !== 'none' && btn) {
                const rect = btn.getBoundingClientRect();
                const x = (rect.left + rect.width / 2) / window.innerWidth;
                const y = (rect.top + rect.height / 2) / window.innerHeight;
                playFunEffect(state.funEffect || 'confetti', x, y);
            }

            // Tekli dua modu yalnızca gerçekten list_single_prayer aktifken geçerlidir.
            // (state.isSinglePrayerMode bayrağı startSinglePrayer ile açılıp kapatılmayan
            // eski bir bayraktır; aktif listeye göre karar vermek daha güvenlidir —
            // aksi halde kişisel listelerde otomatik geçiş çalışmaz.)
            const isSadeSayac = (state.activeListId === 'list_single_prayer' || state.items.length === 1);
            
            if (isSadeSayac) {
                // Hedef, mevcut sayının altına indirilmişse (ör. 40'tayken 33'e) tamamlama
                // hiç kaydedilmemiştir: bu dokunuş hedefe ulaşma sayılır. Normal akışta
                // hedeften sonraki dokunuşta (count - 1 === goal) sayaç 1'e döner.
                const goalNum = Number(it.goal);
                if (goalNum > 0 && it.count > goalNum && it.count - 1 > goalNum) it.count = goalNum;
                if (it.count === goalNum) {
                    // Hedefe ulaşıldı: kronometreyi durdur (son süre ekranda kalsın), titret, tebrik et.
                    stopStopwatch();
                    const transitionVibration = Math.max(0, Number(state.endDuaVibrate) || 0);
                    if (transitionVibration > 0) hapticVibrate([transitionVibration, 120, Math.min(transitionVibration, 800)]);
                    if (typeof confetti === 'function') confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 }, colors: ['#2ecc71', '#f1c40f', '#3498db'] });
                    playFinishSound();
                    showToast(getCongratsText());
                    // Kullanıcının kendi tek öğeli listesi tamamlandı → Genel İstatistik'e işle
                    listeTamamlamaEkle(state.activeListId, today);
                    // "Tekli Başlat" ile açılan otomatik tekli liste, dua bitince kaldırılır.
                    // Kullanıcının kendisinin oluşturduğu tek dualı listeler kalır.
                    const aktifListeObj = (state.lists || []).find(l => l && l.id === state.activeListId);
                    if (aktifListeObj && aktifListeObj.autoSingleList) {
                        otomatikTekliListeyiBitir(aktifListeObj);
                    }
                } else if (it.count > goalNum) {
                    // Hedef geçildiğinde (kullanıcı hedeften SONRA tıkladığında) sıfırla ve 1'den başlat!
                    it.count = 1;
                    if (state.vibrateDuration > 0) hapticVibrate([state.vibrateDuration]);
                } else {
                    if (state.vibrateDuration > 0) hapticVibrate([state.vibrateDuration]);
                }
            } else {
                // List Mode
                if (it.count >= it.goal) {
                    // Hedefe ulaşıldı: kronometreyi durdur
                    stopStopwatch();
                    const transitionVibration = Math.max(0, Number(state.endDuaVibrate) || 0);

                    if (idxBefore < state.items.length - 1) {
                        if (transitionVibration > 0) hapticVibrate([transitionVibration, 120, Math.min(transitionVibration, 800)]);
                        // Dua geçiş sinyali: titreşim kapalıysa da sesten anlaşılsın
                        playTransitionSound();
                        state.active = idxBefore + 1;
                        // Re-sync but don't increment the new item, it starts at 0 naturally
                        // when user next clicks, it will increment to 1.
                        syncStateBackToActiveList();
                        applyPageTransition('next');
                        updateUI();
                        if (!(opts && opts.fromAudio) && typeof ensureVoiceListeningOnItemChange === 'function') {
                            try { ensureVoiceListeningOnItemChange(); } catch (_) {}
                        }
                        if (state.autoFitEnabled) setTimeout(fitTextToScreen, 50);
                        save(true);
                        return;
                    }

                    // Liste sonu: tebrik + tüm sayaçları sıfırla + ana ekrana dön
                    if (transitionVibration > 0) hapticVibrate([transitionVibration, 120, Math.min(transitionVibration, 800)]);
                    if (typeof confetti === 'function') confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: ['#2ecc71', '#f1c40f', '#3498db'] });
                    playFinishSound();
                    showToast(getCongratsText());
                    // Liste tamamlandı → Genel İstatistik'e işle
                    listeTamamlamaEkle(state.activeListId, today);

                    // Liste sonu: tüm sayaçlar sıfırlanır ve ana ekrana (Sade Sayaç) dönülür.
                    // Konum da başa alınır ve aynı şablon grubundaki tüm kopyalar nesil artışı
                    // ile temizlenir: aksi hâlde Drive eşitlemesi veya gizli kopyalar listeyi
                    // her açılışta "yarım kalmış" olarak geri getirebilir.
                    const finishedListId = state.activeListId;
                    if (typeof resetListProgressGroup === 'function') {
                        resetListProgressGroup(finishedListId, { bumpGen: true });
                    } else {
                        state.items.forEach(i => i.count = 0);
                        state.active = 0;
                        try {
                            const hKey = localStorage.getItem(HATIM_KONUM_KEY);
                            if (hKey && JSON.parse(hKey)?.listeId === finishedListId) {
                                localStorage.removeItem(HATIM_KONUM_KEY);
                            }
                        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    }
                    syncStateBackToActiveList();
                    goToHomeScreen();
                    save(true);
                    return;
                } else {
                    if (state.vibrateDuration > 0) hapticVibrate([state.vibrateDuration]);
                }
            }
            if (!(opts && opts.fromAudio)) {
                const readingWrapper = document.getElementById('duaText')?.closest('.dua-scroll-wrapper');
                if (readingWrapper && readingWrapper.scrollTop > 0) {
                    if (typeof readingWrapper.scrollTo === 'function') {
                        try { readingWrapper.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { readingWrapper.scrollTop = 0; }
                    } else {
                        readingWrapper.scrollTop = 0;
                    }
                    if (typeof updateDuaScrollHint === 'function') updateDuaScrollHint();
                }
            }
            updateCounterValues();
            save(false);
        }
        function updateTransitionSettings() {
            const sel = document.getElementById('transitionSelect');
            if (!sel) return;
            state.pageTransition = sel.value;
            save();
            
            // Önizleme
            const box = document.getElementById('transitionPreviewBox');
            if (box) {
                box.style.animation = 'none';
                void box.offsetWidth;
                if (state.pageTransition && state.pageTransition !== 'none') {
                    box.style.animation = 'pageTrans' + state.pageTransition.charAt(0).toUpperCase() + state.pageTransition.slice(1) + ' 0.5s ease forwards';
                }
            }
        }
        function updateInteractionSettings(ev) {
            state.soundMode = document.getElementById('soundSelect').value;
            state.vibrateDuration = parseInt(document.getElementById('vibrateRange').value, 10);
            state.endDuaVibrate = parseInt(document.getElementById('endVibrateRange').value, 10);
            document.getElementById('vibrateValDisplay').textContent = state.vibrateDuration;
            document.getElementById('endVibrateValDisplay').textContent = state.endDuaVibrate;
            save();

            // Önizleme: kullanıcı ayarladığı titreşimi anında hissetsin, seçtiği sesi duysun
            const changed = ev && ev.target ? ev.target.id : '';
            if (changed === 'vibrateRange') {
                if (state.vibrateDuration > 0) vibratePreview([state.vibrateDuration]);
            } else if (changed === 'endVibrateRange') {
                if (state.endDuaVibrate > 0) vibratePreview([Math.min(state.endDuaVibrate, 500), 120, Math.min(state.endDuaVibrate, 500)]);
            } else {
                // Ses seçimi değişti (ya da genel): seçilen sesi çal
                if (state.soundMode !== 'none') {
                    try { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    playSound();
                }
            }
        }
        let lastVibratePreviewAt = 0;
        function vibratePreview(pattern) {
            // Slider sürüklenirken ardışık titreşimleri seyrelt; bırakınca (change) son değer net hissedilsin
            const now = Date.now();
            if (now - lastVibratePreviewAt < 150) return;
            lastVibratePreviewAt = now;
            hapticVibrate(pattern);
        }
        function showResetConfirmModal() { document.getElementById('resetConfirmModal').style.display = 'flex'; }
        function hideResetConfirm() { document.getElementById('resetConfirmModal').style.display = 'none'; }
        function executeReset() {
            const list = getActiveList();
            if (!list || !list.items || list.items.length === 0) { hideResetConfirm(); return; }
            const zikir = list.items[state.active || 0];
            if (!zikir) { hideResetConfirm(); return; }

            undoBackup = { type: 'single', listId: list.id, zikirId: zikir.id, count: zikir.count };

            zikir.count = 0;
            if (!list.items.some(it => Number(it && it.count || 0) > 0) && (Number(state.active) || 0) === 0) {
                list.progressGen = Math.max(0, Math.floor(Number(list.progressGen) || 0)) + 1;
            }
            syncStateBackToActiveList();
            updateUI();
            save(true);

            hideResetConfirm();

            const undoBtnText = window.t ? window.t('undo_reset_btn') : 'Yanlışlıkla mı bastınız? Geri Al';
            const undoBtn = `<br><br><button data-on-click="undoResetAction" style="background:transparent; border:1px solid white; color:white; padding:8px 16px; border-radius:8px; cursor:pointer; font-weight:bold;">${undoBtnText}</button>`;
            const resetMsg = window.t ? window.t('toast_reset_done') : "Sıfırlandı";
            showToast(resetMsg + undoBtn, 6000, true);
        }

        // Geri Alma Fonksiyonu
        window.undoResetAction = function () {
            if (!undoBackup) return;

            if (undoBackup.type === 'single') {
                const list = state.lists.find(l => l.id === undoBackup.listId);
                if (list) {
                    const zikir = list.items.find(i => i.id === undoBackup.zikirId);
                    if (zikir) {
                        zikir.count = undoBackup.count;
                        syncStateBackToActiveList();
                        updateUI();
                        save();
                        showToast(window.t ? window.t('toast_undo_success') : "Sıfırlama geri alındı!");
                    }
                }
            } else if (undoBackup.type === 'restart') {
                state.lists.forEach(l => {
                    if (undoBackup.data[l.id]) {
                        l.items.forEach(i => {
                            if (undoBackup.data[l.id][i.id] !== undefined) {
                                i.count = undoBackup.data[l.id][i.id];
                            }
                        });
                    }
                });
                syncStateBackToActiveList();
                updateUI();
                save();
                showToast(window.t ? window.t('toast_all_counters_restored') : "Tüm sayaçlar geri getirildi!");
            }
            undoBackup = null;
        };

        function editDua(i) {
            const it = state.items[i];
            if (!it) return;

            const editModal = document.getElementById('editModal');
            if (!editModal) {
                window.__debugWarn && window.__debugWarn('[diag] editModal not found');
                return;
            }

            editModal.dataset.editIndex = String(i);
            document.getElementById('editName').value = it.name || '';
            document.getElementById('editGoal').value = it.goal || 33;
            document.getElementById('editNote').value = it.text || '';
            document.getElementById('editMeaning').value = it.meaning || '';
            document.getElementById('editArabic').value = getDuaArabicValue(it);
            document.getElementById('editSource').value = getDuaSourceValue(it);
            editModal.style.zIndex = '8000';
            editModal.style.display = 'flex';
        }

        function closeEditModal() {
            const editModal = document.getElementById('editModal');
            if (!editModal) return;
            editModal.style.display = 'none';
            editModal.dataset.editIndex = '';
        }

        async function saveEditModal() {
            const editModal = document.getElementById('editModal');
            if (!editModal) return;
            if (!(await ensureActiveListEditable('dua düzenlemesi'))) return;

            const idx = parseInt(editModal.dataset.editIndex, 10);
            if (Number.isNaN(idx) || !state.items[idx]) {
                window.__debugWarn && window.__debugWarn('[diag] invalid edit index', { idxRaw: editModal.dataset.editIndex });
                showToast('Düzenleme verisi bulunamadı');
                return;
            }

            const name = document.getElementById('editName').value.trim();
            const goal = parseInt(document.getElementById('editGoal').value, 10);
            const text = document.getElementById('editNote').value;
            const meaning = document.getElementById('editMeaning').value;
            const arabic = document.getElementById('editArabic').value;
            const source = document.getElementById('editSource').value;

            if (!name || Number.isNaN(goal)) {
                showToast(window.t ? window.t('toast_name_and_goal_required') : 'Ad ve hedef gerekli');
                return;
            }

            state.items[idx] = { ...state.items[idx], name, goal, text, meaning, arabic, source };
            save();
            updateUI();
            closeEditModal();
            showList();
            showToast(window.t ? window.t('toast_prayer_updated') : 'Dua güncellendi');
        }

        // Eski "Zikirlerim & Dua Deposu" modalı kaldırıldı — tüm özellikler tek
        // "Dualarım" ekranında toplandı (butonlar artık showList() açar).
        // Geride kalan eski çağrılar için güvenli stub'lar:
        function openZikirlerimModal() { showList(); }
        function closeZikirlerimModal() { }
        function toggleNewListRow() { }
        function createListFromZikirlerimInput() { }
        // Eski modal kaldırıldı; hiçbir buton eksik fonksiyon çağrısıyla hata vermesin diye güvenli stub'lar:
        function selectListFromZikirlerimModal(_id) { showList(); }
        function selectCloudListFromZikirlerimModal(_id) { showList(); }
        function selectSinglePrayerFromZikirlerimModal(_id) { showList(); }

        function renderZikirlerimModalRows() {
            // Eski modal kaldırıldı; içerik "Dualarım" ekranında. Artık no-op.
            return;
        }

        // Tekli dua başlat: Dua Deposu'ndan tek bir duayı liste oluşturmadan başlatır.
        async function startSinglePrayer(pId) {
            const allPrayers = [...(prayerPool || []), ...getPrivatePrayers()];
            let prayer = allPrayers.find(p => String(p.id) === String(pId));
            if (!prayer) prayer = findPrivatePrayerById(pId);
            if (!prayer) return showToast('Dua bulunamadı');

            // Depo satırı metinsiz bir taslaksa metni bulut kopyasından tamamla.
            if (!prayer.text) {
                const cloudCopy = (window.cachedPrivatePrayers || []).find(p => String(p.id) === String(pId))
                    || (prayerPool || []).find(p => String(p.id) === String(pId));
                if (cloudCopy && (cloudCopy.text || cloudCopy.arabic)) {
                    prayer = { ...prayer, ...cloudCopy };
                }
            }

            // TEKLİ BAŞLAT = önce hedef sor. VAZGEÇ denirse liste hiç başlamaz.
            const hedef = await askGoalInput(
                'Tekli Dua Hedefi',
                window.t ? window.t('goal_prompt_for', { name: prayer.name || window.t('default_prayer_name') }) : `"${prayer.name || 'Dua'}" için hedef adet:`,
                String(Math.max(1, Number(prayer.goal) || 33))
            );
            if (!hedef) return; // iptal edildi

            ensureStateLists();

            // TEKLİ DUA = GERÇEK TEK ÖĞELİ LİSTE. Eski sanal ekran (list_single_prayer)
            // bazı cihazlarda Sade Sayaç gibi açılıyordu ve metin görünmüyordu. Artık
            // normal bir kişisel liste oluşturulup aynı yoldan açılıyor; ekran,
            // tek dualı bir kişisel listenin ekranının birebir aynısı olur.
            // Önceki tekli oturumların geçmişi tutulur; yeni oturum ayrı açılır.
            // Önceki tekli oturumların istatistikleri korunur.
            const tekliListe = {
                id: 'list_' + generateId(),
                name: String(prayer.name || 'Tekli Dua'),
                items: [{
                    id: String(prayer.id),
                    prayerId: String(prayer.id),
                    name: String(prayer.name || ''),
                    names: prayer.names || {},
                    text: String(prayer.text || ''),
                    texts: prayer.texts || {},
                    meaning: String(prayer.meaning || ''),
                    meanings: prayer.meanings || {},
                    arabic: String(prayer.arabic || prayer.arapca || ''),
                    source: String(prayer.source || prayer.kaynak || ''),
                    goal: hedef,
                    count: 0
                }],
                active: 0,
                stats: {},
                itemStats: {},
                autoSingleList: true
            };
            state.lists.unshift(tekliListe);

            // Metin kalıcı kayıtta saklanmadığından (gizlilik), oturum içindeki
            // yeniden çözümlemelerde bulunabilsin diye bulut önbelleğini güncelle.
            try {
                window.cachedPrivatePrayers = Array.isArray(window.cachedPrivatePrayers) ? window.cachedPrivatePrayers : [];
                const cached = window.cachedPrivatePrayers.find(p => String(p.id) === String(prayer.id));
                if (cached) Object.assign(cached, { text: prayer.text, meaning: prayer.meaning, arabic: prayer.arabic || prayer.arapca || '', source: prayer.source || prayer.kaynak || '' });
                else window.cachedPrivatePrayers.unshift({ ...prayer, _private: true });
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

            state.isSinglePrayerMode = false;
            closeList();
            // Normal liste aktivasyon yolu: başlık + sekmeler + dua metni ile klasik görünüm
            setActiveListById(tekliListe.id, { skipPrompt: true });
            save(true);
            showToast(`"${prayer.name}" tekli dua başlatıldı — hedef: ${hedef} 🌿`);
        }

        function cancelEdit() {
            editingIdx = null;
            ['newName', 'newGoal', 'newNote', 'newMeaning'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = (id === 'newGoal' ? 1 : '');
            });
            const formHeader = document.getElementById('formHeader');
            if (formHeader) formHeader.textContent = "Özel Dua Ekle";
            const submitBtn = document.getElementById('submitBtn');
            if (submitBtn) submitBtn.textContent = "KAYDET";
            const cancelEditBtn = document.getElementById('cancelEditBtn');
            if (cancelEditBtn) cancelEditBtn.style.display = "none";
        }
        // (Eski addNew() / adjustGoal() kaldırıldı: artık var olmayan bir formun
        // #newName / #newGoal / #newNote / #newMeaning alanlarına bağlıydılar ve
        // hiçbir çağrıcıları yoktu. Dua ekleme akışı openAddForm/ kaydet yoluyla yürüyor.)

        // ── 99 İSİM LİSTESİ: ad koddan değil buluttan, ID ile ───────────────────
        // ANA YASA: listenin ve kategorisinin adı kodda yazılmaz. Liste buluttaki
        // sabit kimliğiyle bulunur; kategori anahtarı listenin öğelerinden, görünen ad
        // listenin bulut adından (dile göre `names`) bellekte okunur.
        const ISIM_LISTESI_IDLERI = ['list_84c3f871', 'cloud_list_84c3f871'];
        function _harfAnahtari(v) {
            return String(v === undefined || v === null ? '' : v).toLocaleLowerCase('tr')
                .replace(/ü/g, 'u').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's')
                .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u')
                .replace(/[^a-z0-9]+/g, '');
        }
        function isimListesiBul() {
            const kaynaklar = [];
            if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) kaynaklar.push(...sharedLists);
            if (typeof state !== 'undefined' && state && Array.isArray(state.lists)) kaynaklar.push(...state.lists);
            return kaynaklar.find(l => l && (ISIM_LISTESI_IDLERI.includes(String(l.id)) ||
                ISIM_LISTESI_IDLERI.includes(String(l.templateSourceId || '')) ||
                ISIM_LISTESI_IDLERI.includes(String(l.copiedFromSharedListId || '')))) || null;
        }
        function isimTurAnahtari() {
            const liste = isimListesiBul();
            const havuz = (typeof prayerPool !== 'undefined' && Array.isArray(prayerPool)) ? prayerPool : [];
            if (!liste || !Array.isArray(liste.items) || !havuz.length) return '';
            for (const it of liste.items) {
                const pid = it && (it.prayerId || it.id);
                const p = pid ? havuz.find(x => x && String(x.id) === String(pid)) : null;
                const tur = p && String(p.tur || p.category || '').trim();
                if (tur) return tur;
            }
            return '';
        }
        function isimTurMu(t) {
            const k = _harfAnahtari(isimTurAnahtari());
            return !!k && _harfAnahtari(t) === k;
        }
        function isimListesiAdi() {
            const lang = (typeof window !== 'undefined' && typeof window.getCurrentLang === 'function') ? window.getCurrentLang() : 'tr';
            const liste = isimListesiBul();
            const bulutAdi = liste && liste.names && typeof liste.names === 'object' ? liste.names[lang] : '';
            if (bulutAdi) return String(bulutAdi);
            if (lang === 'tr' && liste && liste.name && ISIM_LISTESI_IDLERI.includes(String(liste.id))) return String(liste.name);
            return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t('cat_99_isim') : '';
        }
        function isimListesiAdiMi(ad) {
            const liste = isimListesiBul();
            const k = _harfAnahtari(liste && ISIM_LISTESI_IDLERI.includes(String(liste.id)) ? liste.name : '');
            return !!k && _harfAnahtari(ad).startsWith(k);
        }
        if (typeof window !== 'undefined') {
            window.isimTurMu = isimTurMu; window.isimTurAnahtari = isimTurAnahtari;
            window.isimListesiAdi = isimListesiAdi; window.isimListesiAdiMi = isimListesiAdiMi;
        }

        // ── TÜR FİLTRESİ: görünen ad, simge ve sıra ────────────────────────────
        // Veri tarafındaki teknik değer (ör. "kuran", "sabah") kullanıcıya
        // ham hâliyle gösterilmez. Filtrenin `value` değeri DEĞİŞMEZ — veri
        // eşleşmesi ona bağlı — yalnızca görünen ad ve sıra değişir.
        const TUR_BILGISI = {
            'kuran':            { ico: '📖', ad: 'KuranıKerim' },
            'sureler':          { ico: '📖', ad: 'Sureler ve Dualar' },
            'sabah':            { ico: '🌅', ad: 'Sabah Duaları' },
            'aksam':            { ico: '🌙', ad: 'Akşam Duaları' },
            'akşam':            { ico: '🌙', ad: 'Akşam Duaları' },
            'genel':            { ico: '🌿', ad: 'Genel Zikirler' },
            'diger':            { ico: '📌', ad: 'Diğer' },
            'Kişisel Dualarım': { ico: '🔒', ad: 'Kişisel Dualarım' },
            'evden çıkarken':   { ico: '🚪', ad: 'Evden Çıkarken' },
            'eve girerken':     { ico: '🏠', ad: 'Eve Girerken' },
            'uyanınca':         { ico: '⏰', ad: 'Uyanınca' },
            'uyumadan önce':    { ico: '🛏️', ad: 'Uyumadan Önce' },
            'yemek':            { ico: '🍽️', ad: 'Yemek' },
            'sıkıntı':          { ico: '💧', ad: 'Sıkıntı' },
            'yolculuk':         { ico: '🧭', ad: 'Yolculuk' },
            'hastalık':         { ico: '🩺', ad: 'Hastalık' },
            'cuma':             { ico: '🕌', ad: 'Cuma' },
            'kandil':           { ico: '🕯️', ad: 'Kandil' },
            'ramazan':          { ico: '🌙', ad: 'Ramazan' }
        };

        // KuranıKerim HER ZAMAN en başta; kalan bilinen türler anlamlı sırada,
        // tanınmayanlar alfabetik olarak sona eklenir.
        const TUR_SIRASI = [
            'kuran', 'sureler', 'sabah', 'akşam', 'aksam', 'genel', '_isim_listesi',
            'uyanınca', 'uyumadan önce', 'evden çıkarken', 'eve girerken', 'yemek', 'sıkıntı',
            'yolculuk', 'hastalık', 'cuma', 'kandil', 'ramazan', 'Kişisel Dualarım', '_ozel', 'diger'
        ];

        function turBilgisi(t) {
            const anahtar = String(t || '').trim();
            if (anahtar && isimTurMu(anahtar)) return { ico: '✨', ad: isimListesiAdi() || anahtar };
            const bilinen = TUR_BILGISI[anahtar];
            const norm = anahtar.toLowerCase()
                .replace(/ü/g, 'u').replace(/ı/g, 'i').replace(/ö/g, 'o')
                .replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g')
                .replace(/[\s\'-]+/g, '_');
            
            let transKey = 'cat_' + norm;
            if (norm === 'kisisel_dualarim' || norm === '_ozel' || norm === 'kisisel') transKey = 'cat_kisisel';

            const localized = (typeof window !== 'undefined' && window.t) ? window.t(transKey) : '';
            const finalName = (localized && localized !== transKey) ? localized : (bilinen ? bilinen.ad : anahtar);

            if (bilinen) {
                return { ico: bilinen.ico, ad: finalName };
            }
            if (!anahtar) return { ico: '🗂️', ad: (window.t ? window.t('filter_all') : 'Tümü') };
            return { ico: '📁', ad: finalName.charAt(0).toLocaleUpperCase() + finalName.slice(1) };
        }

        function turSirasi(t) {
            const i = TUR_SIRASI.indexOf(isimTurMu(t) ? '_isim_listesi' : String(t || '').trim());
            return i === -1 ? 999 : i;
        }

        // İki tür aynı görünen ada sahip olursa (ör. "aksam"/"akşam") ikisi de aynı
        // etiketi alır ve seçim anlaşılmaz olur; bu durumda ikincisi ham değeriyle
        // gösterilir.
        function turEtiketleri(typeList) {
            const kullanilan = new Set();
            return typeList.map(t => {
                const b = turBilgisi(t);
                let ad = b.ad;
                if (kullanilan.has(ad)) ad = String(t);
                kullanilan.add(ad);
                return { t, ico: b.ico, ad };
            });
        }

        // ── MODERN TÜR FİLTRESİ (özel açılır liste) ───────────────────────────
        // Tarayıcının kendi <select> listesi işletim sistemi tarafından çizilir ve
        // biçimlendirilemez. Görünür kısım artık tamamen bize ait; değer yine gizli
        // <select>'te durur, böylece filtreleyen mevcut kod
        // (document.getElementById(...).value) hiç değişmeden çalışır.
        let _acikTurSelect = null;

        function turSelectKur(sel) {
            if (!sel || sel._tsel) return;
            const sar = document.createElement('div');
            sar.className = 'tsel';
            sel.parentNode.insertBefore(sar, sel);
            sar.appendChild(sel);
            sel.classList.add('tsel-native');

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tsel-btn';
            btn.setAttribute('aria-haspopup', 'listbox');
            btn.setAttribute('aria-expanded', 'false');
            btn.innerHTML = '<span class="tsel-ico"></span><span class="tsel-label"></span><span class="tsel-chev">▾</span>';

            const menu = document.createElement('div');
            menu.className = 'tsel-menu';
            menu.setAttribute('role', 'listbox');
            menu.style.display = 'none';

            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                // Menü gerçekten görünüyorsa "açık" sayılır. Modal kapandığında menü
                // de gizlenir ama durum değişkeni kalabilir; offsetParent kontrolü
                // bu durumda ilk tıklamanın boşa gitmesini önler.
                const zatenAcik = _acikTurSelect && _acikTurSelect.sel === sel
                    && menu.style.display !== 'none' && menu.offsetParent !== null;
                if (_acikTurSelect) turSelectKapat();
                if (zatenAcik) return;
                _acikTurSelect = { sel };
                menu.style.display = 'block';
                btn.setAttribute('aria-expanded', 'true');
                // Seçili satırı listenin ortasına getir (senkron; kaydırma olayı tetiklemez).
                const seciliSatir = menu.querySelector('.tsel-row.secili');
                if (seciliSatir) {
                    menu.scrollTop = Math.max(0, seciliSatir.offsetTop - menu.clientHeight / 2 + seciliSatir.offsetHeight / 2);
                }
                document.addEventListener('pointerdown', _turSelectDisari, true);
                document.addEventListener('keydown', _turSelectTus, true);
                window.addEventListener('scroll', _turSelectDisari, true);
            });

            menu.addEventListener('click', (e) => {
                const satir = e.target.closest ? e.target.closest('.tsel-row') : null;
                if (!satir) return;
                e.stopPropagation();
                sel.value = satir.getAttribute('data-deger') || '';
                turSelectKapat();
                turSelectTazele(sel);
                sel.dispatchEvent(new Event('change', { bubbles: true }));
            });

            sar.appendChild(btn);
            sar.appendChild(menu);
            sel._tsel = { sar, btn, menu };
        }

        function turSelectTazele(sel) {
            const t = sel && sel._tsel;
            if (!t) return;
            const secili = sel.options[sel.selectedIndex] || sel.options[0];
            const bilgi = turBilgisi(secili ? secili.value : '');
            t.btn.querySelector('.tsel-ico').textContent = bilgi.ico;
            const allLabel = window.t ? window.t('filter_all') : 'Tümü';
            t.btn.querySelector('.tsel-label').textContent = secili ? secili.textContent : allLabel;
            t.menu.innerHTML = Array.from(sel.options).map(o => {
                const b = turBilgisi(o.value);
                const on = o.selected;
                return `<div class="tsel-row${on ? ' secili' : ''}" role="option" aria-selected="${on}" data-deger="${escapeHtml(o.value)}">` +
                       `<span class="tsel-ico">${b.ico}</span>` +
                       `<span class="tsel-label">${escapeHtml(o.textContent)}</span>` +
                       `<span class="tsel-check">✓</span></div>`;
            }).join('');
        }

        function turSelectKapat() {
            if (!_acikTurSelect) return;
            const sel = _acikTurSelect.sel;
            if (sel && sel._tsel) {
                sel._tsel.menu.style.display = 'none';
                sel._tsel.btn.setAttribute('aria-expanded', 'false');
            }
            _acikTurSelect = null;
            document.removeEventListener('pointerdown', _turSelectDisari, true);
            document.removeEventListener('keydown', _turSelectTus, true);
            window.removeEventListener('scroll', _turSelectDisari, true);
        }

        function _turSelectDisari(e) {
            if (!_acikTurSelect) return;
            const sar = _acikTurSelect.sel && _acikTurSelect.sel._tsel && _acikTurSelect.sel._tsel.sar;
            if (e && e.type === 'pointerdown' && sar && sar.contains(e.target)) return;
            turSelectKapat();
        }

        function _turSelectTus(e) {
            if (e && e.key === 'Escape') turSelectKapat();
        }

        function onPrivCategoryChange() {
            const sel = document.getElementById('privCategory');
            const row = document.getElementById('privCustomCategoryRow');
            const input = document.getElementById('privCustomCategory');
            if (!sel || !row) return;
            if (sel.value === '__new__') {
                row.style.display = 'block';
                if (input) input.focus();
            } else {
                row.style.display = 'none';
            }
        }
        window.onPrivCategoryChange = onPrivCategoryChange;

        function populateTypeFilters() {
            if (typeof kuranHavuzunuUygula === 'function') kuranHavuzunuUygula();
            const pool = Array.isArray(prayerPool) ? prayerPool : [];
            const types = new Set(['kuran']);
            pool.forEach(p => {
                if (p && p.tur) {
                    types.add(String(p.tur).trim());
                }
            });
            const privPrayers = getPrivatePrayers();
            if (privPrayers && privPrayers.length > 0) {
                types.add('Kişisel Dualarım');
                privPrayers.forEach(p => {
                    const pt = String(p.tur || p.category || '').trim();
                    if (pt && pt !== 'Kişisel Dualarım' && pt !== '_ozel' && pt !== '__new__') {
                        types.add(pt);
                    }
                });
            }
            // Temel ve bilinen standart kategorileri her zaman seçenek havuzunda tut
            ['genel', 'sureler', 'sabah', 'akşam', 'uyanınca', 'uyumadan önce', 'evden çıkarken', 'eve girerken', 'yemek', 'sıkıntı'].forEach(t => types.add(t));

            // Tekilleştirme (aksam/akşam gibi çiftleri ayıkla)
            const seenNorm = new Set();
            const uniqueTypes = [];
            Array.from(types).forEach(t => {
                const n = normCat(t);
                if (!seenNorm.has(n)) {
                    seenNorm.add(n);
                    uniqueTypes.push(t);
                }
            });

            // Sıra: KuranıKerim en başta, sonra anlamlı sıra, kalanlar alfabetik.
            const typeList = uniqueTypes.sort((a, b) => {
                const fark = turSirasi(a) - turSirasi(b);
                if (fark !== 0) return fark;
                return turBilgisi(a).ad.localeCompare(turBilgisi(b).ad, 'tr');
            });
            const etiketler = turEtiketleri(typeList);

            ['prayerPickerTypeFilter', 'depotTypeFilter'].forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    const currentVal = el.value;
                    const allLabel = window.t ? window.t('filter_all') : 'Tümü';
                    el.innerHTML = `<option value="" style="background-color:#1e293b; color:#f8fafc;">${escapeHtml(allLabel)}</option>` +
                                   etiketler.map(e => `<option value="${escapeHtml(e.t)}" style="background-color:#1e293b; color:#f8fafc;">${escapeHtml(e.ad)}</option>`).join('');
                    el.value = typeList.includes(currentVal) ? currentVal : '';
                    turSelectKur(el);
                    turSelectTazele(el);
                }
            });

            // ── Formdaki Kategori Seçimi (Kendi Duamı Yaz) ──
            const privCatEl = document.getElementById('privCategory');
            if (privCatEl) {
                const curVal = privCatEl.value || 'genel';
                const formTypes = typeList.filter(t => t !== 'kuran' && t !== '_ozel' && t !== 'diger');
                const formLabels = turEtiketleri(formTypes);
                const addNewLabel = (window.t ? window.t('cat_add_new') : null) || '+ Yeni Kategori Ekle...';
                const digerLabel = (window.t ? window.t('cat_diger') : null) || 'Diğer';

                let privOptionsHtml = formLabels.map(e =>
                    `<option value="${escapeHtml(e.t)}">${escapeHtml(e.ico + ' ' + e.ad)}</option>`
                ).join('');
                privOptionsHtml += `<option value="diger">📌 ${escapeHtml(digerLabel)}</option>`;
                privOptionsHtml += `<option value="__new__" style="color:var(--accent); font-weight:700;">➕ ${escapeHtml(addNewLabel)}</option>`;

                privCatEl.innerHTML = privOptionsHtml;
                if (formTypes.includes(curVal) || curVal === 'diger' || curVal === '__new__') {
                    privCatEl.value = curVal;
                } else if (curVal) {
                    const opt = document.createElement('option');
                    opt.value = curVal;
                    opt.textContent = '📁 ' + curVal;
                    privCatEl.insertBefore(opt, privCatEl.querySelector('option[value="__new__"]'));
                    privCatEl.value = curVal;
                } else {
                    privCatEl.value = 'genel';
                }
                if (typeof onPrivCategoryChange === 'function') onPrivCategoryChange();
            }
        }

        function openPrayerPickerModal() {
            populateTypeFilters();
            const el = document.getElementById('prayerPickerModal');
            if (!el) return;
            const searchInput = document.getElementById('prayerPickerSearch');
            if (searchInput) searchInput.value = '';
            renderPrayerPickerRows();
            el.style.display = 'flex';
            el.style.zIndex = '8500';
        }

        function closePrayerPickerModal() {
            const el = document.getElementById('prayerPickerModal');
            if (el) el.style.display = 'none';
        }

        function renderPrayerPickerRows() {
            const box = document.getElementById('prayerPickerRows');
            if (!box) return;
            const query = String(document.getElementById('prayerPickerSearch')?.value || '').trim().toLowerCase();
            const hideAdded = !!document.getElementById('hideAddedPrayersCheck')?.checked;
            const typeFilter = String(document.getElementById('prayerPickerTypeFilter')?.value || '').trim();

            ensureStateLists();
            syncActiveListIntoState();

            const activeItemKeys = new Set(
                (state.items || []).flatMap(i => [
                    String(i.prayerId || '').toLowerCase(),
                    String(i.id || '').toLowerCase(),
                    String(i.name || '').toLowerCase()
                ]).filter(Boolean)
            );

            const pool = Array.isArray(prayerPool) ? prayerPool : [];
            const filtered = pool.filter(p => {
                if (!p) return false;
                if (typeFilter && String(p.tur).trim() !== typeFilter) return false;
                const pId = String(p.id || '').toLowerCase();
                const pName = String(p.name || '').toLowerCase();
                const isAdded = activeItemKeys.has(pId) || (pName && activeItemKeys.has(pName));
                
                if (hideAdded && isAdded) return false;

                if (!query) return true;
                const locName = getDuaNameValue(p).toLowerCase();
                const locText = getDuaTextValue(p).toLowerCase();
                const locMeaning = getDuaMeaningValue(p).toLowerCase();
                const origName = String(p.name || '').toLowerCase();
                return locName.includes(query) || locText.includes(query) || locMeaning.includes(query) || origName.includes(query);
            });

            const _tP = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            if (filtered.length === 0) {
                box.innerHTML = hideAdded 
                    ? `<div style="opacity:0.75; padding:24px; text-align:center; line-height:1.5;">${_tP('depot_all_added')}<br><span style="font-size:0.78rem; opacity:0.8;">${_tP('depot_uncheck_filter_hint')}</span></div>`
                    : `<div style="opacity:0.7; padding:20px; text-align:center;">${_tP('depot_no_match')}</div>`;
                return;
            }

            box.innerHTML = filtered.map(p => {
                const pId = String(p.id);
                const pName = String(p.name || '').toLowerCase();
                const isAdded = activeItemKeys.has(pId.toLowerCase()) || (pName && activeItemKeys.has(pName));
                const defaultGoal = normalizeGoal(p.goal);
                const displayName = getDuaNameValue(p) || (window.t ? window.t('default_prayer_name') : 'Dua');
                const displayText = getDuaTextValue(p);
                return `
                    <div class="list-item" style="flex-direction:column; align-items:stretch; gap:8px; padding:14px; margin-bottom:10px; ${isAdded ? 'border-left: 4px solid #2ecc71; background: rgba(46, 204, 113, 0.08);' : ''}">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <b style="font-size:0.95rem; color:var(--text);">${escapeHtml(displayName)}</b>
                            ${isAdded ? `<span style="color:#2ecc71; font-size:0.78rem; font-weight:bold; background:rgba(46,204,113,0.15); padding:2px 8px; border-radius:12px;">${_tP('badge_added_to_list')}</span>` : ''}
                        </div>
                        ${displayText ? `<div style="font-size:0.82rem; opacity:0.75; line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${escapeHtml(displayText)}</div>` : ''}
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06);">
                            <div style="display:flex; align-items:center; gap:6px;">
                                <span style="font-size:0.78rem; opacity:0.7;">${_tP('goal_label')}:</span>
                                <input type="number" id="pickerGoal_${escapeHtml(pId)}" value="${normalizeGoal(defaultGoal)}" min="1" style="width:70px; padding:4px 8px; margin:0; text-align:center; font-weight:bold;" />
                            </div>
                            <button class="mini-btn" style="background:${isAdded ? 'var(--muted)' : 'var(--accent)'}; color:white; border:none; padding:6px 14px; font-weight:bold;" data-on-click="addPrayerFromPicker" data-arg0="${escapeHtml(pId)}">
                                ${isAdded ? _tP('btn_add_again') : _tP('btn_add_to_my_list')}
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        async function addPrayerFromPicker(pId) {
            if (!(await ensureActiveListEditable('dua ekleme'))) return;
            const prayer = (prayerPool || []).find(p => String(p.id) === String(pId));
            if (!prayer) return showToast(window.t ? window.t('prayer_not_found') : 'Dua bulunamadı');

            const inputEl = document.getElementById(`pickerGoal_${pId}`);
            let goal = parseInt(inputEl?.value || '33', 10);
            if (Number.isNaN(goal) || goal < 1) goal = 33;

            if (!state.items) state.items = [];
            
            state.items.push({
                id: generateId(),
                prayerId: String(pId),
                goal: goal,
                count: 0
            });

            syncStateBackToActiveList();
            save();
            showList();
            updateUI();
            renderPrayerPickerRows();
            showToast(window.t ? window.t('toast_prayer_added') : `"${prayer.name}" listenize eklendi`);
        }

        async function selectFromLibrary(prayerId) {
            addPrayerFromPicker(prayerId);
        }

        

        


        async function importSharedList(sharedListId) {
            if (!await ensureKuranTemplateReady(sharedListId)) return;
            if (!currentUser || currentUser === 'guest_user') return promptLogin('Buluttaki paylaşımlı listeleri hesabınıza kopyalamak için lütfen giriş yapın.');
            const sl = (Array.isArray(sharedLists) ? sharedLists : []).find(l => l.id === sharedListId);
            if (!sl) return showToast(window.t ? window.t('toast_target_list_not_found') : 'Liste bulunamadı');
            
            ensureStateLists();
            
            const newList = {
                id: 'list_' + generateId(),
                name: sl.name + ' (Kopya)',
                items: (sl.items || []).map(cloneDuaItemForPersonalList),
                active: 0,
                stats: {},
                itemStats: {},
                copiedFromSharedListId: sl.id,
                copiedAt: new Date().toISOString()
            };
            
            state.lists.unshift(newList); // içe aktarılan yeni liste en üstte görünsün
            state.activeListId = newList.id;
            syncActiveListIntoState();
            save();
            
            showToast(window.t ? window.t('toast_list_added_active') : 'Liste eklendi ve aktif edildi');
            showList();
            updateUI();
        }

        

        

        

        

        let _previewListId = null;

        function previewPendingList(pendingListId) {
            const pl = (Array.isArray(pendingListCache) ? pendingListCache : []).find(l => l.id === pendingListId);
            if (!pl) return showToast('Liste bulunamadı');

            _previewListId = pendingListId;

            document.getElementById('listPreviewTitle').textContent = pl.name;
            document.getElementById('listPreviewAuthor').textContent = pl.createdByEmail || pl.createdBy || '-';
            document.getElementById('listPreviewDate').textContent = pl.createdAt ? new Date(pl.createdAt).toLocaleDateString('tr-TR') : '-';

            const _tPrv = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            const items = (pl.items || []).map(rawIt => resolveDuaItem(rawIt));
            let html = '';
            if (items.length === 0) {
                html = `<div style="opacity:0.7; padding:10px;">${_tPrv('empty_list_no_dua')}</div>`;
            } else {
                html = items.map((it, idx) => `
                    <div style="background:rgba(0,0,0,0.3); border-radius:14px; padding:14px; margin-bottom:10px; border:1px solid rgba(255,255,255,0.08);">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                            <b style="color:var(--accent); font-size:0.95rem;">${idx + 1}. ${escapeHtml(getDuaNameValue(it) || _tPrv('default_prayer_name'))}</b>
                            <span style="font-size:0.75rem; opacity:0.6; background:rgba(255,255,255,0.1); padding:3px 10px; border-radius:20px;">${_tPrv('goal_label')}: ${it.goal || 33}</span>
                        </div>
                        ${getDuaTextValue(it) ? `<div style="font-size:0.88rem; margin-bottom:6px; line-height:1.5; color:var(--text);">${escapeHtml(getDuaTextValue(it))}</div>` : ''}
                        ${getDuaMeaningValue(it) ? `<div style="font-size:0.82rem; opacity:0.65; font-style:italic; line-height:1.4;">${escapeHtml(getDuaMeaningValue(it))}</div>` : `<div style="font-size:0.78rem; opacity:0.4;">${_tPrv('no_meaning_specified')}</div>`}
                    </div>
                `).join('');
            }

            document.getElementById('listPreviewContent').innerHTML = html;

            // Sadece admin ise butonları göster
            const actionsEl = document.getElementById('listPreviewActions');
            if (actionsEl) actionsEl.style.display = isAdminUIAllowed() ? 'grid' : 'none';

            document.getElementById('listPreviewModal').style.display = 'flex';
        }

        function closeListPreview() {
            document.getElementById('listPreviewAuthor').parentElement.hidden = false;
            document.getElementById('listPreviewActions')?.classList.remove('browse-preview-actions');
            document.getElementById('listPreviewModal').style.display = 'none';
            _previewListId = null;
        }

        async function approvePendingList(listId) {
            showToast(window.t ? window.t('action_not_supported') : 'Bu işlem masaüstü yönetici aracından yapılır');
        }

        async function rejectPendingList(listId) {
            showToast(window.t ? window.t('action_not_supported') : 'Bu işlem masaüstü yönetici aracından yapılır');
        }

        async function approveFromPreview() {
            const onaylanacakId = _previewListId;
            if (!onaylanacakId) return;
            closeListPreview(); // _previewListId'yi sıfırlar: kimliği önceden al
            await approvePendingList(onaylanacakId);
        }

        async function rejectFromPreview() {
            const reddedilecekId = _previewListId;
            if (!reddedilecekId) return;
            closeListPreview();
            await rejectPendingList(reddedilecekId);
        }

        // ─── NAMAZ ZAMM-I SÛRE TERTİP REHBERİ ───
        // Namaz Sure ve Duaları (namaz_sureleri) şablonundaki 21 zamm-ı sûre (93–114, 98 hariç)
        // ANA YASA: sûre adları kodda yazılmaz. Ad, buluttaki Kur'an verisinden
        // k000NN kimliğiyle getNamazSureAd() ile bellekte çözülür; metinlerde {{k000NN}} belirteci durur.
        const NAMAZ_TERTIP_SURELER = [
            { no: 93,  ayet: 11 },
            { no: 94,  ayet: 8 },
            { no: 95,  ayet: 8 },
            { no: 96,  ayet: 19 },
            { no: 97,  ayet: 5 },
            { no: 99,  ayet: 8 },
            { no: 100, ayet: 11 },
            { no: 101, ayet: 11 },
            { no: 102, ayet: 8 },
            { no: 103, ayet: 3 },
            { no: 104, ayet: 9 },
            { no: 105, ayet: 5 },
            { no: 106, ayet: 4 },
            { no: 107, ayet: 7 },
            { no: 108, ayet: 3 },
            { no: 109, ayet: 6 },
            { no: 110, ayet: 3 },
            { no: 111, ayet: 5 },
            { no: 112, ayet: 4 },
            { no: 113, ayet: 5 },
            { no: 114, ayet: 6 }
        ];
        const NAMAZ_TERTIP_KURALLARI = [
            {
                no: 105, ayet: 5,
                okunabilir: [106, 108, 109, 110, 111, 112, 113, 114],
                aciklama: '1. rekatta {{k00105}} Sûresi okunduysa; 2. rekatta peşi sıra {{k00106}} veya en az 2 sûre atlayarak {{k00108}} ve sonraki sûreler okunabilir. (Arada tek sûre atlamak mekruh olduğu için {{k00107}} okunmaz.)'
            },
            {
                no: 106, ayet: 4,
                okunabilir: [109, 110, 111, 112, 113, 114],
                aciklama: '1. rekatta {{k00106}} okunduysa; 2. rekatta {{k00109}}, {{k00110}}, {{k00111}}, {{k00112}}, {{k00113}} veya {{k00114}} okunabilir. ({{k00107}} 3 ayet daha uzun olduğu için, {{k00108}} ise arada tek sûre atlandığı için okunmaz.)'
            },
            {
                no: 107, ayet: 7,
                okunabilir: [108, 110, 111, 112, 113, 114],
                aciklama: '1. rekatta {{k00107}} okunduysa; 2. rekatta peşi sıra {{k00108}} veya en az 2 sûre atlayarak {{k00110}} ve sonraki sûreler okunabilir. (Arada tek sûre atlamak mekruh olduğu için {{k00109}} okunmaz.)'
            },
            {
                no: 108, ayet: 3,
                okunabilir: [111, 112, 113],
                aciklama: '1. rekatta {{k00108}} okunduysa; 2. rekatta {{k00111}}, {{k00112}} veya {{k00113}} okunabilir. ({{k00109}} ve {{k00114}} 3 ayet daha uzun olduğu için, {{k00110}} ise arada tek sûre atlandığı için okunmaz.)'
            },
            {
                no: 109, ayet: 6,
                okunabilir: [110, 112, 113, 114],
                aciklama: '1. rekatta {{k00109}} okunduysa; 2. rekatta peşi sıra {{k00110}} veya en az 2 sûre atlayarak {{k00112}}, {{k00113}}, {{k00114}} okunabilir. (Arada tek sûre atlamak mekruh olduğu için {{k00111}} okunmaz.)'
            },
            {
                no: 110, ayet: 3,
                okunabilir: [111, 113],
                aciklama: '1. rekatta {{k00110}} okunduysa; 2. rekatta peşi sıra {{k00111}} veya 2 sûre sonraki {{k00113}} okunabilir. ({{k00112}} tek sûre atlandığı için, {{k00114}} ise 3 ayet daha uzun olduğu için okunmaz.)'
            },
            {
                no: 111, ayet: 5,
                okunabilir: [112, 114],
                aciklama: '1. rekatta {{k00111}} okunduysa; 2. rekatta peşi sıra {{k00112}} veya 2 sûre sonraki {{k00114}} okunabilir. (Arada tek sûre atlamak mekruh olduğu için {{k00113}} okunmaz.)'
            },
            {
                no: 112, ayet: 4,
                okunabilir: [113],
                aciklama: '1. rekatta {{k00112}} okunduysa; 2. rekatta peşi sıra gelen {{k00113}} Sûresi okunur. (Arada tek sûre atlamak mekruh olduğu için {{k00114}} okunmaz.)'
            },
            {
                no: 113, ayet: 5,
                okunabilir: [114],
                aciklama: '1. rekatta {{k00113}} okunduysa; 2. rekatta ardından gelen {{k00114}} Sûresi okunur.'
            },
            {
                no: 114, ayet: 6,
                okunabilir: [],
                aciklama: "{{k00114}} Sûresi son sûre olduğundan 1. rekatta tercih edilmez; şayet 1. rekatta {{k00114}} okunmuşsa tersine (önceki sûrelere) dönmek daha kerih olduğundan 2. rekatta tekrar {{k00114}} okunur."
            }
        ];
        const NAMAZ_TERTIP_REHBERI = NAMAZ_TERTIP_KURALLARI.map(r => r.okunabilir);

        const NAMAZ_TERTIP_VAKITLER = [
            {
                id: 'serbest', i18n: 'tertip_vakit_serbest',
                parts: [
                    { id: 'serbest_2', totalRakat: 2, zammCount: 2, isSunnah: false, pairIndependent: false, labelKey: 'tertip_part_2r' },
                    { id: 'serbest_3', totalRakat: 3, zammCount: 3, isSunnah: true,  pairIndependent: false, labelKey: 'tertip_part_3r' },
                    { id: 'serbest_4', totalRakat: 4, zammCount: 4, isSunnah: true,  pairIndependent: true,  labelKey: 'tertip_part_4r' }
                ]
            },
            {
                id: 'sabah', i18n: 'tertip_vakit_sabah',
                parts: [
                    { id: 'sabah_sunnet', totalRakat: 2, zammCount: 2, isSunnah: true,  pairIndependent: false, recommended: [109, 112], labelKey: 'tertip_part_sunnet_2', noteKey: 'tertip_note_sabah_sunnet' },
                    { id: 'sabah_farz',   totalRakat: 2, zammCount: 2, isSunnah: false, pairIndependent: false, labelKey: 'tertip_part_farz_2',   noteKey: 'tertip_note_sabah_farz' }
                ]
            },
            {
                id: 'ogle', i18n: 'tertip_vakit_ogle',
                parts: [
                    { id: 'ogle_ilk_sunnet', totalRakat: 4, zammCount: 4, isSunnah: true,  pairIndependent: true,  recommended: [109, 112, 113, 114], labelKey: 'tertip_part_ilk_sunnet_4', noteKey: 'tertip_note_ogle_ilk_sunnet' },
                    { id: 'ogle_farz',       totalRakat: 4, zammCount: 2, isSunnah: false, pairIndependent: false, labelKey: 'tertip_part_farz_4',       noteKey: 'tertip_note_farz_4' },
                    { id: 'ogle_son_sunnet', totalRakat: 2, zammCount: 2, isSunnah: true,  pairIndependent: false, recommended: [113, 114], labelKey: 'tertip_part_son_sunnet_2', noteKey: 'tertip_note_son_sunnet' }
                ]
            },
            {
                id: 'ikindi', i18n: 'tertip_vakit_ikindi',
                parts: [
                    { id: 'ikindi_sunnet', totalRakat: 4, zammCount: 4, isSunnah: true,  pairIndependent: true,  gayriMuekkede: true, labelKey: 'tertip_part_sunnet_4', noteKey: 'tertip_note_gayri_4' },
                    { id: 'ikindi_farz',   totalRakat: 4, zammCount: 2, isSunnah: false, pairIndependent: false, labelKey: 'tertip_part_farz_4', noteKey: 'tertip_note_farz_4' }
                ]
            },
            {
                id: 'aksam', i18n: 'tertip_vakit_aksam',
                parts: [
                    { id: 'aksam_farz',   totalRakat: 3, zammCount: 2, isSunnah: false, pairIndependent: false, labelKey: 'tertip_part_farz_3',   noteKey: 'tertip_note_farz_3' },
                    { id: 'aksam_sunnet', totalRakat: 2, zammCount: 2, isSunnah: true,  pairIndependent: false, recommended: [109, 112], labelKey: 'tertip_part_sunnet_2', noteKey: 'tertip_note_aksam_sunnet' }
                ]
            },
            {
                id: 'yatsi', i18n: 'tertip_vakit_yatsi',
                parts: [
                    { id: 'yatsi_ilk_sunnet', totalRakat: 4, zammCount: 4, isSunnah: true,  pairIndependent: true,  gayriMuekkede: true, labelKey: 'tertip_part_ilk_sunnet_4', noteKey: 'tertip_note_gayri_4' },
                    { id: 'yatsi_farz',       totalRakat: 4, zammCount: 2, isSunnah: false, pairIndependent: false, labelKey: 'tertip_part_farz_4', noteKey: 'tertip_note_farz_4' },
                    { id: 'yatsi_son_sunnet', totalRakat: 2, zammCount: 2, isSunnah: true,  pairIndependent: false, recommended: [113, 114], labelKey: 'tertip_part_son_sunnet_2', noteKey: 'tertip_note_son_sunnet' }
                ]
            },
            {
                id: 'vitr', i18n: 'tertip_vakit_vitr',
                parts: [
                    { id: 'vitr_vacip', totalRakat: 3, zammCount: 3, isSunnah: true, pairIndependent: false, labelKey: 'tertip_part_vitr_3', noteKey: 'tertip_note_vitr' }
                ]
            }
        ];

        const NAMAZ_TERTIP_STORAGE_KEY = 'zikir_namaz_tertip_v1';

        function getNamazSureMeta(sureNo) {
            const no = Number(sureNo) || 0;
            return NAMAZ_TERTIP_SURELER.find(s => s.no === no) || null;
        }

        function getNamazSureAd(sureNo) {
            const no = Number(sureNo) || 0;
            const fallback = no > 0
                ? (() => {
                    const v = (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t('tertip_sure_no', { n: no }) : '';
                    return (v && v !== 'tertip_sure_no') ? v : String(no);
                })()
                : '';
            const pool = (typeof prayerPool !== 'undefined' && Array.isArray(prayerPool)) ? prayerPool : [];
            const key = 'k' + String(no).padStart(5, '0');
            const altIds = ({ 112: 'd00012', 113: 'd00013', 114: 'd00014' })[no];
            const prayer = pool.find(p => p && String(p.id) === key)
                || (altIds ? pool.find(p => p && String(p.id) === altIds) : null);
            if (prayer) {
                const rawName = (typeof getDuaNameValue === 'function' ? getDuaNameValue(prayer) : '') || String(prayer.name || '');
                const cleaned = String(rawName).replace(/^\d+\.\s*/, '').replace(/\s+s[ûu]resi$/i, '').trim();
                if (cleaned) return cleaned;
            }
            return fallback;
        }

        // Metindeki {{k000NN}} belirteçlerini buluttaki sûre adıyla değiştirir.
        // Ad yalnızca bellekte üretilir; hiçbir yere kaydedilmez.
        function kutsalAdlariCoz(metin) {
            const s = String(metin === undefined || metin === null ? '' : metin);
            if (s.indexOf('{{') === -1) return s;
            return s.replace(/\{\{k(\d{5})\}\}/g, (_, n) => getNamazSureAd(parseInt(n, 10)));
        }
        if (typeof window !== 'undefined') window.kutsalAdlariCoz = kutsalAdlariCoz;

        function isSurahPairAllowed(prevNo, nextNo) {
            const prev = getNamazSureMeta(prevNo);
            const next = getNamazSureMeta(nextNo);
            if (!prev || !next) return false;
            if (next.no <= prev.no) return false;
            // Aid=2833: Arada yalnizca tek sure atlamak mekruhtur; ancak aradaki sure 96. sure gibi uzunsa mekruh degildir.
            if (next.no - prev.no === 2 && (prev.no + 1) !== 96) return false;
            if ((next.ayet - prev.ayet) >= 3) return false;
            return true;
        }

        // Aid=4908 (Halebî): 4 rekatlık sünnet/nafilelerde 3. rekat müstakil bir bölüme başlangıçtır;
        // 2. rekattan 3+ ayet uzun olması mekruh değildir (ör. 107 → 108 → 109 → 110. sûre).
        function isRakat3ContinuationAllowed(r2No, r3No) {
            const prev = getNamazSureMeta(r2No);
            const next = getNamazSureMeta(r3No);
            if (!prev || !next) return false;
            if (next.no <= prev.no) return false;
            if (next.no - prev.no === 2 && (prev.no + 1) !== 96) return false;
            return true;
        }

        function canCompleteChain(startNo, stepsRemaining, knownNos) {
            if (stepsRemaining <= 0) return true;
            const list = Array.isArray(knownNos) ? knownNos : [];
            const nexts = list.filter(n => isSurahPairAllowed(startNo, n));
            if (stepsRemaining === 1) return nexts.length > 0;
            return nexts.some(n => canCompleteChain(n, stepsRemaining - 1, list));
        }

        // Saf tertip fıkıh motoru: 10x10 Okunur / Okunmaz tablosu ve Aid=2833 ile uyumlu olarak
        // önceki rekatta okunan sûreye ve kullanıcının bildiği sûrelere göre seçenekleri üretir.
        function getNextRakatOptions(prevNo, knownNos, opts) {
            const prev = getNamazSureMeta(prevNo);
            const knownSet = new Set(
                (Array.isArray(knownNos) ? knownNos : [])
                    .map(Number)
                    .filter(n => !!getNamazSureMeta(n))
            );
            const sortedKnown = NAMAZ_TERTIP_SURELER.map(s => s.no).filter(n => knownSet.has(n));
            const strict = [];
            const repeatAllowed = [];
            const excluded = [];
            if (!prev) return { prev: null, strict, repeatAllowed, excluded, fallbackRepeat: [] };

            for (const n of sortedKnown) {
                const cand = getNamazSureMeta(n);
                if (!cand) continue;
                if (isSurahPairAllowed(prev.no, cand.no)) {
                    strict.push(cand.no);
                } else if (cand.no < prev.no) {
                    excluded.push({ no: cand.no, reason: 'backwards' });
                } else if (cand.no === prev.no) {
                    excluded.push({ no: cand.no, reason: 'same' });
                } else if (cand.no - prev.no === 2 && (prev.no + 1) !== 96) {
                    excluded.push({ no: cand.no, reason: 'skip_one' });
                } else {
                    excluded.push({ no: cand.no, reason: 'too_long' });
                }
            }
            return { prev, strict, repeatAllowed, excluded, fallbackRepeat: [] };
        }

        function getNamazTertipBilgisi(item) {
            if (!item) return null;
            const id = String(item.prayerId || item.id || '');
            let number = /^k00(09[3-7]|099|10[0-9]|11[0-4])$/.test(id) ? Number(id.slice(1))
                : ({ d00012: 112, d00013: 113, d00014: 114 })[id];
            if (!number && item.sure != null) {
                const sNo = Number(item.sure);
                if (getNamazSureMeta(sNo)) number = sNo;
            }
            if (!number) return null;
            const kural = NAMAZ_TERTIP_KURALLARI.find(r => r.no === number);
            if (kural) {
                const okunabilir = kural.okunabilir.map(getNamazSureAd).filter(Boolean);
                return {
                    no: kural.no,
                    sure: getNamazSureAd(kural.no),
                    ayet: kural.ayet,
                    okunabilir,
                    okunabilirNolar: kural.okunabilir.slice(),
                    aciklama: kutsalAdlariCoz(kural.aciklama)
                };
            }
            const meta = getNamazSureMeta(number);
            if (!meta) return null;
            const opts = getNextRakatOptions(number, NAMAZ_TERTIP_SURELER.map(s => s.no), { isSunnah: false });
            const okunabilir = opts.strict.map(getNamazSureAd).filter(Boolean);
            return {
                no: meta.no,
                sure: getNamazSureAd(meta.no),
                ayet: meta.ayet,
                okunabilir,
                okunabilirNolar: opts.strict.slice(),
                aciklama: `1. rekatta ${getNamazSureAd(meta.no)} (${meta.ayet} ayet) okunduysa; 2. rekatta mushaf sırasına, tek sûre atlamama ve en fazla +2 ayet kuralına uygun sonraki sûreler okunabilir.`
            };
        }


        const _tertipState = {
            step: 'setup',
            viewTab: 'steps',
            draftKnown: new Set(),
            known: [],
            vakitId: 'serbest',
            partId: 'serbest_2',
            rakats: [null, null, null, null],
            restartAtRakat3: false
        };

        function tertipSetViewTab(tab) {
            _tertipState.viewTab = (tab === 'matrix') ? 'matrix' : 'steps';
            renderNamazTertipModal();
        }

        function loadKnownNamazSurahs() {
            try {
                const raw = localStorage.getItem(NAMAZ_TERTIP_STORAGE_KEY);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                if (!parsed || !Array.isArray(parsed.known)) return null;
                const valid = NAMAZ_TERTIP_SURELER.map(s => s.no).filter(n => parsed.known.includes(n));
                return valid.length ? valid : null;
            } catch (_) {
                return null;
            }
        }

        function saveKnownNamazSurahs(arr) {
            const valid = NAMAZ_TERTIP_SURELER.map(s => s.no).filter(n => (Array.isArray(arr) ? arr : []).includes(n));
            try {
                localStorage.setItem(NAMAZ_TERTIP_STORAGE_KEY, JSON.stringify({ known: valid }));
            } catch (_) { }
            return valid;
        }

        function getActiveTertipProfile() {
            const vakit = NAMAZ_TERTIP_VAKITLER.find(v => v.id === _tertipState.vakitId) || NAMAZ_TERTIP_VAKITLER[0];
            const part = vakit.parts.find(p => p.id === _tertipState.partId) || vakit.parts[0];
            _tertipState.vakitId = vakit.id;
            _tertipState.partId = part.id;
            return { vakit, part };
        }

        function sanitizeTertipSelectionForProfile() {
            const { part } = getActiveTertipProfile();
            const r1 = _tertipState.rakats[0];
            if (r1 == null) return;
            if (_tertipState.known.length === 1) {
                if (!_tertipState.known.includes(r1)) _tertipState.rakats = [null, null, null, null];
                return;
            }
            const r1Steps = part.pairIndependent ? 1 : (part.zammCount - 1);
            if (!_tertipState.known.includes(r1) || !canCompleteChain(r1, r1Steps, _tertipState.known)) {
                _tertipState.rakats = [null, null, null, null];
            }
        }

        function openNamazTertipModal(selectedNo) {
            closeAll();
            const saved = loadKnownNamazSurahs();
            const parsed = Number(selectedNo);
            if (saved && saved.length) {
                _tertipState.known = saved;
                _tertipState.draftKnown = new Set(saved);
                _tertipState.step = 'planner';
                if (getNamazSureMeta(parsed) && saved.includes(parsed)) {
                    _tertipState.rakats = [parsed, null, null, null];
                }
                sanitizeTertipSelectionForProfile();
            } else if (getNamazSureMeta(parsed)) {
                const def10 = NAMAZ_TERTIP_KURALLARI.map(r => r.no);
                _tertipState.known = saveKnownNamazSurahs(def10.includes(parsed) ? def10 : [parsed, ...def10]);
                _tertipState.draftKnown = new Set(_tertipState.known);
                _tertipState.step = 'planner';
                _tertipState.rakats = [parsed, null, null, null];
                sanitizeTertipSelectionForProfile();
            } else {
                _tertipState.known = [];
                _tertipState.draftKnown = new Set();
                _tertipState.step = 'setup';
                _tertipState.rakats = [null, null, null, null];
            }
            renderNamazTertipModal();
            const modal = document.getElementById('namazTertipModal');
            if (modal) modal.style.display = 'flex';
        }

        function closeNamazTertipModal() {
            const modal = document.getElementById('namazTertipModal');
            if (modal) modal.style.display = 'none';
        }

        function tertipOpenSetup() {
            _tertipState.draftKnown = new Set(_tertipState.known);
            _tertipState.step = 'setup';
            renderNamazTertipModal();
        }

        function tertipToggleKnown(no) {
            const n = Number(no);
            if (!getNamazSureMeta(n)) return;
            if (_tertipState.draftKnown.has(n)) _tertipState.draftKnown.delete(n);
            else _tertipState.draftKnown.add(n);
            renderNamazTertipModal();
        }

        function tertipSelectPreset(mode) {
            if (mode === 'last10') {
                _tertipState.draftKnown = new Set(NAMAZ_TERTIP_KURALLARI.map(r => r.no));
            } else if (mode === 'all') {
                _tertipState.draftKnown = new Set(NAMAZ_TERTIP_SURELER.map(s => s.no));
            } else {
                _tertipState.draftKnown = new Set();
            }
            renderNamazTertipModal();
        }

        function tertipConfirmKnown() {
            const chosen = NAMAZ_TERTIP_SURELER.map(s => s.no).filter(n => _tertipState.draftKnown.has(n));
            if (chosen.length === 0) {
                const msg = (typeof window !== 'undefined' && window.t) ? (window.t('tertip_need_one') || 'Lütfen en az 1 sûre seçin') : 'Lütfen en az 1 sûre seçin';
                if (typeof showToast === 'function') showToast(msg);
                return;
            }
            _tertipState.known = saveKnownNamazSurahs(chosen);
            _tertipState.rakats = [null, null, null, null];
            _tertipState.step = 'planner';
            renderNamazTertipModal();
        }

        function tertipSelectVakit(vakitId) {
            const vakit = NAMAZ_TERTIP_VAKITLER.find(v => v.id === vakitId);
            if (!vakit) return;
            _tertipState.vakitId = vakit.id;
            _tertipState.partId = vakit.parts[0].id;
            _tertipState.restartAtRakat3 = false;
            _tertipState.rakats = [null, null, null, null];
            renderNamazTertipModal();
        }

        function tertipSelectPart(partId) {
            const vakit = NAMAZ_TERTIP_VAKITLER.find(v => v.id === _tertipState.vakitId) || NAMAZ_TERTIP_VAKITLER[0];
            const part = vakit.parts.find(p => p.id === partId);
            if (!part) return;
            _tertipState.partId = part.id;
            _tertipState.restartAtRakat3 = false;
            _tertipState.rakats = [null, null, null, null];
            renderNamazTertipModal();
        }

        function tertipSelectRakat(idx, sureNo) {
            const i = Number(idx);
            const n = Number(sureNo);
            if (!(i >= 0 && i <= 3) || !getNamazSureMeta(n)) return;
            _tertipState.rakats[i] = n;
            for (let j = i + 1; j < 4; j++) _tertipState.rakats[j] = null;
            renderNamazTertipModal();
        }

        function tertipContinueTo34() {
            const r1 = _tertipState.rakats[0];
            const r2 = _tertipState.rakats[1];
            _tertipState.vakitId = 'serbest';
            _tertipState.partId = 'serbest_4';
            _tertipState.restartAtRakat3 = false;
            _tertipState.rakats = [r1, r2, null, null];
            renderNamazTertipModal();
        }

        function tertipToggleRestartRakat3() {
            _tertipState.restartAtRakat3 = !_tertipState.restartAtRakat3;
            _tertipState.rakats[2] = null;
            _tertipState.rakats[3] = null;
            renderNamazTertipModal();
        }

        function tertipResetSelection() {
            _tertipState.rakats = [null, null, null, null];
            renderNamazTertipModal();
        }

        function tertipApplyRecommended() {
            const { part } = getActiveTertipProfile();
            if (!Array.isArray(part.recommended) || part.recommended.length !== part.zammCount) return;
            if (!part.recommended.every(n => _tertipState.known.includes(n))) return;
            _tertipState.restartAtRakat3 = false;
            _tertipState.rakats = [
                part.recommended[0] || null,
                part.recommended[1] || null,
                part.recommended[2] || null,
                part.recommended[3] || null
            ];
            renderNamazTertipModal();
        }

        function selectNamazTertipSure(no) {
            const n = Number(no);
            if (!getNamazSureMeta(n)) return;
            if (!_tertipState.known.length) {
                const saved = loadKnownNamazSurahs();
                const def10 = NAMAZ_TERTIP_KURALLARI.map(r => r.no);
                _tertipState.known = saved || saveKnownNamazSurahs(def10.includes(n) ? def10 : [n, ...def10]);
            }
            _tertipState.step = 'planner';
            _tertipState.rakats = [n, null, null, null];
            sanitizeTertipSelectionForProfile();
            renderNamazTertipModal();
        }

        function renderNamazTertipModal() {
            const _tT = (k, fb, params) => {
                if (typeof window !== 'undefined' && window.t) {
                    const v = window.t(k, params);
                    if (v && v !== k) return kutsalAdlariCoz(v);
                }
                let out = fb;
                if (params && typeof out === 'string') {
                    Object.entries(params).forEach(([pk, pv]) => { out = out.replaceAll('{' + pk + '}', String(pv)); });
                }
                return kutsalAdlariCoz(out);
            };
            try {
                document.querySelectorAll('#namazTertipModal [data-i18n]').forEach(el => {
                    if (el.children.length === 0 && typeof window !== 'undefined' && typeof window.t === 'function') {
                        el.textContent = window.t(el.getAttribute('data-i18n'));
                    }
                });
            } catch (_) { }
            const setupView = document.getElementById('tertipSetupView');
            const plannerView = document.getElementById('tertipPlannerView');
            const ayetUnit = _tT('tertip_ayat_unit', 'Ayet');

            if (_tertipState.step === 'setup') {
                if (setupView) setupView.style.display = 'block';
                if (plannerView) plannerView.style.display = 'none';
                const grid = document.getElementById('tertipKnownGrid');
                if (grid) {
                    grid.innerHTML = NAMAZ_TERTIP_SURELER.map(s => {
                        const active = _tertipState.draftKnown.has(s.no);
                        const title = String(getNamazSureAd(s.no));
                        const prefix = title === String(s.no) || title.startsWith(s.no + '.') || title.startsWith(s.no + ' ') ? '' : s.no + '.';
                        return `<button type="button" class="tertip-surah-btn${active ? ' active' : ''}" data-on-click="tertipToggleKnown" data-arg0="${s.no}"><span><span class="tertip-surah-no">${active ? '✓ ' : ''}${prefix}</span>${escapeHtml(title)}</span><span class="tertip-surah-ayet">${s.ayet} ${escapeHtml(ayetUnit)}</span></button>`;
                    }).join('');
                }
                const btn = document.getElementById('tertipContinueBtn');
                if (btn) {
                    const n = _tertipState.draftKnown.size;
                    btn.textContent = _tT('tertip_continue_btn', `Devam Et (${n} sûre) →`, { n });
                }
                return;
            }

            if (setupView) setupView.style.display = 'none';
            if (plannerView) plannerView.style.display = 'block';

            const knownSum = document.getElementById('tertipKnownSummary');
            if (knownSum) {
                knownSum.textContent = _tT('tertip_known_count', `Bildiğiniz sûreler: ${_tertipState.known.length}`, { n: _tertipState.known.length });
            }

            const tabStepsBtn = document.getElementById('tertipTabStepsBtn');
            const tabMatrixBtn = document.getElementById('tertipTabMatrixBtn');
            const stepsSection = document.getElementById('tertipStepsSection');
            const matrixContainer = document.getElementById('tertipMatrixContainer');
            const isMatrix = _tertipState.viewTab === 'matrix';
            if (tabStepsBtn) tabStepsBtn.classList.toggle('active', !isMatrix);
            if (tabMatrixBtn) tabMatrixBtn.classList.toggle('active', isMatrix);
            if (stepsSection) stepsSection.style.display = isMatrix ? 'none' : 'block';
            if (matrixContainer) {
                matrixContainer.style.display = isMatrix ? 'block' : 'none';
                if (isMatrix) {
                    const okLabel = _tT('tertip_cell_ok', 'Okunur');
                    const noLabel = _tT('tertip_cell_no', 'Okunmaz');
                    const headCols = _tertipState.known.map(n => {
                        const m = getNamazSureMeta(n);
                        return `<th>${escapeHtml(getNamazSureAd(n))}<br><span style="opacity:0.65; font-weight:600;">(${m ? m.ayet : 0} ${escapeHtml(ayetUnit)})</span></th>`;
                    }).join('');
                    const bodyRows = _tertipState.known.map(rowNo => {
                        const rm = getNamazSureMeta(rowNo);
                        const cells = _tertipState.known.map(colNo => {
                            const allowed = isSurahPairAllowed(rowNo, colNo);
                            return `<td class="${allowed ? 'tertip-cell-ok' : 'tertip-cell-no'}">${escapeHtml(allowed ? okLabel : noLabel)}</td>`;
                        }).join('');
                        return `<tr><th>${rowNo}. ${escapeHtml(getNamazSureAd(rowNo))} <span style="opacity:0.65; font-weight:600;">(${rm ? rm.ayet : 0})</span></th>${cells}</tr>`;
                    }).join('');
                    matrixContainer.innerHTML = `<div class="tertip-matrix-wrap"><table class="tertip-matrix"><thead><tr><th>1. ↓ / 2. →</th>${headCols}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
                    return;
                }
            }

            const { vakit, part } = getActiveTertipProfile();

            const vakitBar = document.getElementById('tertipVakitBar');
            if (vakitBar) {
                vakitBar.innerHTML = NAMAZ_TERTIP_VAKITLER.map(v => {
                    const active = v.id === vakit.id;
                    return `<button type="button" class="tertip-pill${active ? ' active' : ''}" data-on-click="tertipSelectVakit" data-arg0="${escapeHtml(v.id)}">${escapeHtml(_tT(v.i18n, v.id))}</button>`;
                }).join('');
            }

            const partBar = document.getElementById('tertipPartBar');
            if (partBar) {
                partBar.innerHTML = vakit.parts.map(p => {
                    const active = p.id === part.id;
                    return `<button type="button" class="tertip-pill${active ? ' active' : ''}" data-on-click="tertipSelectPart" data-arg0="${escapeHtml(p.id)}">${escapeHtml(_tT(p.labelKey, p.id))}</button>`;
                }).join('');
            }

            const noteEl = document.getElementById('tertipPrayerNote');
            if (noteEl) {
                const canRec = Array.isArray(part.recommended)
                    && part.recommended.length === part.zammCount
                    && part.recommended.every(n => _tertipState.known.includes(n));
                if (part.noteKey || canRec) {
                    noteEl.style.display = 'block';
                    const noteText = part.noteKey ? `<div>ℹ️ ${escapeHtml(_tT(part.noteKey, ''))}</div>` : '';
                    const recBtn = canRec
                        ? `<button type="button" class="tertip-pill" style="margin-top:6px;" data-on-click="tertipApplyRecommended">✨ ${escapeHtml(_tT('tertip_apply_sunnah_rec', 'Sünnet Önerisini Uygula'))} (${escapeHtml(part.recommended.map(getNamazSureAd).join(' → '))})</button>`
                        : '';
                    noteEl.innerHTML = noteText + recBtn;
                } else {
                    noteEl.style.display = 'none';
                    noteEl.innerHTML = '';
                }
            }

            const stepsEl = document.getElementById('tertipStepsContainer');
            if (!stepsEl) return;

            const rakatLabels = [
                _tT('tertip_first_rakat', '1. Rekat'),
                _tT('tertip_second_rakat', '2. Rekat'),
                _tT('tertip_third_rakat', '3. Rekat'),
                _tT('tertip_fourth_rakat', '4. Rekat')
            ];

            // Özel durum: kullanıcı yalnızca 1 sûre biliyorsa zaruret nedeniyle tüm rekatlarda onu okuyabilir
            if (_tertipState.known.length === 1) {
                const onlyNo = _tertipState.known[0];
                const onlyName = `${onlyNo}. ${escapeHtml(getNamazSureAd(onlyNo))}`;
                let rowsHtml = '';
                for (let r = 0; r < part.totalRakat; r++) {
                    const valText = r < part.zammCount ? onlyName : escapeHtml(_tT('tertip_only_k00001', 'Yalnızca {{k00001}}'));
                    rowsHtml += `<div class="tertip-summary-row"><strong>${escapeHtml(rakatLabels[r])}</strong><span>${valText}</span></div>`;
                }
                stepsEl.innerHTML = `
                    <div class="tertip-note-banner" style="margin-bottom:10px;">ℹ️ ${escapeHtml(_tT('tertip_single_known_note', 'Ezberinizde yalnızca 1 sûre olduğu için tüm rekatlarda bu sûreyi okumanız caizdir (mekruh olmaz).'))}</div>
                    <div class="tertip-summary-card">
                        <div style="font-weight:800; font-size:0.88rem; color:var(--accent); margin-bottom:6px;">🕌 ${escapeHtml(_tT('tertip_summary_title', 'Namaz Planınız'))}</div>
                        ${rowsHtml}
                    </div>`;
                return;
            }

            const r1Steps = part.pairIndependent ? 1 : (part.zammCount - 1);
            const r1Candidates = _tertipState.known.filter(n => canCompleteChain(n, r1Steps, _tertipState.known));
            if (r1Candidates.length === 0) {
                stepsEl.innerHTML = `<div class="tertip-blocked-box">✗ ${escapeHtml(_tT('tertip_no_valid_chain', 'Seçtiğiniz sûrelerle bu namaz için tertibe uygun bir sıralama oluşturulamıyor; lütfen Sûreleri Düzenle bölümünden daha fazla sûre ekleyin.'))}</div>`;
                return;
            }

            let html = '';

            // 1. Rekat: yalnız kalan rekatları tamamlayabilen sûreler (örn. 114. sûre gizlenir)
            const r1Sel = _tertipState.rakats[0];
            const filteredOutR1 = _tertipState.known.filter(n => !r1Candidates.includes(n));
            const r1HintHtml = filteredOutR1.length
                ? `<div class="tertip-skipped-box">ℹ️ ${escapeHtml(_tT('tertip_r1_filtered_hint', 'Devamı kalmadığı için bu rekatta gizlenenler:'))} ${escapeHtml(filteredOutR1.map(getNamazSureAd).join(', '))}</div>`
                : '';

            html += `<div class="tertip-step-card">
                <div class="tertip-step-head">
                    <span>1️⃣ ${escapeHtml(rakatLabels[0])}</span>
                    <span style="font-size:0.74rem; opacity:0.8;">${r1Sel ? `${r1Sel}. ${escapeHtml(getNamazSureAd(r1Sel))}` : escapeHtml(_tT('tertip_pick_prompt', 'Sûre seçin'))}</span>
                </div>
                <div class="tertip-chips">${r1Candidates.map(n => {
                    const sel = r1Sel === n;
                    return `<button type="button" class="tertip-option-chip${sel ? ' selected' : ''}" data-on-click="tertipSelectRakat" data-arg0="0" data-arg1="${n}">${n}. ${escapeHtml(getNamazSureAd(n))}</button>`;
                }).join('')}</div>
                ${r1HintHtml}
            </div>`;

            // 2..zammCount. Rekatlar
            for (let idx = 1; idx < part.zammCount; idx++) {
                const prevSel = _tertipState.rakats[idx - 1];
                if (!prevSel) break;

                const isPairR3 = (idx === 2 && part.pairIndependent);
                const remainingInChain = part.pairIndependent
                    ? (idx === 2 ? 1 : 0)
                    : ((part.zammCount - 1) - idx);
                const curSel = _tertipState.rakats[idx];

                let candidates = [];
                let toggleHtml = '';
                let skippedItems = [];

                if (isPairR3) {
                    const cont3 = _tertipState.known.filter(n => isRakat3ContinuationAllowed(prevSel, n) && canCompleteChain(n, 1, _tertipState.known));
                    const fresh3 = _tertipState.known.filter(n => canCompleteChain(n, 1, _tertipState.known));
                    if (!_tertipState.restartAtRakat3 && cont3.length > 0) {
                        candidates = cont3;
                        toggleHtml = `<label style="display:flex; align-items:center; gap:6px; font-size:0.74rem; margin-bottom:8px; cursor:pointer; opacity:0.9;"><input type="checkbox" data-on-change="tertipToggleRestartRakat3" style="width:15px; height:15px; margin:0;"><span>${escapeHtml(_tT('tertip_restart_r3_label', '3. rekatta baştan başla (sünnette her 2 rekat müstakildir)'))}</span></label>`;
                    } else {
                        candidates = fresh3;
                        if (cont3.length === 0) {
                            toggleHtml = `<div class="tertip-note-banner" style="margin-bottom:8px;">ℹ️ ${escapeHtml(_tT('tertip_auto_restart_r3_note', 'Sünnetlerde her 2 rekat müstakil bir namaz sayıldığı için 3. rekatta baştan başlayabilirsiniz.'))}</div>`;
                        } else {
                            toggleHtml = `<label style="display:flex; align-items:center; gap:6px; font-size:0.74rem; margin-bottom:8px; cursor:pointer; opacity:0.9;"><input type="checkbox" checked data-on-change="tertipToggleRestartRakat3" style="width:15px; height:15px; margin:0;"><span>${escapeHtml(_tT('tertip_restart_r3_label', '3. rekatta baştan başla (sünnette her 2 rekat müstakildir)'))}</span></label>`;
                        }
                    }
                } else {
                    const res = getNextRakatOptions(prevSel, _tertipState.known, { isSunnah: part.isSunnah });
                    candidates = res.strict.filter(n => canCompleteChain(n, remainingInChain, _tertipState.known));
                    skippedItems = res.excluded.filter(e => e.reason === 'skip_one' || e.reason === 'too_long').slice(0, 4);
                }

                let chipsHtml = '';
                if (candidates.length === 0) {
                    chipsHtml = `<div class="tertip-blocked-box">✗ ${escapeHtml(_tT('tertip_cell_no', 'Okunmaz'))} — ${escapeHtml(_tT('tertip_none_after', 'Bu sûreden sonra tertibe uygun sûre kalmıyor; önceki rekatta daha erken bir sûre seçin.'))}</div>`;
                } else {
                    chipsHtml = candidates.map(n => {
                        const sel = curSel === n;
                        return `<button type="button" class="tertip-option-chip${sel ? ' selected' : ''}" data-on-click="tertipSelectRakat" data-arg0="${idx}" data-arg1="${n}">${n}. ${escapeHtml(getNamazSureAd(n))}</button>`;
                    }).join('');
                }

                let skippedHtml = '';
                if (skippedItems.length) {
                    const rSkipOne = _tT('tertip_reason_skip_one', 'tek sûre atlama');
                    const rTooLong = _tT('tertip_reason_too_long', '3+ ayet uzun');
                    const partsText = skippedItems.map(e => `${getNamazSureAd(e.no)} (${e.reason === 'skip_one' ? rSkipOne : rTooLong})`).join(', ');
                    skippedHtml = `<div>ℹ️ ${escapeHtml(_tT('tertip_skipped_note', 'Atlanan:'))} ${escapeHtml(partsText)}</div>`;
                }

                html += `<div class="tertip-step-card">
                    <div class="tertip-step-head">
                        <span>${idx + 1}️⃣ ${escapeHtml(rakatLabels[idx])}</span>
                        <span style="font-size:0.74rem; opacity:0.8;">${curSel ? `${curSel}. ${escapeHtml(getNamazSureAd(curSel))}` : escapeHtml(_tT('tertip_pick_prompt', 'Sûre seçin'))}</span>
                    </div>
                    ${toggleHtml}
                    <div class="tertip-chips">${chipsHtml}</div>
                    ${skippedHtml ? `<div class="tertip-skipped-box">${skippedHtml}</div>` : ''}
                </div>`;
            }

            // Özet kartı: tüm zamm-ı sûre rekatları seçildiyse
            const allZammChosen = Array.from({ length: part.zammCount }, (_, i) => _tertipState.rakats[i]).every(Boolean);
            if (allZammChosen) {
                let rowsHtml = '';
                for (let r = 0; r < part.totalRakat; r++) {
                    const sNo = r < part.zammCount ? _tertipState.rakats[r] : null;
                    const valText = sNo
                        ? `${sNo}. ${escapeHtml(getNamazSureAd(sNo))}`
                        : escapeHtml(_tT('tertip_only_k00001', 'Yalnızca {{k00001}}'));
                    rowsHtml += `<div class="tertip-summary-row"><strong>${escapeHtml(rakatLabels[r])}</strong><span>${valText}</span></div>`;
                }
                const plan34Btn = (part.id === 'serbest_2')
                    ? `<button type="button" class="btn-primary" data-on-click="tertipContinueTo34" style="flex:1; background:var(--accent); color:#fff; font-weight:800; padding:10px; font-size:0.8rem; border-radius:11px; border:none; cursor:pointer;">${escapeHtml(_tT('tertip_plan_3_4_btn', '3. ve 4. Rekatı da Planla →'))}</button>`
                    : '';
                html += `<div class="tertip-summary-card">
                    <div style="font-weight:800; font-size:0.88rem; color:var(--accent); margin-bottom:6px;">🕌 ${escapeHtml(_tT('tertip_summary_title', 'Namaz Planınız'))}</div>
                    ${rowsHtml}
                    <div style="display:flex; gap:8px; margin-top:10px;">
                        ${plan34Btn}
                        <button type="button" class="tertip-pill" data-on-click="tertipResetSelection" style="padding:9px 12px;">${escapeHtml(_tT('tertip_clear_plan_btn', 'Seçimi Temizle'))}</button>
                    </div>
                </div>`;
            }

            stepsEl.innerHTML = html;
        }

        async function previewSharedList(sharedListId) {
            if (!await ensureKuranTemplateReady(sharedListId)) return;
            const sl = sharedLists.find(l => l.id === sharedListId);
            if (!sl) return showToast('Liste bulunamadı');

            _previewListId = null;

            document.getElementById('listPreviewTitle').textContent = sl.name;
            document.getElementById('listPreviewAuthor').textContent = sl.createdByEmail || sl.createdBy || '-';
            document.getElementById('listPreviewDate').textContent = sl.createdAt ? new Date(sl.createdAt).toLocaleDateString('tr-TR') : '-';

            const _tPrv = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            const items = (sl.items || []).map(rawIt => resolveDuaItem(rawIt));
            let html = '';
            if (items.length === 0) {
                html = `<div style="opacity:0.7; padding:10px;">${_tPrv('empty_list_no_dua')}</div>`;
            } else {
                html = items.map((it, idx) => `
                    <div style="background:rgba(0,0,0,0.3); border-radius:14px; padding:14px; margin-bottom:10px; border:1px solid rgba(255,255,255,0.08);">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                            <b style="color:var(--accent); font-size:0.95rem;">${idx + 1}. ${escapeHtml(getDuaNameValue(it) || _tPrv('default_prayer_name'))}</b>
                            <span style="font-size:0.75rem; opacity:0.6; background:rgba(255,255,255,0.1); padding:3px 10px; border-radius:20px;">${_tPrv('goal_label')}: ${it.goal || 33}</span>
                        </div>
                        ${getDuaTextValue(it) ? `<div style="font-size:0.88rem; margin-bottom:6px; line-height:1.5; color:var(--text);">${escapeHtml(getDuaTextValue(it))}</div>` : ''}
                        ${getDuaMeaningValue(it) ? `<div style="font-size:0.82rem; opacity:0.65; font-style:italic; line-height:1.4;">${escapeHtml(getDuaMeaningValue(it))}</div>` : `<div style="font-size:0.78rem; opacity:0.4;">${_tPrv('no_meaning_specified')}</div>`}
                    </div>
                `).join('');
            }

            document.getElementById('listPreviewContent').innerHTML = html;
            const actionsEl = document.getElementById('listPreviewActions');
            if (actionsEl) actionsEl.style.display = 'none';
            document.getElementById('listPreviewModal').style.display = 'flex';
        }

        let _libEditPrayerId = null;

        function previewLibraryPrayer(prayerId) {
            let prayer = (prayerPool || []).find(p => String(p.id) === String(prayerId));
            if (!prayer) {
                prayer = getPrivatePrayers().find(p => String(p.id) === String(prayerId));
            }
            if (!prayer) return showToast(window.t ? window.t('prayer_not_found') : 'Dua bulunamadı');

            _previewListId = null;

            const prayerName = getDuaNameValue(prayer) || (window.t ? window.t('default_prayer_name') : 'Dua');
            const prayerText = getDuaTextValue(prayer);
            const prayerMeaning = getDuaMeaningValue(prayer);

            document.getElementById('listPreviewTitle').textContent = prayerName;
            document.getElementById('listPreviewAuthor').parentElement.hidden = true;
            document.getElementById('listPreviewAuthor').textContent = prayer.createdBy || 'system';
            document.getElementById('listPreviewDate').textContent = prayer.createdAt ? new Date(prayer.createdAt).toLocaleDateString() : '-';

            const _tLib = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            const containing = getContainingLists(prayer);
            let html = `
                <div style="background:rgba(0,0,0,0.3); border-radius:14px; padding:14px; border:1px solid rgba(255,255,255,0.08);">
                    ${prayerText ? `<div style="font-size:0.95rem; margin-bottom:10px; line-height:1.6; color:var(--text);"><b>${_tLib('label_text')}</b><br>${escapeHtml(prayerText)}</div>` : `<div style="opacity:0.5; margin-bottom:8px;">${_tLib('no_text_specified')}</div>`}
                    ${prayerMeaning ? `<div style="font-size:0.88rem; opacity:0.7; font-style:italic; line-height:1.5;"><b>${_tLib('label_meaning')}</b><br>${escapeHtml(prayerMeaning)}</div>` : `<div style="opacity:0.4;">${_tLib('no_meaning_specified')}</div>`}
                </div>
                <div style="background:rgba(0,0,0,0.2); border-radius:14px; padding:14px; border:1px solid rgba(255,255,255,0.08); margin-top:10px;">
                    <div style="font-size:0.85rem; font-weight:bold; margin-bottom:8px;">${_tLib('containing_lists_label')}${containing.length ? ` (${containing.length})` : ''}</div>
                    ${containing.length
                        ? `<div style="font-size:0.85rem; opacity:0.85; line-height:1.7;">${containing.map(n => escapeHtml(n)).join(' • ')}</div>`
                        : `<div style="font-size:0.8rem; opacity:0.5;">${_tLib('no_containing_lists')}</div>`}
                </div>
            `;

            document.getElementById('listPreviewContent').innerHTML = html;
            const actionsEl = document.getElementById('listPreviewActions');
            if (actionsEl) {
                actionsEl.classList.add('browse-preview-actions');
                actionsEl.replaceChildren();
                const read = document.createElement('button'); read.className = 'btn-primary'; read.textContent = window.t('browse_start');
                read.onclick = () => { closeListPreview(); startSinglePrayer(prayerId); };
                const add = document.createElement('button'); add.className = 'choose-list-button'; add.textContent = window.t('browse_add');
                add.onclick = () => chooseSinglePrayerList(prayerId);
                actionsEl.append(read, add);
                if (getPrivatePrayers().some(p => String(p.id) === String(prayerId))) {
                    const edit = document.createElement('button'); edit.className = 'choose-list-button'; edit.textContent = window.t('btn_edit');
                    edit.onclick = () => { closeListPreview(); editPrivatePrayer(prayerId); }; actionsEl.appendChild(edit);
                }
                actionsEl.style.display = 'grid';
            }
            document.getElementById('listPreviewModal').style.display = 'flex';
        }



        function renderActiveListRows() {
            const listRowsEl = document.getElementById('listRows');
            if (!listRowsEl) return;
            ensureStateLists();
            syncActiveListIntoState();
            const activeList = getActiveList();
            const activeListName = activeList ? activeList.name : 'Aktif Liste';
            const activeItems = Array.isArray(state.items) ? state.items : [];

            let html = `<div style="font-size:0.85rem; font-weight:bold; opacity:0.8; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:8px 12px; border-radius:10px;">
                <span>📌 Seçili Liste: <span style="color:var(--accent);">${escapeHtml(activeListName)}</span></span>
                <span class="list-badge">${activeItems.length} ${window.t ? window.t('prayers_suffix') : 'Dua'}</span>
            </div>`;

            if (activeItems.length > 0) {
                html += activeItems.map((rawIt, i) => {
                    const it = resolveDuaItem(rawIt);
                    return `
                    <div class="list-item compact" data-idx="${i}">
                        <span class="drag-grip" title="Basılı tutup sürükleyerek taşı" aria-hidden="true"></span>
                        <span class="order-num">${i + 1}</span>
                        <div class="list-info">
                            <div class="list-info-title">${escapeHtml(it.name)}</div>
                            <div class="list-info-meta">
                                <span class="list-badge">Hedef: ${it.goal}</span>
                                ${it.count > 0 ? `<span style="opacity:0.6">• Okunan: ${it.count}</span>` : ''}
                            </div>
                        </div>
                        <div class="list-actions">
                            <button class="mini-btn list-remove-btn" style="color:#e74c3c; border-color:rgba(231,76,60,0.3);" data-on-click="deleteDuaAt" data-arg0="${i}" title="Listeden çıkar" aria-label="Listeden çıkar">−</button>
                        </div>
                    </div>`;
                }).join('');
            } else {
                html += '<div style="opacity:0.75; padding:16px; text-align:center; border:1px dashed rgba(255,255,255,.2); border-radius:14px;">Bu listede henüz dua yok. Aşağıdaki butonla Dua Deposundan kolayca dua ekleyebilirsiniz.</div>';
            }

            html += `<div style="text-align: center; margin-top: 15px;">
                        <button class="btn-primary" style="background:var(--accent); color:white; border:none; padding:12px; font-weight:bold;" data-on-click="openPrayerPickerModal">➕ Dua Deposundan Dua Ekle</button>
                     </div>`;

            listRowsEl.innerHTML = html;
        }

