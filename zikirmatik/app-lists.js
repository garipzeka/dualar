        // ─── Sekme sistemi ───────────────────────────────────────────────────
        let _currentListTab = 'listelerim';
        let _editingListId = null;

        // Liste düzenleyicideki "+ Dua Ekle" seçim panelini açar/kapatır
        function toggleEditorAddChooser() {
            const c = document.getElementById('editorAddChooser');
            if (!c) return;
            c.style.display = (c.style.display === 'none') ? '' : 'none';
        }

        // "Depodan Seç": yalnızca hazır/kişisel dua seçim listesi gösterilir
        function editorAddFromDepot() {
            const c = document.getElementById('editorAddChooser');
            if (c) c.style.display = 'none';
            depotSelectedIds.clear();
            depotSelectedGoals.clear();
            window._depotAddExplicitOpen = false;
            switchListTab('depo');
        }

        // "Yazarak Ekle": depo sekmesindeki "+ Dua Ekle" formu bu liste için açılır
        function editorAddWriteNew() {
            const c = document.getElementById('editorAddChooser');
            if (c) c.style.display = 'none';
            window._depotAddExplicitOpen = true;
            switchListTab('depo');
            if (typeof toggleDepotAddForm === 'function') toggleDepotAddForm(true);
        }

        // Düzenlenen listenin istatistiklerini aç (kartlardaki 📊 butonu buraya taşındı)
        function openEditorListStats() {
            if (_editingListId) openStats(_editingListId, false);
        }

        function switchListTab(tab) {
            _currentListTab = tab;
            ['listelerim','depo'].forEach(t => {
                const btn = document.getElementById('tab-' + t);
                const panel = document.getElementById('panel-' + t);
                if (btn) btn.classList.toggle('active', t === tab);
                if (panel) panel.style.display = t === tab ? '' : 'none';
            });
            if (tab === 'depo') {
                if (typeof _openDepotCategories !== 'undefined' && _openDepotCategories.clear) {
                    _openDepotCategories.clear();
                }
                if (typeof _depotCollapsedDuringSearch !== 'undefined' && _depotCollapsedDuringSearch.clear) {
                    _depotCollapsedDuringSearch.clear();
                }
                const addWrapper = document.getElementById('depotAddWrapper');
                if (addWrapper) {
                    // Liste düzenleyiciden gelindiyse form yalnızca "Yazarak Ekle" ile
                    // bilinçli açıldığında görünür; "Depodan Seç" akışında yalnızca
                    // dua seçim listesi gösterilir.
                    addWrapper.style.display = (_editingListId && !window._depotAddExplicitOpen) ? 'none' : '';
                }
                populateTypeFilters();
                populateDepotTargetList();
                renderDepotByCategory();
                if (typeof updatePrivateAddGuestNotice === 'function') updatePrivateAddGuestNotice();
                if (typeof refreshPublicPrayersBackground === 'function') {
                    refreshPublicPrayersBackground();
                }
                if (driveIsConnected()) {
                    // Kişisel dualar Drive'dan gelir.
                    if (typeof fetchPrivatePrayersFromDrive === 'function') {
                        fetchPrivatePrayersFromDrive().catch(e => console.error(e));
                    }
                } else if (currentUser && currentUser !== 'guest_user') {
                    if (typeof fetchPrivatePrayersFromDrive === 'function') {
                        fetchPrivatePrayersFromDrive().catch(e => console.error(e));
                    }
                }
                // 'Dua Ekle' formu depoya her girişte varsayılan kapalı gelsin
                const addForm = document.getElementById('depotAddForm');
                if (addForm && !window._depotAddExplicitOpen && addForm.style.display !== 'none') {
                    addForm.style.display = 'none';
                    const chevron = document.getElementById('depotAddChevron');
                    if (chevron) chevron.textContent = '▾';
                }
                window._depotAddExplicitOpen = false;
            }
            if (tab === 'listelerim') {
                if (typeof closeListEditor === 'function') closeListEditor();
                renderListManager();
            }
        }

        function getDepotPrayerById(pId) {
            return getFilteredDepotPrayers().find(p => String(p.id) === String(pId)) || null;
        }

        function toggleDepotSelection(pId) {
            const key = String(pId);
            if (depotSelectedIds.has(key)) {
                depotSelectedIds.delete(key);
                depotSelectedGoals.delete(key);
            } else {
                depotSelectedIds.add(key);
                const prayer = getDepotPrayerById(key);
                depotSelectedGoals.set(key, Math.max(1, Number(prayer && prayer.goal) || 33));
            }

            updateDepotSelectionUI();
            renderDepotByCategory();
        }

        function updateDepotSelectedGoal(pId, value) {
            const key = String(pId);
            const goal = parseInt(String(value || '').replace(/\D/g, ''), 10);
            if (!Number.isNaN(goal) && goal > 0) depotSelectedGoals.set(key, goal);
            else depotSelectedGoals.delete(key);
        }

        function updateDepotSelectionUI(filteredCount) {
            const count = depotSelectedIds.size;
            const countEl = document.getElementById('depotMultiCount');
            if (countEl) countEl.textContent = count;

            const filteredEl = document.getElementById('depotFilteredCount');
            if (filteredEl) {
                if (typeof filteredCount === 'number') {
                    filteredEl.textContent = window.t ? window.t('depot_prayers_listed', { n: filteredCount }) : `(${filteredCount} dua listeleniyor)`;
                }
            }

            const clearBtn = document.getElementById('btnClearDepot');
            if (clearBtn) clearBtn.style.display = count > 0 ? '' : 'none';

            const selectAllBtn = document.getElementById('btnSelectAllDepot');
            if (selectAllBtn) {
                const visible = getFilteredDepotPrayers();
                const allVisibleSelected = visible.length > 0 && visible.every(p => depotSelectedIds.has(String(p.id)));
                selectAllBtn.textContent = allVisibleSelected ? (window.t ? window.t('btn_deselect_all') : 'Tümünün Seçimini Kaldır') : (window.t ? window.t('btn_select_all') : 'Tümünü Seç');
            }

            const bottomBar = document.getElementById('depotAddBottomBar');
            if (bottomBar) {
                bottomBar.style.display = count > 0 ? 'block' : 'none';
                const cnt = document.getElementById('depotAddBottomCount');
                if (cnt) cnt.textContent = count > 0 ? `(${count})` : '';
            }
            updateDepotTargetUI();
        }

        // Liste düzenleyicisinden gelindiyse hedef liste sabitlenir. Depo doğrudan
        // açıldıysa kullanıcı mevcut kişisel listelerinden birini seçebilir.
        function populateDepotTargetList() {
            const sel = document.getElementById('depotTargetList');
            const fixed = document.getElementById('depotTargetFixed');
            if (!sel) return;
            const lists = visiblePersonalLists().filter(l => l && l.id !== 'list_sayac' && l.id !== 'list_default' && !l.autoSingleList && !l.virtualSharedList);
            const preferred = _editingListId || state.activeListId;
            const prev = sel.value;
            const ordered = [...lists].sort((a, b) => (b.id === preferred ? 1 : 0) - (a.id === preferred ? 1 : 0));
            sel.innerHTML = ordered.map(l => `<option value="${escapeHtml(l.id)}" style="background-color:#1e293b; color:#f8fafc;">${escapeHtml(getLocalizedListName(l))}</option>`).join('');
            const fixedList = _editingListId ? lists.find(l => l.id === _editingListId) : null;
            sel.value = fixedList
                ? fixedList.id
                : (ordered.some(l => l.id === prev) ? prev
                    : (ordered.some(l => l.id === preferred) ? preferred : (ordered[0] ? ordered[0].id : '')));
            sel.style.display = fixedList ? 'none' : '';
            if (fixed) {
                fixed.style.display = fixedList ? '' : 'none';
                fixed.textContent = fixedList ? getLocalizedListName(fixedList) : '';
            }
            updateDepotTargetUI();
        }

        function updateDepotTargetUI() {
            const sel = document.getElementById('depotTargetList');
            const targetName = (sel && sel.selectedOptions && sel.selectedOptions[0]) ? sel.selectedOptions[0].textContent : '';
            const count = (typeof depotSelectedIds !== 'undefined') ? depotSelectedIds.size : 0;
            const btnTextEl = document.getElementById('depotAddBtnText');
            if (btnTextEl) {
                const _t = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : null;
                const loc = _t('btn_add_selected_prayers', { count: count > 0 ? count : '', name: targetName });
                if (loc) {
                    btnTextEl.innerHTML = escapeHtml(loc);
                } else {
                    btnTextEl.innerHTML = `➕ <span id="depotAddBottomCount">(${count})</span> duayı "<span id="depotTargetName">${escapeHtml(targetName)}</span>" listesine ekle`;
                }
            }
        }

        function normCat(s) {
            return String(s || '')
                .toLowerCase()
                .replace(/['’\-_]/g, ' ')
                .replace(/\s+/g, ' ')
                .replace(/ü/g, 'u')
                .replace(/ı/g, 'i')
                .replace(/ö/g, 'o')
                .replace(/ş/g, 's')
                .replace(/ç/g, 'c')
                .replace(/ğ/g, 'g')
                .trim();
        }

        function getFilteredDepotPrayers() {
            if (typeof kuranHavuzunuUygula === 'function') kuranHavuzunuUygula();
            const query = (document.getElementById('depotSearch')?.value || '').toLowerCase().trim();
            const typeFilter = String(document.getElementById('depotTypeFilter')?.value || '').trim();
            const privPrayers = getPrivatePrayers();
            const allPool = [
                ...(Array.isArray(prayerPool) ? prayerPool : []),
                ...privPrayers.map(p => ({ ...p, _isPrivate: true }))
            ].filter(p => p && p.id);

            const targetNorm = normCat(typeFilter);

            return allPool.filter(p => {
                if (typeFilter) {
                    if (typeFilter === 'Kişisel Dualarım') {
                        if (!p._isPrivate) return false;
                    } else {
                        const pTurNorm = normCat(p.tur || p.category || (p._isPrivate ? 'Kişisel Dualarım' : 'diger'));
                        if (pTurNorm !== targetNorm) return false;
                    }
                }
                if (!query) return true;
                const name = getDuaNameValue(p).toLowerCase();
                const text = getDuaTextValue(p).toLowerCase();
                const meaning = getDuaMeaningValue(p).toLowerCase();
                const origName = String(p.name || '').toLowerCase();
                return name.includes(query) || text.includes(query) || meaning.includes(query) || origName.includes(query);
            });
        }

        function clearDepotSelection() {
            depotSelectedIds.clear();
            depotSelectedGoals.clear();
            const visible = getFilteredDepotPrayers();
            updateDepotSelectionUI(visible.length);
            renderDepotByCategory();
        }

        function selectAllDepotPrayers() {
            const visible = getFilteredDepotPrayers();
            if (!visible.length) return showToast('Seçilecek dua bulunamadı');
            const allVisibleSelected = visible.every(p => depotSelectedIds.has(String(p.id)));
            if (allVisibleSelected) {
                visible.forEach(p => {
                    const key = String(p.id);
                    depotSelectedIds.delete(key);
                    depotSelectedGoals.delete(key);
                });
            } else {
                visible.forEach(p => {
                    const key = String(p.id);
                    depotSelectedIds.add(key);
                    if (!depotSelectedGoals.has(key)) {
                        depotSelectedGoals.set(key, Math.max(1, Number(p.goal) || 33));
                    }
                });
            }
            updateDepotSelectionUI(visible.length);
            renderDepotByCategory();
        }

        async function addSelectedDepotPrayers() {
            if (depotSelectedIds.size === 0) return showToast(window.t ? window.t('toast_select_prayer_first') : 'Önce dua seçin');

            let targetList = null;
            const targetSel = document.getElementById('depotTargetList');
            const chosenTargetId = targetSel ? String(targetSel.value || '') : '';
            if (chosenTargetId) {
                targetList = (state.lists || []).find(l => l && l.id === chosenTargetId && !l.virtualSharedList) || null;
            }
            if (!targetList && _editingListId) {
                targetList = (state.lists || []).find(l => l.id === _editingListId);
            }
            if (!targetList || targetList.virtualSharedList) {
                if (!(await ensureActiveListEditable('dua ekleme'))) return;
                syncActiveListIntoState();
                targetList = getActiveList();
            }
            if (!targetList) return showToast(window.t ? window.t('toast_target_list_not_found') : 'Hedef liste bulunamadı');

            if (!Array.isArray(targetList.items)) targetList.items = [];
            const privPrayers = getPrivatePrayers();
            const allPool = [
                ...(Array.isArray(prayerPool) ? prayerPool : []),
                ...privPrayers.map(p => ({ ...p, _isPrivate: true }))
            ].filter(p => p && p.id);

            // Hedefler seçim satırında düzenlenir; ikinci bir onay penceresi açılmaz.
            for (const pId of depotSelectedIds) {
                const goal = Number(depotSelectedGoals.get(String(pId)));
                if (!Number.isFinite(goal) || goal < 1) {
                    return showToast(window.t ? window.t('goal_invalid') : 'Geçerli bir hedef girin');
                }
            }

            let count = 0;
            for (const pId of depotSelectedIds) {
                const prayer = allPool.find(p => String(p.id) === String(pId));
                if (prayer) {
                    const item = {
                        id: generateId(),
                        prayerId: String(pId),
                        name: prayer.name || '',
                        goal: depotSelectedGoals.get(String(pId)) || Math.max(1, Number(prayer.goal) || 33),
                        count: 0
                    };
                    if (prayer._isPrivate) {
                        item.text = prayer.text || '';
                        item.meaning = prayer.meaning || '';
                        item.arabic = prayer.arabic || '';
                        item.source = prayer.source || '';
                        item._private = true;
                    }
                    targetList.items.push(item);
                    targetList.userModified = true;
                    count++;
                }
            }

            if (targetList.id === state.activeListId) {
                syncActiveListIntoState();
                updateUI();
            }
            save(true);

            depotSelectedIds.clear();
            depotSelectedGoals.clear();
            const visible = getFilteredDepotPrayers();
            updateDepotSelectionUI(visible.length);
            renderDepotByCategory();
            if (typeof renderListManager === 'function') renderListManager();

            _editingListId = targetList.id;
            switchListTab('listelerim');
            openListEditor(targetList.id);
            showToast(window.t ? window.t('toast_prayers_added_to_list', { count, list: targetList.name }) : `${count} dua "${targetList.name}" listesine eklendi 🌿`);
        }


        let _privEditPrayerId = null;


        // Bir duanın bulunduğu tüm listeleri (kişisel + bulut) döndürür
        function getContainingLists(p) {
            const pId = String((p && p.id) || '');
            const pNameKey = String((p && p.name) || '').toLowerCase().trim();
            const names = [];
            const checkList = (lst) => {
                if (!lst || !Array.isArray(lst.items)) return;
                const hit = lst.items.some(it => {
                    const itId = String(it.prayerId || it.id || '');
                    const itName = String(it.name || '').toLowerCase().trim();
                    return itId === pId || (pNameKey && itName === pNameKey);
                });
                if (hit) names.push(lst.name || 'Liste');
            };
            (state.lists || []).forEach(lst => {
                if (lst.id === 'list_sayac' || lst.id === 'list_default' || lst.id === 'list_single_prayer' || lst.autoSingleList) return;
                checkList(lst);
            });
            (Array.isArray(sharedLists) ? sharedLists : []).forEach(checkList);
            return [...new Set(names)];
        }

        let depotMultipleMode = false;
        function toggleDepotMultipleMode() {
            depotMultipleMode = !depotMultipleMode;
            clearDepotSelection();
            renderDepotByCategory();
        }
        function chooseDepotCategory(value) {
            if (typeof _depotCollapsedDuringSearch !== 'undefined' && _depotCollapsedDuringSearch.clear) {
                _depotCollapsedDuringSearch.clear();
            }
            const select = document.getElementById('depotTypeFilter');
            if (!select) return;
            select.value = value;
            if (typeof turSelectTazele === 'function') turSelectTazele(select);
            renderDepotByCategory();
        }
        function syncDepotBrowseUI() {
            const multiple = depotMultipleMode || !!_editingListId;
            document.getElementById('panel-depo')?.classList.toggle('depot-browse', !multiple);
            const button = document.getElementById('depotMultipleToggle');
            if (button) { button.textContent = window.t(multiple ? 'browse_done' : 'browse_multiple'); button.hidden = !!_editingListId; }
            const value = document.getElementById('depotTypeFilter')?.value || '';
            document.querySelectorAll('[data-depot-category]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.depotCategory === value)));
        }
        function chooseSinglePrayerList(pId) {
            closeListPreview();
            const lists = visiblePersonalLists().filter(l => l && l.id !== 'list_sayac' && l.id !== 'list_default' && !l.autoSingleList && !l.virtualSharedList);
            document.getElementById('depotListChooser')?.remove();
            const modal = document.createElement('div');
            modal.id = 'depotListChooser'; modal.className = 'modal'; modal.style.cssText = 'display:flex;z-index:9000';
            modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'depotChooserTitle');
            const panel = document.createElement('div'); panel.className = 'modal-content';
            const title = document.createElement('h2'); title.id = 'depotChooserTitle'; title.textContent = window.t('browse_choose_list'); panel.appendChild(title);
            const addToList = async id => {
                populateDepotTargetList();
                const select = document.getElementById('depotTargetList');
                if (!select) return;
                select.value = id;
                if (select.value !== id) return;
                depotSelectedIds.clear(); depotSelectedGoals.clear(); depotSelectedIds.add(String(pId));
                modal.remove();
                await addSelectedDepotPrayers();
            };
            lists.forEach(list => {
                const b = document.createElement('button'); b.className = 'choose-list-button'; b.textContent = getLocalizedListName(list); b.onclick = () => addToList(list.id); panel.appendChild(b);
            });
            const create = document.createElement('button'); create.className = 'choose-list-button'; create.textContent = '+ ' + window.t('browse_new_list');
            create.onclick = () => {
                create.hidden = true;
                const input = document.createElement('input'); input.placeholder = window.t('placeholder_new_list_name'); input.setAttribute('aria-label', window.t('placeholder_new_list_name')); input.maxLength = 100; input.setAttribute('autocomplete', 'off'); input.setAttribute('autocorrect', 'off'); input.setAttribute('spellcheck', 'false');
                const confirm = document.createElement('button'); confirm.className = 'choose-list-button'; confirm.textContent = window.t('browse_add');
                confirm.onclick = () => { const name = input.value.trim(); if (!name) { input.focus(); return; } const list = createEmptyList(name); state.lists.push(list); save(true); addToList(list.id); };
                panel.insertBefore(input, create); panel.insertBefore(confirm, create); input.focus();
            }; panel.appendChild(create);
            const cancel = document.createElement('button'); cancel.className = 'choose-list-button'; cancel.textContent = window.t('btn_cancel'); cancel.onclick = () => modal.remove(); panel.appendChild(cancel);
            modal.appendChild(panel); document.body.appendChild(modal); panel.querySelector('button')?.focus();
            modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); });
        }

        let _openDepotCategories = new Set();
        let _depotCollapsedDuringSearch = new Set();

        function isDepotCategoryOpen(cat) {
            const query = (document.getElementById('depotSearch')?.value || '').trim();
            const typeFilter = (document.getElementById('depotTypeFilter')?.value || '').trim();
            if (query || typeFilter) {
                return !_depotCollapsedDuringSearch.has(cat);
            }
            return _openDepotCategories.has(cat);
        }

        function toggleDepotCategory(cat) {
            const query = (document.getElementById('depotSearch')?.value || '').trim();
            const typeFilter = (document.getElementById('depotTypeFilter')?.value || '').trim();
            const currentlyOpen = isDepotCategoryOpen(cat);
            const nextOpen = !currentlyOpen;
            if (cat === 'kuran' && nextOpen) requestKuranSection();

            if (query || typeFilter) {
                if (nextOpen) {
                    _depotCollapsedDuringSearch.delete(cat);
                } else {
                    _depotCollapsedDuringSearch.add(cat);
                }
            } else {
                if (nextOpen) {
                    _openDepotCategories.add(cat);
                } else {
                    _openDepotCategories.delete(cat);
                }
            }

            const catDomId = 'depot_cat_' + encodeURIComponent(cat).replace(/[^a-zA-Z0-9_-]/g, '_');
            const body = document.getElementById('body-' + catDomId);
            const btn = document.getElementById('btn-' + catDomId);

            if (body) {
                body.style.display = nextOpen ? 'block' : 'none';
            }
            if (btn) {
                btn.setAttribute('aria-expanded', String(nextOpen));
                const chevron = btn.querySelector('.depot-cat-chevron');
                if (chevron) {
                    chevron.style.transform = nextOpen ? 'rotate(180deg)' : 'rotate(0deg)';
                }
                const arrowWrap = btn.querySelector('.depot-cat-arrow-wrap');
                if (arrowWrap) {
                    const arrowTitle = nextOpen ? (window.t ? window.t('btn_close') : 'Kapat') : (window.t ? window.t('action_expand') || 'Aç' : 'Aç');
                    arrowWrap.setAttribute('title', arrowTitle);
                    arrowWrap.setAttribute('aria-label', arrowTitle);
                }
            }
        }
        window.toggleDepotCategory = toggleDepotCategory;
        window.isDepotCategoryOpen = isDepotCategoryOpen;

        function renderDepotByCategory() {
            if (document.documentElement.hasAttribute('data-tv-home')) return; // TV öğrenme ekranı açıkken gizli liste çizilmez
            syncDepotBrowseUI();
            const box = document.getElementById('depotRows');
            if (!box) return;
            const kuranSecili = document.getElementById('depotTypeFilter')?.value === 'kuran';
            if (kuranSecili && !prayersPurged) requestKuranSection();

            syncActiveListIntoState();
            const activeKeys = new Set((state.items || []).map(it => String(it.prayerId || it.id || '').toLowerCase()));
            if (_editingListId) {
                const editLst = (state.lists || []).find(l => l.id === _editingListId);
                if (editLst && Array.isArray(editLst.items)) {
                    editLst.items.forEach(it => {
                        const k = String(it.prayerId || it.id || '');
                        if (k) activeKeys.add(k.toLowerCase());
                        const nm = String(it.name || '');
                        if (nm) activeKeys.add(nm.toLowerCase());
                    });
                }
            }

            const filtered = getFilteredDepotPrayers();
            updateDepotSelectionUI(filtered.length);

            const _tD = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            if (!filtered.length && !kuranSecili && window._kuranYuklendi) {
                box.innerHTML = `<div style="opacity:0.7;padding:24px;text-align:center;">${_tD('depot_no_match')}</div>`;
                return;
            }

            // Kategorilere grupla
            const catMap = {};
            const catLabels = {
                sureler: '📖 Sureler ve Dualar',
                kuran: '📖 KuranıKerim',
                genel: '🌿 Genel Zikirler',
                sabah: '🌅 Sabah Duaları',
                aksam: '🌙 Akşam Duaları',
                'akşam': '🌙 Akşam Duaları',
                diger: '📌 Diğer',
                _ozel: '🔒 Kişisel Dualarım'
            };
            filtered.forEach(p => {
                let cat = (p.tur || p.category || '').trim();
                const catLower = cat.toLowerCase();
                if (catLower === 'aksam') cat = 'akşam';
                if (typeof isimTurMu === 'function' && isimTurMu(cat)) cat = isimTurAnahtari() || cat;
                if (!cat || cat === '_ozel' || cat === 'kisisel' || cat === 'kisisel_dualarim') {
                    cat = p._isPrivate ? 'Kişisel Dualarım' : 'diger';
                }
                if (!catMap[cat]) catMap[cat] = [];
                catMap[cat].push(p);
            });

            const catOrder = [
                'Kişisel Dualarım', '_ozel', 'sabah', 'akşam', 'aksam', 'sureler', 'kuran', 'genel',
                ...((typeof isimTurAnahtari === 'function' && isimTurAnahtari()) ? [isimTurAnahtari()] : []), 'uyanınca', 'uyumadan önce', 'evden çıkarken',
                'eve girerken', 'yemek', 'sıkıntı', 'yolculuk', 'hastalık', 'cuma', 'kandil', 'ramazan', 'diger'
            ];
            if (!document.getElementById('depotTypeFilter')?.value || kuranSecili) catMap.kuran = catMap.kuran || [];
            const allCats = [...new Set([...catOrder, ...Object.keys(catMap)])].filter(c => catMap[c]);

            box.innerHTML = allCats.map(cat => {
                const tb = turBilgisi(cat === '_ozel' ? 'Kişisel Dualarım' : cat);
                const label = tb.ico + ' ' + tb.ad;
                const catDomId = 'depot_cat_' + encodeURIComponent(cat).replace(/[^a-zA-Z0-9_-]/g, '_');
                const isOpen = isDepotCategoryOpen(cat);
                const catPrayers = (catMap[cat] || []).slice();
                if (cat === 'sureler') {
                    const sureSirasi = {
                        'kd0001': 10,
                        'd00001': 20, 'k00001': 20,
                        'd00002': 30,
                        'd00006': 40,
                        'd00007': 41,
                        'd00008': 42,
                        'd00012': 50, 'k00112': 50,
                        'd00013': 60, 'k00113': 60,
                        'd00014': 70, 'k00114': 70,
                        'kd0002': 80,
                        'kd0003': 90,
                        'kd0004': 100,
                        'kd0005': 110,
                        'kd0006': 120,
                        'kd0007': 130,
                        'kd0008': 140
                    };
                    catPrayers.sort((a, b) => {
                        const oa = sureSirasi[String(a.id)] || 999;
                        const ob = sureSirasi[String(b.id)] || 999;
                        return oa - ob;
                    });
                } else if (cat === 'kuran') {
                    catPrayers.sort((a, b) => {
                        const na = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
                        const nb = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
                        return na - nb;
                    });
                }
                const selCountInCat = catPrayers.filter(p => depotSelectedIds.has(String(p.id))).length;
                const countBadge = (depotMultipleMode || _editingListId) && selCountInCat > 0
                    ? `✓ ${selCountInCat} / ${catPrayers.length}`
                    : `${catPrayers.length}`;

                const items = catPrayers.map(p => {
                    const pId = String(p.id);
                    if (!depotMultipleMode && !_editingListId) {
                        return `<button type="button" class="prayer-browse-card" aria-label="${escapeHtml(getDuaNameValue(p) || _tD('default_prayer_name'))} — ${_tD('browse_read')}" data-prayer-id="${escapeHtml(pId)}" data-on-click="previewLibraryPrayer">
                            <span class="prayer-copy"><strong>${escapeHtml(getDuaNameValue(p) || _tD('default_prayer_name'))}</strong><span class="prayer-excerpt">${escapeHtml((getDuaTextValue(p) || '').slice(0, 140))}${(getDuaTextValue(p) || '').length > 140 ? '…' : ''}</span></span>
                            <span class="read-label">${_tD('browse_read')} ›</span>
                        </button>`;
                    }

                    const isAdded = activeKeys.has(pId.toLowerCase()) || activeKeys.has((p.name||'').toLowerCase());
                    const isSelected = depotSelectedIds.has(pId);
                    
                    // Not: "Depo Düzenle" (editLibraryPrayer) özelliği sunucusuz geçişte kaldırıldı;
                    // kaldırılmış fonksiyonu çağıran buton artık render edilmez (admin hatası yaratırdı).
                    const adminBtns = '';
                    // Kişisel dua durumu, adın yanında DEĞİL "Topluluğa Aç" butonunun olduğu
                    // yerde gösterilir: bekliyor → ⏳, onaylandı → ✅ + depo bilgisi, reddedildi → ❌.
                    let privBtns = '';
                    if (p._isPrivate) {
                        const alreadySuggested = !!(p.suggested || p._pendingAdmin || p.status === 'bekliyor' || p.status === 'pending' || p.status === 'suggested' || p.status === 'onaylandi' || p.status === 'onaylandı' || p.status === 'public');
                        privBtns = `<button class="mini-btn" data-stop="1" data-on-click="editPrivatePrayer" data-arg0="${escapeHtml(pId)}" title="${_tD('btn_edit')}">✏️</button>`;
                        if (!alreadySuggested) {
                            privBtns += `<button class="mini-btn" data-stop="1" data-on-click="submitSinglePrivatePrayer" data-arg0="${escapeHtml(pId)}" title="${_tD('btn_publish_to_community')}">${_tD('btn_publish_to_community')}</button>`;
                        }
                    }
                    
                    const actionBtns = privBtns;

                    // Bu duanın bulunduğu listeler (küçük bilgi satırı)
                    const uniqueLists = getContainingLists(p);
                    const listLine = uniqueLists.length
                        ? `<div style="font-size:0.7rem;opacity:0.55;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📋 ${escapeHtml(uniqueLists.slice(0, 3).join(', '))}${uniqueLists.length > 3 ? ` <span style="opacity:0.8;">+${uniqueLists.length - 3} liste</span>` : ''}</div>`
                        : '';

                    return `<div class="list-item" style="margin-bottom:6px; ${_editingListId ? 'padding:6px 12px;' : ''} cursor:pointer; transition:all 0.15s; ${isSelected ? 'border-left:4px solid var(--accent);background:rgba(16,185,129,0.12);' : (isAdded ? 'border-left:3px solid rgba(46,204,113,0.5);background:rgba(46,204,113,0.04);' : '')}" data-on-click="toggleDepotSelection" data-arg0="${escapeHtml(pId)}">
                        <div class="list-info" style="display:flex; flex-direction:row; align-items:center; gap:10px;">
                            <div style="width:20px;height:20px;border-radius:6px;border:2px solid ${isSelected ? 'var(--accent)' : 'rgba(255,255,255,0.3)'};background:${isSelected ? 'var(--accent)' : 'transparent'};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                                ${isSelected ? '<span style="color:white;font-weight:bold;font-size:0.8rem;">✓</span>' : ''}
                            </div>
                            <div style="flex:1; min-width:0;">
                                <div class="list-info-title">${escapeHtml(getDuaNameValue(p) || (window.t ? window.t('default_prayer_name') : 'Dua'))}${p._isPrivate ? ` <span style="font-size:0.65rem;opacity:0.6;">[${_tD('badge_personal')}]</span>` : ''}${isAdded ? ` <span style="font-size:0.65rem;color:#2ecc71;font-weight:bold;background:rgba(46,204,113,0.15);padding:2px 8px;border-radius:12px;">${_tD('badge_added_to_list')}</span>` : ''}</div>
                                ${getDuaTextValue(p) ? `<div style="font-size:0.78rem;opacity:0.6;overflow:hidden;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;">${escapeHtml(getDuaTextValue(p))}</div>` : ''}
                                ${listLine}
                                ${isSelected ? `<label data-stop="1" style="display:flex;align-items:center;gap:7px;margin-top:7px;font-size:0.78rem;font-weight:700;color:var(--accent);">${_tD('goal_label')}: <input type="number" min="1" inputmode="numeric" value="${depotSelectedGoals.get(pId) || Math.max(1, Number(p.goal) || 33)}" data-on-input="updateDepotSelectedGoal" data-arg0="${escapeHtml(pId)}" style="width:72px;padding:5px 7px;margin:0;text-align:center;font-weight:700;"></label>` : ''}
                            </div>
                        </div>
                        <div class="list-actions" style="flex-shrink:0;gap:4px;">
                            ${actionBtns}
                        </div>
                    </div>`;
                }).join('');

                const arrowTitle = isOpen ? (window.t ? window.t('btn_close') : 'Kapat') : (window.t ? window.t('action_expand') || 'Aç' : 'Aç');

                return `<div class="depot-cat-section" data-cat="${escapeHtml(cat)}">
                    <button type="button" id="btn-${catDomId}" class="depot-cat-header depot-cat-header-btn" data-cat="${escapeHtml(cat)}" data-on-click="toggleDepotCategory" aria-expanded="${isOpen}" aria-controls="body-${catDomId}">
                        <span class="depot-cat-header-left">
                            <span class="depot-cat-label">${escapeHtml(label)}</span>
                            <span class="depot-cat-count">${countBadge}</span>
                        </span>
                        <span class="depot-cat-arrow-wrap" title="${arrowTitle}" aria-label="${arrowTitle}">
                            <svg class="depot-cat-chevron" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="transform:${isOpen ? 'rotate(180deg)' : 'rotate(0deg)'}; transition:transform 0.25s ease;">
                                <polyline points="6 9 12 15 18 9"></polyline>
                            </svg>
                        </span>
                    </button>
                    <div id="body-${catDomId}" class="depot-cat-body" style="display:${isOpen ? 'block' : 'none'};">
                        ${items}
                    </div>
                </div>`;
            }).join('');
        }

        // Listede yerel olarak çözülemeyen kişisel (bulut) dua var mı?
        function listContainsPrivatePrayers(lst) {
            if (!lst || !Array.isArray(lst.items)) return false;
            return lst.items.some(it => {
                if (!it || typeof it !== 'object') return false;
                const isPriv = !!it._private || String(it.prayerId || it.id || '').startsWith('priv_');
                if (!isPriv) return false;
                // Eğer dua yerel önbellekte veya öğenin kendisinde zaten çözülmüşse girişe zorlama
                const resolved = findPrivatePrayerById(it.prayerId || it.id);
                if (resolved && (resolved.text || resolved.name)) return false;
                if (it.text || it.name) return false;
                return true; // Yalnızca gerçekten çözülemeyen bulut duaları için giriş iste
            });
        }

        function openListEditor(listId) {
            const lst = (state.lists || []).find(l => l.id === listId);
            if (!lst) return;

            // Misafir kullanıcı kişisel dualı bir listeyi düzenlemeye çalışırsa da içerik boş görünür;
            // Drive bağlıysa kişisel dualar Drive'dan çözülür, değilse giriş iste.
            if (listContainsPrivatePrayers(lst) && !driveIsConnected() && !(currentUser && currentUser !== 'guest_user')) {
                promptLogin('🔒 Bu listede kişisel dualar var.<br><br>Kişisel dualarınız telefonunuzda saklanmaz, yalnızca kendi Google Drive alanınızda tutulur. Devam etmek için giriş yapın.');
                return;
            }
            if (listContainsPrivatePrayers(lst) && driveIsConnected()) {
                fetchPrivatePrayersFromDrive().then(() => {
                    if (_editingListId === listId && typeof renderListEditorRows === 'function') renderListEditorRows(listId);
                }).catch(() => { });
            }
            const needsKuran = !!(lst.lazyKuran || (lst.items || []).some(it => /^k(?:d)?\d+$/.test(String((it && (it.prayerId || it.id)) || ''))));
            if (needsKuran && !window._kuranYuklendi && typeof requestKuranSection === 'function') {
                requestKuranSection(false).then(() => {
                    if (_editingListId === listId && typeof renderListEditorRows === 'function') renderListEditorRows(listId);
                }).catch(() => { });
            }

            _editingListId = listId;
            const toggleBar = document.getElementById('listViewToggleBar');
            if (toggleBar) toggleBar.style.display = 'none';

            const resetBtn = document.getElementById('resetTemplateBtn');
            if (resetBtn) {
                const hasTpl = !!(lst && (lst.templateSourceId || lst.copiedFromSharedListId || (typeof findOriginalTemplateForList === 'function' && findOriginalTemplateForList(lst))));
                resetBtn.style.display = (hasTpl && listId !== 'list_sayac') ? 'flex' : 'none';
            }
            const managerEl = document.getElementById('listManagerRows');
            const newListRow = document.getElementById('newListRow');
            if (managerEl) managerEl.style.display = 'none';
            if (newListRow) newListRow.style.display = 'none';

            // Düzenleyici her açılışta dua ekleme seçim paneli kapalı başlasın
            const chooser = document.getElementById('editorAddChooser');
            if (chooser) chooser.style.display = 'none';

            const renameBtn = document.getElementById('renameListBtn');
            const deleteBtn = document.getElementById('deleteListBtn');
            const statsBtn = document.getElementById('statsListBtn');
            if (renameBtn) renameBtn.style.display = (listId === 'list_sayac') ? 'none' : '';
            if (deleteBtn) deleteBtn.style.display = (listId === 'list_sayac') ? 'none' : '';
            if (statsBtn) statsBtn.style.display = (listId === 'list_sayac') ? 'none' : '';
            
            const panel = document.getElementById('listEditorPanel');
            if (panel) panel.style.display = '';
            renderListEditorRows(listId);
        }

        function closeListEditor() {
            _editingListId = null;
            const panel = document.getElementById('listEditorPanel');
            if (panel) panel.style.display = 'none';
            const managerEl = document.getElementById('listManagerRows');
            if (managerEl) managerEl.style.display = '';
            // Yeni liste inputunu ve görünüm toggle çubuğunu göster
            const newListRow = document.getElementById('newListRow');
            if (newListRow) newListRow.style.display = '';
            const toggleBar = document.getElementById('listViewToggleBar');
            if (toggleBar) toggleBar.style.display = 'flex';
            renderListManager();
        }

        function renderListEditorRows(listId) {
            const box = document.getElementById('listEditorRows');
            if (!box) return;
            const lst = (state.lists || []).find(l => l.id === listId);
            if (!lst) return;
            const title = document.getElementById('listEditorTitle');
            if (title) title.textContent = getLocalizedListName(lst);
            // Aktif listeyi sync et
            if (listId === state.activeListId) syncActiveListIntoState();
            const items = lst.items || [];
            const _tEd = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            if (!items.length) {
                box.innerHTML = `<div style="opacity:0.75;padding:18px 14px;text-align:center;border:1px dashed rgba(46,204,113,.35);border-radius:14px;background:rgba(46,204,113,0.05);margin-top:6px;font-size:0.88rem;">${_tEd('list_empty_no_dua')}</div>`;
                return;
            }
            box.innerHTML = items.map((rawIt, i) => {
                const it = resolveDuaItem(rawIt);
                const rawId = String((rawIt && (rawIt.prayerId || rawIt.id)) || '');
                const displayName = (it.name === 'Dua' && /^k(?:d)?\d+$/.test(rawId) && !window._kuranYuklendi)
                    ? _tEd('loading')
                    : it.name;
                const currentGoal = rawIt.goal || it.goal || 33;
                return `<div class="list-item compact" data-idx="${i}" style="margin-bottom:6px;">
                    <span class="drag-grip" title="${_tEd('drag_to_reorder')}" aria-hidden="true"></span>
                    <span class="order-num">${i + 1}</span>
                    <div class="list-info" style="display:flex; align-items:center; gap:8px; min-width:0;">
                        <div class="list-info-title" style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(displayName)}</div>
                        <span class="list-badge" data-on-click="editorChangeGoal" data-arg0="${escapeHtml(listId)}" data-arg1="${i}" style="cursor:pointer; background:rgba(16,185,129,0.18); color:var(--accent); border:1px solid rgba(16,185,129,0.35); font-weight:700; font-size:0.85rem; padding:2px 8px; border-radius:8px; flex-shrink:0;" title="${_tEd('tap_to_change_goal')}">${normalizeGoal(currentGoal)}</span>
                    </div>
                    <div class="list-actions" style="gap:4px;">
                        <button style="color:#e74c3c;border-color:rgba(231,76,60,.3);" data-on-click="editorRemoveDua" data-arg0="${escapeHtml(listId)}" data-arg1="${i}" title="${_tEd('btn_remove_from_list')}" aria-label="${_tEd('btn_remove_from_list')}" class="mini-btn list-remove-btn">−</button>
                    </div>
                </div>`;
            }).join('');
        }

        function editorChangeGoal(listId, idx) {
            const lst = (state.lists || []).find(l => l.id === listId);
            if (!lst || !lst.items || !lst.items[idx]) return;
            const it = resolveDuaItem(lst.items[idx]);
            const currentGoal = lst.items[idx].goal || it.goal || 33;
            openGoalInput(
                (window.t ? window.t('prompt_set_goal_title') : 'Hedef Belirle'),
                (window.t ? window.t('prompt_set_goal_msg', { name: it.name }) : `"${it.name}" için yeni hedef adedini seçin veya girin:`),
                currentGoal,
                (newGoal) => {
                    if (!newGoal || newGoal < 1) return;
                    lst.items[idx].goal = Number(newGoal);
                    lst.userModified = true;
                    if (listId === state.activeListId) syncActiveListIntoState();
                    save(true);
                    renderListEditorRows(listId);
                    if (listId === state.activeListId) updateUI();
                    showToast(window.t ? window.t('toast_dua_updated', { name: it.name, goal: newGoal }) : `"${it.name}" hedefi ${newGoal} olarak güncellendi 🎯`);
                }
            );
        }

        function editorMoveDua(listId, idx, dir) {
            const lst = (state.lists || []).find(l => l.id === listId);
            if (!lst || !lst.items) return;
            const target = idx + dir;
            if (target < 0 || target >= lst.items.length) return;
            [lst.items[idx], lst.items[target]] = [lst.items[target], lst.items[idx]];
            lst.userModified = true;
            if (listId === state.activeListId) syncActiveListIntoState();
            save(true);
            if (listId === state.activeListId) updateUI();
        }

        // ─── DUA SİLME ONAYI (yanlışlıkla silmeyi önler) ────────────────────────
        let _deleteDuaCb = null;
        function openDeleteDuaConfirm(message, onConfirm) {
            const m = document.getElementById('deleteDuaConfirmModal');
            if (!m) return onConfirm && onConfirm();
            const t = document.getElementById('deleteDuaConfirmText');
            if (t) t.textContent = message || 'Bu dua listeden çıkarılsın mı?';
            _deleteDuaCb = onConfirm;
            m.style.display = 'flex';
        }
        function closeDeleteDuaConfirm() {
            _deleteDuaCb = null;
            const m = document.getElementById('deleteDuaConfirmModal');
            if (m) m.style.display = 'none';
        }
        function confirmDeleteDua() {
            const cb = _deleteDuaCb;
            closeDeleteDuaConfirm();
            if (cb) cb();
        }

        function editorRemoveDua(listId, idx) {
            if (window.__TV_SILME_KAPALI__) return; // TV'de dua silme varsayılan olarak kapalı
            const lst = (state.lists || []).find(l => l.id === listId);
            if (!lst || !lst.items || !lst.items[idx]) return;
            const it = resolveDuaItem(lst.items[idx]);
            const delMsg = window.t ? window.t('confirm_delete_dua_named', { name: it.name }) : `"${it.name}" duası bu listeden çıkarılacak. Dua deposunda kalmaya devam eder.`;
            openDeleteDuaConfirm(delMsg, () => {
                if (!lst.items[idx]) return; // onay beklerken liste değişmiş olabilir
                lst.items.splice(idx, 1);
                lst.userModified = true;
                if (lst.active >= lst.items.length) lst.active = Math.max(0, lst.items.length - 1);
                if (listId === state.activeListId) { state.items = lst.items; state.active = lst.active; }
                save(true);
                renderListEditorRows(listId);
                if (listId === state.activeListId) updateUI();
                showToast(window.t ? window.t('toast_dua_removed') : 'Dua listeden çıkarıldı');
            });
        }

        function editListTitle() {
            if (!_editingListId) return;
            const lst = (state.lists || []).find(l => l.id === _editingListId);
            if (!lst) return;
            const pTitle = window.t ? window.t('prompt_rename_list_title') : 'Liste Adını Değiştir';
            const pMsg = window.t ? window.t('prompt_rename_list_msg', { name: lst.name }) : `"${lst.name}" için yeni liste adını girin:`;
            openTextPrompt(pTitle, pMsg, lst.name, (next) => {
                if (!next) return;
                lst.name = next;
                lst.userModified = true;
                const titleEl = document.getElementById('listEditorTitle');
                if (titleEl) titleEl.textContent = lst.name;
                save(true);
                showToast(window.t ? window.t('toast_list_name_updated') : 'Liste adı güncellendi');
            });
        }
        function deleteActiveEditList() {
            if (window.__TV_SILME_KAPALI__) return; // TV'de dua silme varsayılan olarak kapalı
            if (!_editingListId) return;
            if ((state.lists || []).length <= 1) return showToast(window.t ? window.t('toast_cannot_delete_last_list') : 'Son liste silinemez');
            const lst = (state.lists || []).find(l => l.id === _editingListId);
            if (!lst) return;
            
            const textEl = document.getElementById('deleteListConfirmText');
            if (textEl) {
                textEl.innerHTML = window.t ? window.t('confirm_delete_list_msg', { name: escapeHtml(lst.name) }) : `<b>"${escapeHtml(lst.name)}"</b> listesini silmek istediğinize emin misiniz?`;
            }
            document.getElementById('deleteListConfirmModal').style.display = 'flex';
        }

        function hideDeleteListConfirm() {
            document.getElementById('deleteListConfirmModal').style.display = 'none';
        }

        function executeDeleteList() {
            if (window.__TV_SILME_KAPALI__) return; // TV'de dua silme varsayılan olarak kapalı
            hideDeleteListConfirm();
            if (!_editingListId) return;
            const lst = (state.lists || []).find(l => l.id === _editingListId);
            if (!lst) return;
            if (!protectProgress('list', lst.id)) return;
            
            if (!Array.isArray(state.deletedListIds)) state.deletedListIds = [];
            if (!state.deletedListIds.includes(_editingListId)) state.deletedListIds.push(_editingListId);
            if (lst.templateSourceId && !state.deletedListIds.includes(lst.templateSourceId)) {
                state.deletedListIds.push(lst.templateSourceId);
            }
            if (lst.copiedFromSharedListId && !state.deletedListIds.includes(lst.copiedFromSharedListId)) {
                state.deletedListIds.push(lst.copiedFromSharedListId);
            }
            const deletedId = _editingListId;
            removePersonalListGroup(lst);
            if (state.activeListId === deletedId) {
                state.activeListId = state.lists.length > 0 ? state.lists[0].id : 'list_sayac';
            }
            syncActiveListIntoState();
            save(true);
            if (typeof renderListManager === 'function') renderListManager();
            if (typeof renderZikirlerimModalRows === 'function') renderZikirlerimModalRows();
            updateUI();
            closeListEditor();
            showToast(window.t ? window.t('toast_list_deleted') : 'Liste silindi');
        }

        // ─── Kişisel Dua Yönetimi (Google Drive) ──────────────────────────────
        window.cachedPrivatePrayers = [];

        function getPrivatePrayers() {
            const local = state.customDepotPrayers || [];
            const cloud = window.cachedPrivatePrayers || [];
            
            // Merge and deduplicate by id
            const merged = JSON.parse(JSON.stringify(local)); // Deep copy
            const localIds = new Set(local.map(p => p.id));
            // Buluttaki durumu (onay, ret vs) lokale yansıt
            for (let i = 0; i < merged.length; i++) {
                const cloudMatch = cloud.find(c => c.id === merged[i].id);
                if (cloudMatch) {
                    merged[i].status = cloudMatch.status;
                    merged[i]._pendingAdmin = cloudMatch._pendingAdmin;
                    merged[i].rejectReason = cloudMatch.rejectReason;
                }
            }
            
            for (let p of cloud) {
                if (!localIds.has(p.id)) {
                    merged.push(p);
                }
            }
            
            // Sort by createdAt descending
            return merged.sort((a, b) => {
                const tA = new Date(a.createdAt || 0).getTime();
                const tB = new Date(b.createdAt || 0).getTime();
                return tB - tA;
            });
        }

        async function refreshPublicPrayersBackground() {
            if (document.hidden) return;
            const memoryGeneration = window._prayerMemoryGeneration || 0;
            window._lastGithubFetch = 0;
            
            try {
                const { data, fetchedOk } = await fetchPublicPrayersWithDriveCache();
                if (document.hidden || memoryGeneration !== (window._prayerMemoryGeneration || 0)) return;
                
                if (fetchedOk && data) {
                    window._lastGithubFetch = Date.now();
                    
                    // Update items/pool
                    if (Array.isArray(data.items) && data.items.length > 0) {
                        prayerPool = data.items;
                    } else if (Array.isArray(data.lists)) {
                        prayerPool = data.lists.flatMap(lst => lst.items || []);
                    }
                    
                    // Update Shared Lists — yalnızca yöneticinin yayınladığı gerçek bulut
                    // listeleri gösterilir (tür/kategoriye göre "X Duaları" sanal listeleri üretilmez).
                    if (Array.isArray(data.lists)) {
                        const oldSharedLists = typeof sharedLists !== 'undefined' ? sharedLists : [];
                        window._serverSharedLists = data.lists;
                        sharedLists = buildSharedListsFromServer(data.lists, prayerPool);
                        if (typeof refreshPersonalTemplateLinks === "function") {
                            refreshPersonalTemplateLinks(sharedLists);
                        }
                        // İstatistikleri ve sayaçları birleştirerek koru (kasayı ezmeden)
                        if (Array.isArray(oldSharedLists) && Array.isArray(sharedLists)) {
                            sharedLists.forEach(newSl => {
                                const oldSl = oldSharedLists.find(l => l.id === newSl.id);
                                if (oldSl) {
                                    if (oldSl.active !== undefined) newSl.active = oldSl.active;
                                    newSl.stats = mergeMax(newSl.stats || {}, oldSl.stats || {});
                                    newSl.itemStats = (typeof itemStatsBirlestir === 'function')
                                        ? itemStatsBirlestir(newSl.itemStats || {}, oldSl.itemStats || {})
                                        : (oldSl.itemStats || newSl.itemStats || {});
                                    if (Array.isArray(newSl.items) && Array.isArray(oldSl.items)) {
                                        const oldMap = new Map(oldSl.items.map(it => [String(it.prayerId || it.id), it]));
                                        newSl.items.forEach(newIt => {
                                            const match = oldMap.get(String(newIt.prayerId || newIt.id));
                                            if (match) {
                                                newIt.count = Math.max(Number(newIt.count) || 0, Number(match.count) || 0);
                                            }
                                        });
                                    }
                                }
                            });
                        }
                        // Kasa: yeniden kurulan şablon listelerine düşen istatistikleri geri getir.
                        if (typeof statsVaultUygula === "function") statsVaultUygula();
                        
                        // Referansı yenile ki tıklanan dualar güncel listeye yazılsın
                        if (state.selectedSharedList) {
                            const newActive = sharedLists.find(l => l.id === state.selectedSharedList.id);
                            if (newActive) {
                                state.selectedSharedList = newActive;
                                if (state.activeListId === newActive.id) {
                                    syncActiveListIntoState();
                                }
                            }
                        }
                        
                        const customPool = prayerPool || [];
                        
                        // Sync to legacy server lists (yalnızca doğrudan bulut id'li eski sanal listeler; kişisel kopyalar ASLA ezilmez)
                        window._serverSharedLists.forEach(sl => {
                            const targetId = serverListSafeId(sl);
                            const userList = (state.lists || []).find(l => l.id === targetId && !l.copiedFromSharedListId && String(l.id).startsWith('cloud_'));
                            if (userList) {
                                userList.name = sl.name;
                                const syncedItems = [];
                                sl.items.forEach(serverItem => {
                                    const base = customPool.find(p => p.id === serverItem.prayerId || p.id === serverItem.id);
                                    if (base) {
                                        const existing = (userList.items || []).find(u => u.id === base.id);
                                        syncedItems.push({
                                            ...base,
                                            count: existing ? existing.count : 0,
                                            goal: Number(serverItem.goal) || 33,
                                            date: existing ? existing.date : new Date().toISOString()
                                        });
                                    }
                                });
                                if (syncedItems.length > 0) {
                                    userList.items = syncedItems;
                                    if (userList.active >= syncedItems.length) userList.active = Math.max(0, syncedItems.length - 1);
                                }
                            }
                        });
                        save();
                    }
                    
                    // Live text sync for existing items
                    if (Array.isArray(prayerPool) && prayerPool.length > 0 && Array.isArray(state.lists)) {
                        const poolMap = new Map(prayerPool.map(p => [String(p.id), p]));
                        state.lists.forEach(list => {
                            if (Array.isArray(list.items)) {
                                const legacyMap = window.LEGACY_ID_MAP || {};
                                list.items.forEach(item => {
                                    const legacyRef = String(legacyMap[String(item.prayerId || item.id || '')] || '');
                                    const latest = poolMap.get(String(item.id))
                                        || poolMap.get(String(item.prayerId || ''))
                                        || (legacyRef ? (poolMap.get(legacyRef) || prayerPool.find(p => String(p.name || '').toLowerCase().trim() === legacyRef.toLowerCase().trim())) : null);
                                    if (latest && !item._private) {
                                        if (!item.prayerId || legacyMap[String(item.prayerId)]) {
                                            item.prayerId = String(latest.id || item.prayerId);
                                        }
                                        item.text = latest.text;
                                        item.meaning = latest.meaning;
                                        if (latest.names) item.names = latest.names;
                                        if (latest.texts) item.texts = latest.texts;
                                        if (latest.meanings) item.meanings = latest.meanings;
                                        if (!list.copiedFromSharedListId) {
                                            item.name = latest.name;
                                        }
                                    }
                                });
                                
                                // Eğer bu Genel Liste ise ve GitHub'a yeni dua eklenmişse otomatik listeye dahil et
                                if (list.id === 'list_default') {
                                    const existingIds = new Set(list.items.map(it => String(it.id || it.prayerId)));
                                    prayerPool.forEach(latest => {
                                        if (!existingIds.has(String(latest.id))) {
                                            list.items.push({
                                                id: latest.id,
                                                prayerId: latest.id,
                                                name: latest.name,
                                                names: latest.names || {},
                                                text: latest.text,
                                                texts: latest.texts || {},
                                                meaning: latest.meaning,
                                                meanings: latest.meanings || {},
                                                goal: latest.goal !== undefined ? Number(latest.goal) : 33,
                                                count: 0,
                                                date: new Date().toISOString()
                                            });
                                        }
                                    });
                                }
                            }
                        });
                        save(false);
                    }

                    // Update UI if panels are open
                    if (document.getElementById('panel-depo')?.style.display !== 'none') {
                        renderDepotByCategory();
                    }
                    renderZikirlerimModalRows();
                    renderListManager();
                    syncStateBackToActiveList();
                    updateUI();
                }
            } catch(e) {
                console.error("Background sync error:", e);
            }
        }

        // Kişisel dualar çekilemediyse artan aralıklarla sessizce tekrar dene:
        // 5 sn → 10 sn → 15 sn ... (en çok 30 sn). Bağlantı kopup gelince ilk
        // deneme 5 sn içinde yapılır, uygulama uzun süre verisiz kalmaz.
        function schedulePrivatePrayerRetry() {
            if (window._privatePrayerRetryTimer) return;
            const deneme = (window._privatePrayerRetryAttempt || 0) + 1;
            window._privatePrayerRetryAttempt = deneme;
            const gecikme = Math.min(30000, 5000 * deneme);
            window._privatePrayerRetryTimer = setTimeout(() => {
                window._privatePrayerRetryTimer = null;
                if (currentUser && currentUser !== 'guest_user' && (!window.cachedPrivatePrayers || window.cachedPrivatePrayers.length === 0)) {
                    fetchPrivatePrayersFromDrive().catch(() => {});
                } else {
                    window._privatePrayerRetryAttempt = 0;
                }
            }, gecikme);
        }

        // ─── Kişisel Dualar: KAYNAK = kullanıcının KENDİ Google Drive'ı ─────────
        // Gizlilik mimarisi: dua İÇERİĞİ yalnızca kullanıcının Drive'ındaki gizli
        // appDataFolder klasöründe durur (zikirmatik_kisisel_dualar.json). Paylaşılmak
        // istenen dualar Worker'daki /api/dua-oner ucuna anonim öneri olarak gider.
        const DRIVE_PRIV_FILE_NAME = 'zikirmatik_kisisel_dualar.json';
        // Oturum içi bekleyen kişisel-dua işlemleri: Drive'a yazılmadan önce bir
        // yenileme (fetch) gelirse silme/düzenlemenin geri alınmaması için işaretlenir.
        // op:'del' = silinecek, op:'set' = eklenmiş/değiştirilmiş hâli.
        window._privLocalOps = window._privLocalOps || new Map();
        let _drivePrivDirty = false;
        let _drivePrivPushTimer = null;
        let _drivePrivMigrationDone = false;

        function _privDrivePayload(prayers) {
            return { app: 'Zikirmatik', type: 'kisisel-dualar', version: 1, exportedAt: new Date().toISOString(), prayers };
        }

        function driveQueuePrivatePush(immediate) {
            _drivePrivDirty = true;
            if (!driveIsConnected()) return; // bağlanınca resume/başlangıç push'u halleder
            if (_drivePrivPushTimer) clearTimeout(_drivePrivPushTimer);
            _drivePrivPushTimer = setTimeout(async () => {
                _drivePrivPushTimer = null;
                await drivePushPrivatePrayers();
            }, immediate ? 0 : 2500);
        }

        async function drivePushPrivatePrayers() {
            if (!driveIsConnected()) return;
            const prayers = Array.isArray(window.cachedPrivatePrayers) ? window.cachedPrivatePrayers : [];
            // GÜVENLİK: Drive'daki liste henüz okunmadan boş önbelleği yazma
            // (yoksa yavaş ağda resume anında tüm kişisel dualar silinir).
            if (!window._privCacheLoaded) {
                // Liste hiç okunmadıysa önce oku: bekleyen yerel işlemler buluttaki
                // listeyle birleşsin; okunamadan yazılırsa buluttaki dualar silinir.
                window._lastPrivateFetchAt = 0;
                await fetchPrivatePrayersFromDrive();
                if (!window._privCacheLoaded) return;
                return drivePushPrivatePrayers();
            }
            if (!prayers.length && !window._privCacheLoaded) return;
            try {
                await driveUploadJson(DRIVE_PRIV_FILE_NAME, JSON.stringify(_privDrivePayload(prayers)));
                _drivePrivDirty = false;
                // Push edilen önbellek tüm bekleyen işlemleri içerir; işaretler temizlenebilir.
                window._privLocalOps.clear();
                if (prayers.length) showToast('Kişisel dualar Drive\'a kaydedildi ✔', 2500);
            } catch (e) {
                _drivePrivDirty = true; // resume/başlangıçta tekrar denensin
                window.__debugWarn && window.__debugWarn('Kişisel dua Drive yazma hatası:', e);
                showToast('📴 Çevrimdışı mod: Kişisel dualarınız internete bağlanınca Drive\'a kaydedilecek.', 4000);
            }
        }

        function ensureDriveForPrivatePrayers() {
            if (driveIsConnected()) return true;
            showToast('🔒 Kişisel dualarınız yalnızca kendi Google Drive alanınızda saklanır. Bağlamak için izin verin…');
            driveStartConnect();
            return false;
        }

        async function fetchPrivatePrayersFromDrive() {
            if (document.hidden || !driveIsConnected()) return;
            const memoryGeneration = window._prayerMemoryGeneration || 0;
            // Birden çok tetikleyici istek üstüne istek atmasın: 3 sn içinde tekrar çağrıldıysa yoksay.
            const simdi = Date.now();
            if (window._lastPrivateFetchAt && simdi - window._lastPrivateFetchAt < 3000) return;
            window._lastPrivateFetchAt = simdi;
            try {
                // 1) Kaynak: Drive dosyası
                let prayers = [];
                const raw = await driveDownloadJson(DRIVE_PRIV_FILE_NAME);
                if (memoryGeneration !== (window._prayerMemoryGeneration || 0) || document.hidden) return;
                if (raw) {
                    let data = null;
                    try { data = JSON.parse(raw); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    const okunan = (data && Array.isArray(data.prayers)) ? data.prayers : (Array.isArray(data) ? data : null);
                    // Bozuk ya da beklenmedik içerik boş liste sayılmaz: aksi hâlde bir
                    // sonraki yazma Drive'daki tüm kişisel duaları siler. Okunamadıysa yerel
                    // önbellek korunur ve yazma bekletilir.
                    if (!okunan) {
                        showToast('Kişisel dualar Drive\'dan okunamadı; kayıt bekletiliyor. Bağlantıyı kontrol edip yeniden deneyin.', 5000);
                        return;
                    }
                    prayers = okunan;
                } else if (Array.isArray(window.cachedPrivatePrayers) && window.cachedPrivatePrayers.length) {
                    // Drive'da dosya yok ama oturumda dua var (yeni eklendi, push bekliyor) — koru ve yaz
                    prayers = [...window.cachedPrivatePrayers];
                    try { await driveUploadJson(DRIVE_PRIV_FILE_NAME, JSON.stringify(_privDrivePayload(prayers))); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                // BEKLEYEN YEREL İŞLEMLERİ UYGULA: silinen dualar Drive'dan geri
                // gelmesin, düzenlenen sürümler eski haliyle ezilmesin, yeni eklenenler
                // push beklerken kaybolmasın.
                const ops = (window._privLocalOps instanceof Map) ? window._privLocalOps : new Map();
                prayers = prayers.filter(p => {
                    const o = ops.get(String(p.id));
                    return !(o && o.op === 'del');
                });
                prayers = prayers.map(p => {
                    const o = ops.get(String(p.id));
                    return (o && o.op === 'set') ? o.prayer : p;
                });
                const fetchedIds = new Set(prayers.map(p => String(p.id)));
                ops.forEach((o, id) => {
                    if (o.op === 'set' && !fetchedIds.has(String(id))) prayers.push(o.prayer);
                });

                // 2) Drive dosyası okunabildi: bağlantı göstergesi yeşil
                if (currentUser && currentUser !== 'guest_user') setDriveConnState('ok');

                // Zamana göre sırala (en yeni en üstte)
                prayers.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
                if (memoryGeneration !== (window._prayerMemoryGeneration || 0) || document.hidden) return;
                window.cachedPrivatePrayers = prayers;
                // "Okundu" bayrağı yalnız burada, yerel önbellek bulut listesiyle
                // birleştirilip yerleşince açılır; yazma koruması buna bakar.
                window._privCacheLoaded = true;

                // Başarılı çekme: retry sayaçlarını sıfırla, bekleyen retry'ı iptal et
                window._privatePrayerRetryAttempt = 0;
                if (window._privatePrayerRetryTimer) {
                    clearTimeout(window._privatePrayerRetryTimer);
                    window._privatePrayerRetryTimer = null;
                }

                // Sadece açık olan sekmeyi yeniden render et
                if (document.getElementById('panel-depo')?.style.display !== 'none') {
                    renderPrivatePrayerList();
                }

                // Bekleyen paylaşım varsa 60 saniyede bir durum kontrol et
                const hasPending = prayers.some(p => p._pendingAdmin || p.status === 'bekliyor' || p.status === 'pending');
                if (hasPending && !window.privatePrayerPollTimer) {
                    window.privatePrayerPollTimer = setInterval(() => {
                        fetchPrivatePrayersFromDrive().catch(() => { });
                    }, 60000);
                } else if (!hasPending && window.privatePrayerPollTimer) {
                    clearInterval(window.privatePrayerPollTimer);
                    window.privatePrayerPollTimer = null;
                }
            } catch (e) {
                // Başarısız deneme 3 sn'lik debounce'a takılıp bir daha denenmesin;
                // ağ düzelince depo açılışı/resume yeniden çekebilsin.
                window._lastPrivateFetchAt = 0;
                window.__debugWarn && window.__debugWarn("Kişisel dualar Drive'dan okunamadı:", e);
                if (!driveIsConnected() || (Array.isArray(window.cachedPrivatePrayers) && window.cachedPrivatePrayers.length)) return;
                const detay = String((e && e.message) || '');
                // Yenileme anahtarı Google tarafından geçersiz kılınmış (oturum süresi
                // dolmuş / izin kaldırılmış): yeniden denemek işe yaramaz, kullanıcı
                // hesabı Ayarlar'dan yeniden bağlamalıdır.
                if (/invalid_grant|invalid_client|unauthorized_client|token yenilenemedi|Drive bağlı değil/i.test(detay)) {
                    window._privatePrayerRetryAttempt = 0;
                    if (window._privatePrayerRetryTimer) {
                        clearTimeout(window._privatePrayerRetryTimer);
                        window._privatePrayerRetryTimer = null;
                    }
                    state.driveRefreshToken = '';
                    state.driveAccountEmail = '';
                    _driveAccessToken = '';
                    currentUser = 'guest_user';
                    currentEmail = '';
                    _lastNativeSettingsSaveStr = '';
                    saveAppSettingsToPhone();
                    try { saveSettingsToNativeStorage(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    saveToLocal();
                    if (typeof updateTopMenuAccount === 'function') updateTopMenuAccount();
                    showToast('Drive oturumunun süresi doldu. Menüden "Google ile Giriş Yap" butonuna dokunun.', 5000);
                    return;
                }
                // Geçici sorun (ağ / zaman aşımı / sunucu): artan aralıklarla sessizce tekrar dene.
                schedulePrivatePrayerRetry();
                let sebep = 'ağ';
                const kod = detay.match(/hatası[^\d]*(\d{3})/);
                if (/zaman aşımı/i.test(detay)) sebep = 'zaman aşımı';
                else if (kod) sebep = 'sunucu (' + kod[1] + ')';
                let uyariMetni = '📴 Çevrimdışı mod: Kişisel dualar için internet bağlantısı bekleniyor.';
                if (sebep === 'zaman aşımı') uyariMetni = '⏱️ Zaman aşımı: Kişisel dualar için internet bağlantısı bekleniyor.';
                else if (kod) uyariMetni = '☁️ Sunucu yanıt vermedi (' + kod[1] + '): Kişisel dualar için internet bekleniyor.';
                showToast(uyariMetni, 4000);
            }
        }



        window._editingPrivId = null;
        let _privAudioDraftBlob = null;
        let _privAudioDraftMime = '';
        let _privAudioDraftName = '';
        let _privAudioHasExisting = false;
        let _privAudioDeleteExisting = false;
        let _privAudioGeneration = 0;
        let _privAudioRecorder = null;
        let _privAudioRecStream = null;
        let _privAudioRecChunks = [];
        let _privAudioRecTimer = null;
        let _privAudioRecSec = 0;
        let _privAudioPreviewEl = null;
        let _privAudioPreviewUrl = '';
        let _privAudioStopWaiters = [];

        function isPrivAudioRecording() {
            return Boolean(_privAudioRecorder && _privAudioRecorder.state === 'recording');
        }
        function clearPrivAudioPreview() {
            try { if (_privAudioPreviewEl) { _privAudioPreviewEl.pause(); _privAudioPreviewEl.src = ''; } } catch (_) {}
            _privAudioPreviewEl = null;
            if (_privAudioPreviewUrl) {
                try { URL.revokeObjectURL(_privAudioPreviewUrl); } catch (_) {}
                _privAudioPreviewUrl = '';
            }
            const btn = document.getElementById('privAudioPreviewBtn');
            if (btn) btn.textContent = '▶';
        }
        function stopPrivAudioRecording(discard) {
            if (_privAudioRecTimer) { clearInterval(_privAudioRecTimer); _privAudioRecTimer = null; }
            if (discard && _privAudioRecorder) _privAudioRecorder._discardOnStop = true;
            if (discard) _privAudioRecChunks = [];
            if (_privAudioRecorder && _privAudioRecorder.state !== 'inactive') {
                _privAudioRecorder._discardOnStop = !!discard;
                try { _privAudioRecorder.stop(); } catch (_) {}
            } else {
                _privAudioRecorder = null;
                if (_privAudioRecStream) {
                    try { _privAudioRecStream.getTracks().forEach(tr => tr.stop()); } catch (_) {}
                    _privAudioRecStream = null;
                }
            }
            _updatePrivAudioFormUI();
        }
        function stopPrivAudioRecordingAndCapture() {
            if (!isPrivAudioRecording()) return Promise.resolve();
            return new Promise((resolve) => {
                let done = false;
                const finish = () => { if (!done) { done = true; resolve(); } };
                _privAudioStopWaiters.push(finish);
                setTimeout(finish, 1500);
                stopPrivAudioRecording(false);
            });
        }
        function _updatePrivAudioFormUI() {
            const recBtn = document.getElementById('privAudioRecBtn');
            const recIcon = document.getElementById('privAudioRecBtnIcon');
            const recText = document.getElementById('privAudioRecBtnText');
            const timerEl = document.getElementById('privAudioRecTimer');
            const statusRow = document.getElementById('privAudioStatusRow');
            const statusText = document.getElementById('privAudioStatusText');
            const recActive = isPrivAudioRecording();
            if (recBtn) {
                recBtn.style.background = recActive ? 'rgba(239,68,68,0.22)' : 'rgba(16,185,129,0.12)';
                recBtn.style.borderColor = recActive ? 'rgba(239,68,68,0.65)' : 'rgba(16,185,129,0.45)';
            }
            if (recIcon) recIcon.textContent = recActive ? '⏹' : '🎙️';
            if (recText) {
                recText.textContent = recActive
                    ? (window.t ? window.t('audio_record_stop') : 'Kaydı Durdur')
                    : (window.t ? window.t('audio_add_record_btn') : 'Sesini Kaydet');
            }
            if (timerEl) {
                if (recActive) {
                    const mm = String(Math.floor(_privAudioRecSec / 60)).padStart(2, '0');
                    const ss = String(_privAudioRecSec % 60).padStart(2, '0');
                    timerEl.textContent = '● ' + mm + ':' + ss + ' / 01:00';
                } else {
                    timerEl.textContent = '';
                }
            }
            const hasDraft = Boolean(_privAudioDraftBlob && _privAudioDraftBlob.size > 0);
            const hasSaved = Boolean(_privAudioHasExisting && !_privAudioDeleteExisting);
            if (statusRow) statusRow.style.display = (hasDraft || hasSaved) ? 'flex' : 'none';
            if (statusText) {
                if (hasDraft) {
                    const kb = Math.max(1, Math.round(_privAudioDraftBlob.size / 1024));
                    const label = _privAudioDraftName || (window.t ? window.t('audio_my_voice') : 'Kendi Sesim');
                    statusText.textContent = '✓ ' + label + ' (' + kb + ' KB)';
                } else if (hasSaved) {
                    statusText.textContent = '✓ ' + (window.t ? window.t('audio_my_voice') : 'Kendi Sesim');
                } else {
                    statusText.textContent = '';
                }
            }
        }
        function resetPrivAudioFormState(editPrivId) {
            _privAudioGeneration++;
            stopPrivAudioRecording(true);
            _privAudioRecorder = null;
            if (_privAudioRecStream) {
                _privAudioRecStream.getTracks().forEach(track => track.stop());
                _privAudioRecStream = null;
            }
            _privAudioStopWaiters.splice(0).forEach(done => done());
            clearPrivAudioPreview();
            _privAudioDraftBlob = null;
            _privAudioDraftMime = '';
            _privAudioDraftName = '';
            _privAudioDeleteExisting = false;
            _privAudioHasExisting = Boolean(editPrivId && typeof hasUserAudio === 'function' && hasUserAudio(editPrivId));
            _updatePrivAudioFormUI();
        }
        async function togglePrivAudioRecord() {
            if (typeof stopVoiceListening === 'function' && isVoiceListeningActive()) stopVoiceListening();
            if (isPrivAudioRecording()) {
                stopPrivAudioRecording(false);
                return;
            }
            clearPrivAudioPreview();
            _privAudioDraftBlob = null;
            _privAudioDraftMime = '';
            _privAudioDraftName = '';
            if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof MediaRecorder === 'undefined') {
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
                return;
            }
            try {
                const generation = _privAudioGeneration;
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (generation !== _privAudioGeneration || document.hidden) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }
                _privAudioRecStream = stream;
                const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
                const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
                _privAudioRecorder = rec;
                _privAudioRecChunks = [];
                _privAudioRecSec = 0;
                rec._discardOnStop = false;
                rec.ondataavailable = (ev) => {
                    if (generation === _privAudioGeneration && !rec._discardOnStop && ev?.data?.size) _privAudioRecChunks.push(ev.data);
                };
                rec.onstop = () => {
                    if (generation !== _privAudioGeneration || rec !== _privAudioRecorder) {
                        stream.getTracks().forEach(track => track.stop());
                        return;
                    }
                    if (_privAudioRecTimer) { clearInterval(_privAudioRecTimer); _privAudioRecTimer = null; }
                    if (_privAudioRecStream) {
                        try { _privAudioRecStream.getTracks().forEach(tr => tr.stop()); } catch (_) {}
                        _privAudioRecStream = null;
                    }
                    const wasDiscarded = !!rec._discardOnStop;
                    const finalMime = rec.mimeType || mime || 'audio/webm';
                    const chunks = _privAudioRecChunks.slice();
                    _privAudioRecChunks = [];
                    _privAudioRecorder = null;
                    if (!wasDiscarded && chunks.length) {
                        _privAudioDraftBlob = new Blob(chunks, { type: finalMime });
                        _privAudioDraftMime = finalMime;
                        _privAudioDraftName = '';
                        _privAudioDeleteExisting = false;
                    }
                    _updatePrivAudioFormUI();
                    const waiters = _privAudioStopWaiters.splice(0);
                    waiters.forEach(fn => { try { fn(); } catch (_) {} });
                };
                rec.start();
                const maxSec = (typeof USER_AUDIO_MAX_RECORD_SEC === 'number') ? USER_AUDIO_MAX_RECORD_SEC : 60;
                _privAudioRecTimer = setInterval(() => {
                    _privAudioRecSec++;
                    if (_privAudioRecSec >= maxSec) stopPrivAudioRecording(false);
                    else _updatePrivAudioFormUI();
                }, 1000);
                _updatePrivAudioFormUI();
            } catch (_) {
                stopPrivAudioRecording(true);
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_mic_denied') : 'Mikrofon izni verilmedi veya cihaz desteklemiyor.');
            }
        }
        function triggerPrivAudioFilePick() {
            const inp = document.getElementById('privAudioFileInput');
            if (!inp) return;
            inp.value = '';
            inp.click();
        }
        function handlePrivAudioFileSelected(ev) {
            const inp = ev && ev.target;
            const file = inp && inp.files && inp.files[0];
            if (inp) inp.value = '';
            if (!file) return;
            const maxBytes = (typeof USER_AUDIO_MAX_BYTES === 'number') ? USER_AUDIO_MAX_BYTES : (5 * 1024 * 1024);
            if (file.size > maxBytes) {
                if (typeof showToast === 'function') showToast(window.t ? window.t('audio_file_too_large') : 'Ses dosyası en fazla 5 MB olabilir.');
                return;
            }
            stopPrivAudioRecording(true);
            clearPrivAudioPreview();
            _privAudioDraftBlob = file.slice(0, file.size, file.type || 'audio/mpeg');
            _privAudioDraftMime = file.type || 'audio/mpeg';
            _privAudioDraftName = file.name || '';
            _privAudioDeleteExisting = false;
            _updatePrivAudioFormUI();
        }
        async function togglePrivAudioPreview() {
            if (_privAudioPreviewEl && !_privAudioPreviewEl.paused) {
                _privAudioPreviewEl.pause();
                const btn = document.getElementById('privAudioPreviewBtn');
                if (btn) btn.textContent = '▶';
                return;
            }
            const memoryGeneration = window._prayerMemoryGeneration || 0;
            let blob = _privAudioDraftBlob;
            if (!blob && _privAudioHasExisting && !_privAudioDeleteExisting && window._editingPrivId && typeof loadUserAudioBlob === 'function') {
                try { blob = await loadUserAudioBlob(window._editingPrivId); } catch (_) { blob = null; }
            }
            if (!blob || document.hidden || memoryGeneration !== (window._prayerMemoryGeneration || 0)) return;
            clearPrivAudioPreview();
            _privAudioPreviewUrl = URL.createObjectURL(blob);
            _privAudioPreviewEl = new Audio(_privAudioPreviewUrl);
            const btn = document.getElementById('privAudioPreviewBtn');
            if (btn) btn.textContent = '⏸';
            _privAudioPreviewEl.addEventListener('ended', () => {
                if (btn) btn.textContent = '▶';
            });
            if (typeof ensureSpeakerOutput === 'function') ensureSpeakerOutput();
            _privAudioPreviewEl.play().catch(() => { if (btn) btn.textContent = '▶'; });
        }
        function clearPrivAudioDraft() {
            stopPrivAudioRecording(true);
            clearPrivAudioPreview();
            if (_privAudioDraftBlob) {
                _privAudioDraftBlob = null;
                _privAudioDraftMime = '';
                _privAudioDraftName = '';
            } else if (_privAudioHasExisting) {
                _privAudioDeleteExisting = true;
            }
            _updatePrivAudioFormUI();
        }

        let _savingPrivatePrayer = false;
        async function savePrivatePrayer() {
            if (_savingPrivatePrayer) return;
            _savingPrivatePrayer = true;
            const saveBtn = document.getElementById('privSaveBtn');
            if (saveBtn) saveBtn.disabled = true;
            // Async fonksiyonda oluşan hata onclick'ten sessizce yutulmasın:
            // herhangi bir sorun olursa kullanıcıya AÇIK pencerayla bildirilir.
            try {
                await _savePrivatePrayerInner();
            } catch (e) {
                console.error('Kişisel dua kaydetme hatası:', e);
                const msg = 'Kişisel dua kaydedilemedi:\n\n' + (e && e.message ? e.message : 'bilinmeyen hata');
                try { alert(msg); } catch (_) { showToast(msg, 10000); }
            } finally {
                _savingPrivatePrayer = false;
                if (saveBtn) saveBtn.disabled = false;
            }
        }

        async function _savePrivatePrayerInner() {
            ensureStateLists();
            const wasEditing = !!window._editingPrivId;

            // Kişisel dualar kullanıcının KENDİ Google Drive alanında saklanır;
            // Drive bağlı değilse önce bağlantı (izin) istenir.
            if (!ensureDriveForPrivatePrayers()) return;

            const name = (document.getElementById('privName')?.value || '').trim();
            const text = (document.getElementById('privText')?.value || '').trim();
            const arabic = (document.getElementById('privArabic')?.value || '').trim();
            const meaning = (document.getElementById('privMeaning')?.value || '').trim();
            const source = (document.getElementById('privSource')?.value || '').trim();
            let category = (document.getElementById('privCategory')?.value || 'genel').trim();
            if (category === '__new__') {
                const customCat = (document.getElementById('privCustomCategory')?.value || '').trim();
                category = customCat || 'diger';
            }
            const goalRaw = document.getElementById('privGoal')?.value;
            
            if (!name) return showToast(window.t ? window.t('toast_prayer_name_empty') : 'Dua adı boş olamaz');
            if (!text) return showToast(window.t ? window.t('toast_prayer_text_empty') : 'Dua metni boş olamaz');

            let goal = parseInt(goalRaw, 10);
            if (Number.isNaN(goal) || goal < 1) goal = 33;

            if (isPrivAudioRecording()) {
                const generation = _privAudioGeneration;
                await stopPrivAudioRecordingAndCapture();
                if (generation !== _privAudioGeneration || document.hidden) return;
            }
            const pendingAudioBlob = _privAudioDraftBlob;
            const pendingAudioMime = _privAudioDraftMime;
            const shouldDeleteAudio = wasEditing && !pendingAudioBlob && _privAudioDeleteExisting;

            let privId = window._editingPrivId || ('priv_' + generateId());
            const prayerData = {
                id: privId,
                name, goal, count: 0, text, meaning, arabic, source,
                category, tur: category,
                uid: currentUser || 'guest',
                status: 'private',
                _private: true,
                createdAt: new Date().toISOString()
            };

            if (window._editingPrivId) {
                // Uygulama yeniden başlayınca customDepotPrayers tanımsız olur; düzenleme
                // yolunda guard yoktu → TypeError oluşup async olduğundan sessizce yutuluyordu.
                state.customDepotPrayers = state.customDepotPrayers || [];
                const index = state.customDepotPrayers.findIndex(p => p.id === window._editingPrivId);
                if (index !== -1) state.customDepotPrayers[index] = prayerData;
                
                if (window.cachedPrivatePrayers) {
                    const cIndex = window.cachedPrivatePrayers.findIndex(p => p.id === window._editingPrivId);
                    if (cIndex !== -1) window.cachedPrivatePrayers[cIndex] = prayerData;
                }
                showToast(window.t ? window.t('toast_prayer_updated') : 'Dua başarıyla güncellendi');
            } else {
                state.customDepotPrayers = state.customDepotPrayers || [];
                state.customDepotPrayers.unshift(prayerData);
                if (window.cachedPrivatePrayers) window.cachedPrivatePrayers.unshift(prayerData);
                showToast(window.t ? window.t('toast_prayer_added') : 'Kişisel dua eklendi');
            }
            
            // Kişisel dua içeriği yalnızca Drive'a yazılır.
            // Bekleyen işlemi işaretle: push beklerken yenileme gelirse düzenleme/silme geri alınmasın.
            (window._privLocalOps = window._privLocalOps || new Map()).set(String(privId), { op: 'set', prayer: JSON.parse(JSON.stringify(prayerData)) });
            driveQueuePrivatePush();

            if (pendingAudioBlob && typeof saveUserAudio === 'function') {
                try {
                    await saveUserAudio(privId, pendingAudioBlob, pendingAudioMime);
                } catch (audioErr) {
                    console.error('Kişisel dua sesi kaydedilemedi:', audioErr);
                    showToast((audioErr && audioErr.message) || 'Ses kaydedilemedi');
                }
            } else if (shouldDeleteAudio && typeof deleteUserAudio === 'function') {
                try {
                    await deleteUserAudio(privId);
                } catch (_) {}
            }
            resetPrivAudioFormState(null);

            window._editingPrivId = null;
            save();
            if (typeof updateUI === 'function') updateUI();
            
            document.getElementById('btnDeletePrivatePrayer').style.display = 'none';
            const btnSuggestReset = document.getElementById('btnSuggestPrivatePrayer');
            if (btnSuggestReset) btnSuggestReset.style.display = 'none';

            // UI'ı HEMEN güncelle (çoklu tıklamayı engellemek için)
            document.getElementById('privName').value = '';
            document.getElementById('privText').value = '';
            document.getElementById('privArabic').value = '';
            document.getElementById('privMeaning').value = '';
            document.getElementById('privSource').value = '';
            document.getElementById('privGoal').value = '';
            const privCatEl = document.getElementById('privCategory');
            if (privCatEl) privCatEl.value = 'genel';
            const customRow = document.getElementById('privCustomCategoryRow');
            if (customRow) customRow.style.display = 'none';
            const customInput = document.getElementById('privCustomCategory');
            if (customInput) customInput.value = '';
            if (typeof populateTypeFilters === 'function') populateTypeFilters();
            
            if (typeof renderDepotByCategory === 'function') {
                renderDepotByCategory();
            }
            if (typeof renderPrivatePrayerList === 'function') {
                renderPrivatePrayerList();
            }
            if (typeof renderZikirlerimModalRows === 'function') {
                renderZikirlerimModalRows();
            }
            
            // Yeni eklenen kişisel dua otomatik bir listeye eklenir (listede hemen görünsün).
            // Hedef: liste düzenleyicisi açıkken DÜZENLENEN liste; değilse aktif liste.
            let addedToListId = null;
            if (!wasEditing) {
                let targetLst = null;
                if (_editingListId) {
                    targetLst = (state.lists || []).find(l => l && l.id === _editingListId && !l.virtualSharedList) || null;
                }
                if (!targetLst) {
                    const activeLst = getActiveList();
                    if (activeLst && !activeLst.virtualSharedList) targetLst = activeLst;
                }
                if (targetLst) {
                    if (!Array.isArray(targetLst.items)) targetLst.items = [];
                    targetLst.items.unshift({
                        id: privId, prayerId: privId,
                        name, goal, count: 0, text, meaning, arabic, source,
                        _private: true
                    });
                    if (targetLst.id === state.activeListId) syncActiveListIntoState();
                    addedToListId = targetLst.id;
                    showToast(`Kişisel dua "${targetLst.name}" listesine eklendi`);
                }
            }
            save();

            // Profil sekmesine (veya depo sekmesine) geri dön
            ['listelerim','depo'].forEach(t => {
                const btn = document.getElementById('tab-' + t);
                const panel = document.getElementById('panel-' + t);
                if (btn) btn.classList.toggle('active', t === 'listelerim');
                if (panel) panel.style.display = t === 'listelerim' ? '' : 'none';
            });
            _currentListTab = 'listelerim';
            showList(); // Modalı açarak sonucu göster
            if (addedToListId) openListEditor(addedToListId); // Yeni duayı listede göster
            if (!wasEditing) {
                setTimeout(() => {
                    promptSuggestPrayerAfterCreate(privId, name);
                }, 400);
            }
        }

        function promptSuggestPrayerAfterCreate(privId, prayerName) {
            const modal = document.createElement("div");
            modal.className = "auth-overlay";
            modal.style.display = "flex";
            modal.style.zIndex = "9999";
            modal.innerHTML = `
                <div class="auth-container" style="text-align:center; padding:25px; max-width:340px; width:90%; border-radius:18px;">
                    <div style="font-size:3rem; margin-bottom:10px;">🤲</div>
                    <h2 style="font-size:1.25rem; margin-bottom:8px; color:var(--text); font-weight:800;">Duanız Kaydedildi! 🌿</h2>
                    <p style="color:var(--muted); margin-bottom:14px; font-size:0.92rem; line-height:1.5;">
                        <b>"${escapeHtml(prayerName || '')}"</b> duanızı diğer kullanıcıların da okuyabilmesi için Dua Deposuna önermek ister misiniz?
                    </p>
                    <div style="font-size:0.8rem; color:#2ecc71; background:rgba(46,204,113,0.1); border:1px solid rgba(46,204,113,0.25); border-radius:8px; padding:8px 10px; margin-bottom:18px; text-align:left; line-height:1.4;">
                        🔒 <b>Tam Gizlilik:</b> E-posta veya kimlik bilgileriniz kesinlikle istenmez ve toplanmaz.
                    </div>
                    <div style="display:flex; gap:10px; justify-content:center;">
                        <button class="auth-btn btn-guest" style="flex:1; padding:10px; margin:0;" data-on-click="removeOverlay3">Şimdilik Hayır</button>
                        <button class="auth-btn" style="flex:1; padding:10px; margin:0; background:var(--accent); color:white; font-weight:bold;" data-on-click="removeOverlay3AndSubmitPrivate" data-arg0="${escapeHtml(privId)}">🤲 Dua Öner</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }
        

        function deletePrivatePrayer(privId) {
            if (window.__TV_SILME_KAPALI__) return; // TV'de dua silme varsayılan olarak kapalı
            const modal = document.createElement('div');
            modal.className = 'auth-overlay';
            modal.style.display = 'flex';
            modal.style.zIndex = '9999';
            modal.innerHTML = `
                <div class="auth-container" style="text-align:center; padding:25px; max-width:320px; width:90%;">
                    <div style="font-size:3rem; margin-bottom:10px;"><span class="delete-symbol" aria-hidden="true">−</span></div>
                    <h2 style="font-size:1.2rem; margin-bottom:10px; color:var(--text); font-weight:800;">Duayı Sil</h2>
                    <p style="color:var(--muted); margin-bottom:20px; font-size:0.95rem; line-height:1.5;">Bu kişisel duayı tamamen silmek istediğinize emin misiniz? Bu işlem geri alınamaz.</p>
                    <div style="display:flex; gap:10px; justify-content:center;">
                        <button class="auth-btn btn-guest" style="flex:1; padding:10px; margin:0;" data-on-click="removeOverlay3">İptal</button>
                        <button class="auth-btn btn-google" style="flex:1; padding:10px; margin:0; background:#e74c3c; border-color:#c0392b; color:#fff;" data-on-click="removeOverlay3AndDeletePrivate" data-arg0="${escapeHtml(privId)}">Evet, Sil</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        async function executeDeletePrivatePrayer(privId) {
            if (window.__TV_SILME_KAPALI__) return; // TV'de dua silme varsayılan olarak kapalı
            // UI'ı HEMEN güncelle (Hem lokalden hem önbellekten sil)
            if (state.customDepotPrayers) {
                state.customDepotPrayers = state.customDepotPrayers.filter(p => p.id !== privId);
                save();
            }
            if (window.cachedPrivatePrayers) {
                window.cachedPrivatePrayers = window.cachedPrivatePrayers.filter(p => p.id !== privId);
            }
            // Drive kopyasından da düş: silme işlemi işaretlenir, debounced push ile Drive'a yazılır
            (window._privLocalOps = window._privLocalOps || new Map()).set(String(privId), { op: 'del' });
            driveQueuePrivatePush();
            if (typeof deleteUserAudio === 'function' && typeof hasUserAudio === 'function' && hasUserAudio(privId)) {
                deleteUserAudio(privId).catch(() => {});
            }
            
            if (typeof renderPrivatePrayerList === 'function') renderPrivatePrayerList();
            if (typeof renderZikirlerimModalRows === 'function') renderZikirlerimModalRows();
            renderDepotByCategory();
            showToast(window.t ? window.t('toast_prayer_deleted') : 'Dua silindi');
            
            if (window._editingPrivId === privId) {
                openAddPrayerTab();
            }
        }
        
        function editPrivatePrayer(privId) {
            const prayers = getPrivatePrayers();
            const prayer = prayers.find(p => p.id === privId);
            if (!prayer) return;
            document.getElementById('btnDeletePrivatePrayer').style.display = 'block';
            const btnSuggest = document.getElementById('btnSuggestPrivatePrayer');
            if (btnSuggest) {
                const alreadySuggested = !!(prayer.suggested || prayer._pendingAdmin || prayer.status === 'bekliyor' || prayer.status === 'pending' || prayer.status === 'suggested' || prayer.status === 'onaylandi' || prayer.status === 'onaylandı' || prayer.status === 'public');
                if (alreadySuggested) {
                    btnSuggest.style.display = 'none';
                } else {
                    btnSuggest.style.display = 'block';
                    btnSuggest.textContent = '🤲 Dua Öner';
                    btnSuggest.disabled = false;
                    btnSuggest.style.opacity = '1';
                }
            }
            document.getElementById('privName').value = prayer.name || '';
            document.getElementById('privText').value = prayer.text || '';
            document.getElementById('privArabic').value = prayer.arabic || '';
            document.getElementById('privMeaning').value = prayer.meaning || '';
            document.getElementById('privSource').value = prayer.source || '';
            document.getElementById('privGoal').value = prayer.goal || '';
            const catVal = prayer.category || prayer.tur || 'genel';
            const catSelect = document.getElementById('privCategory');
            const customRow = document.getElementById('privCustomCategoryRow');
            const customInput = document.getElementById('privCustomCategory');
            if (catSelect) {
                const exists = Array.from(catSelect.options).some(o => o.value === catVal);
                if (exists) {
                    catSelect.value = catVal;
                    if (customRow) customRow.style.display = 'none';
                    if (customInput) customInput.value = '';
                } else {
                    catSelect.value = '__new__';
                    if (customRow) customRow.style.display = 'block';
                    if (customInput) customInput.value = catVal;
                }
            }

            // Düzenlemede detay alanları (arapça, meal, kaynak, hedef, kategori, ses) görünür olsun
            const advBox = document.getElementById('depotAddAdvanced');
            if (advBox) advBox.style.display = '';
            const advToggle = document.getElementById('depotAddAdvancedToggle');
            if (advToggle) advToggle.textContent = '▾ Arapça, meal, hedef, ses ve diğer detayları gizle';

            window._editingPrivId = privId;
            resetPrivAudioFormState(privId);
            
            // Kapatılacak modallar varsa kapat
            closeZikirlerimModal();
            const listModal = document.getElementById('listModal');
            if (listModal) { listModal.style.display = 'flex'; listModal.style.zIndex = '7000'; }
            
            // 'Dua Deposu' sekmesine geç ve üstteki 'Dua Ekle' formunu aç
            if (typeof toggleDepotAddForm === 'function') toggleDepotAddForm(true);
            switchListTab('depo');
            
            showToast('Düzenleme modundasınız. Değişiklikleri yapıp kaydedin.');
        }
        
        function submitSinglePrivatePrayer(privId) {
            const prayer = getPrivatePrayers().find(p => String(p.id) === String(privId));
            if (!prayer) return showToast('Dua bulunamadı');
            
            const modal = document.createElement("div");
            modal.className = "auth-overlay";
            modal.style.display = "flex";
            modal.style.zIndex = "9999";
            modal.innerHTML = `
                <div class="auth-container" style="text-align:center; padding:25px; max-width:340px; width:90%;">
                    <div style="font-size:3rem; margin-bottom:10px;">🤲</div>
                    <h2 style="font-size:1.25rem; margin-bottom:8px; color:var(--text); font-weight:800;">Dua Öner</h2>
                    <p style="color:var(--muted); margin-bottom:12px; font-size:0.92rem; line-height:1.5;">Bu duayı incelenip genel dua deposuna eklenmesi için Yöneticiye önerebilirsiniz.</p>
                    <div style="font-size:0.8rem; color:#2ecc71; background:rgba(46,204,113,0.1); border:1px solid rgba(46,204,113,0.25); border-radius:8px; padding:8px 10px; margin-bottom:18px; text-align:left; line-height:1.4;">
                        🔒 <b>Tam Gizlilik:</b> E-posta veya hesap bilgileriniz kesinlikle istenmez ve toplanmaz.
                    </div>
                    <div style="display:flex; gap:10px; justify-content:center;">
                        <button class="auth-btn btn-guest" style="flex:1; padding:10px; margin:0;" data-on-click="removeOverlay3">İptal</button>
                        <button class="auth-btn" style="flex:1; padding:10px; margin:0; background:var(--accent); color:white; font-weight:bold;" data-on-click="removeOverlay3AndSubmitPrivate" data-arg0="${escapeHtml(privId)}">Dua Öner</button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        }

        async function executeSubmitSinglePrivatePrayer(privId) {
            const prayer = getPrivatePrayers().find(p => String(p.id) === String(privId));
            if (!prayer) return showToast('Dua bulunamadı');
            showToast('Dua öneriniz iletiliyor... 📤');

            // Lokalde hemen güncelle: bir kere önerilince buton tamamen kaybolsun
            prayer.suggested = true;
            prayer._pendingAdmin = true;
            prayer.status = 'suggested';
            const btnSuggestNow = document.getElementById('btnSuggestPrivatePrayer');
            if (btnSuggestNow) btnSuggestNow.style.display = 'none';
            if (typeof driveQueuePrivatePush === 'function') driveQueuePrivatePush();
            save();
            if (typeof renderPrivatePrayerList === 'function') renderPrivatePrayerList();
            if (typeof renderZikirlerimModalRows === 'function') renderZikirlerimModalRows();
            if (typeof renderDepotByCategory === 'function') renderDepotByCategory();

            try {
                const payload = {
                    id: String(privId),
                    name: String(prayer.name || '').trim(),
                    text: String(prayer.text || '').trim(),
                    arabic: String(prayer.arabic || '').trim(),
                    meaning: String(prayer.meaning || '').trim(),
                    source: String(prayer.source || '').trim(),
                    category: String(prayer.category || 'genel').trim(),
                    tur: String(prayer.tur || prayer.category || 'genel').trim(),
                    goal: Math.max(1, Number(prayer.goal) || 33),
                    createdAt: prayer.createdAt || new Date().toISOString()
                };

                const res = await fetch('https://dualar.garipzeka.workers.dev/api/dua-oner', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    const errMsg = errData?.hata || errData?.error || ('HTTP ' + res.status);
                    throw new Error(errMsg);
                }

                showToast('Dua öneriniz başarıyla iletildi 🤲');
            } catch (e) {
                console.error('[DUA ÖNER] Hata:', e);
                // İletilemedi: öneri işaretini de geri al, yoksa düğme kalıcı kaybolur
                // ve Drive'daki kopyada önerilmiş görünür.
                prayer.suggested = false;
                prayer._pendingAdmin = false;
                prayer.status = 'private';
                save();
                if (typeof driveQueuePrivatePush === 'function') driveQueuePrivatePush();
                if (typeof renderPrivatePrayerList === 'function') renderPrivatePrayerList();
                if (typeof renderZikirlerimModalRows === 'function') renderZikirlerimModalRows();
                if (typeof renderDepotByCategory === 'function') renderDepotByCategory();
                showToast('İletilemedi: ' + (e.message || 'bağlantı hatası'));
            }
        }
        
        function updatePrivateAddGuestNotice() {
            // Kişisel dualar için koşul Drive bağlantısıdır.
            const isGuest = !driveIsConnected();
            let dontShowAgain = false;
            try { dontShowAgain = localStorage.getItem('zikir_hide_priv_add_notice') === '1'; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            const notice = document.getElementById('privAddGuestNotice');
            const cb = document.getElementById('privAddGuestDontShow');
            if (cb) cb.checked = dontShowAgain;
            if (notice) notice.style.display = (isGuest && !dontShowAgain) ? 'block' : 'none';
            // Giriş yapıldıysa ve "Dua Ekle" bekliyorsa formu otomatik aç
            if (!isGuest && window._pendingOpenAddForm) {
                window._pendingOpenAddForm = false;
                const form = document.getElementById('depotAddForm');
                if (form && form.style.display !== 'block') {
                    form.style.display = 'block';
                    const chevron = document.getElementById('depotAddChevron');
                    if (chevron) chevron.textContent = '▴';
                }
            }
            // Alanlar asla kilitlenmez: kullanıcı istediği gibi yazabilir;
            // kaydetmeye çalışınca savePrivatePrayer misafiri giriş ekranına yönlendirir.
            ['privName','privText','privArabic','privMeaning','privSource','privGoal','privCategory','privAudioRecBtn','privAudioFileBtn','privSaveBtn'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.disabled = false;
            });
        }

        function dismissPrivateAddGuestNotice() {
            const cb = document.getElementById('privAddGuestDontShow');
            const hide = !!(cb && cb.checked);
            try { localStorage.setItem('zikir_hide_priv_add_notice', hide ? '1' : '0'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            const notice = document.getElementById('privAddGuestNotice');
            if (notice && hide) notice.style.display = 'none';
        }

        // Yeni dua formunda isteğe bağlı detay alanlarını (arapça, meal, kaynak,
        // hedef, kategori) açar/kapatır. Varsayılan: yalnızca ad + okunuş görünür.
        function toggleDepotAddAdvanced() {
            const box = document.getElementById('depotAddAdvanced');
            if (!box) return;
            const show = (box.style.display === 'none');
            box.style.display = show ? '' : 'none';
            const t = document.getElementById('depotAddAdvancedToggle');
            if (t) t.textContent = show ? '▾ Arapça, meal, hedef, ses ve diğer detayları gizle' : (window.t ? window.t('depot_add_advanced_toggle') : '▸ Arapça, meal, hedef, ses ve diğer detaylar');
        }

        function toggleDepotAddForm(forceOpen) {
            const form = document.getElementById('depotAddForm');
            if (!form) return;
            const show = forceOpen !== undefined ? forceOpen : (form.style.display === 'none' || form.style.display === '');
            window._depotAddExplicitOpen = show;
            // Giriş yapılmamışsa formu açma; önce giriş ekranını göster,
            // giriş tamamlanınca updatePrivateAddGuestNotice formu otomatik açar.
            if (show && !driveIsConnected()) {
                window._pendingOpenAddForm = true;
                promptLogin('🔒 Kişisel dua eklemek için Google hesabınızla giriş yapmanız gerekir.<br><br>ℹ️ Bu uygulamanın amacı: dualar telefonda hiçbir şekilde saklanmaz. Kişisel dualarınız yalnızca bulut hesabınıza kaydedilir, telefona asla yazılmaz.');
                return;
            }
            if (!show) {
                stopPrivAudioRecording(true);
                clearPrivAudioPreview();
            }
            form.style.display = show ? 'block' : 'none';
            const chevron = document.getElementById('depotAddChevron');
            if (chevron) chevron.textContent = show ? '▴' : '▾';
            if (show && typeof updatePrivateAddGuestNotice === 'function') updatePrivateAddGuestNotice();
        }

        function openAddPrayerTab() {
            window._editingPrivId = null;
            resetPrivAudioFormState(null);
            updatePrivateAddGuestNotice();
            document.getElementById('btnDeletePrivatePrayer').style.display = 'none';
            const btnSuggestAddReset = document.getElementById('btnSuggestPrivatePrayer');
            if (btnSuggestAddReset) btnSuggestAddReset.style.display = 'none';
            document.getElementById('privName').value = '';
            document.getElementById('privText').value = '';
            document.getElementById('privArabic').value = '';
            document.getElementById('privMeaning').value = '';
            document.getElementById('privSource').value = '';
            document.getElementById('privGoal').value = '';
            const privCatReset = document.getElementById('privCategory');
            if (privCatReset) privCatReset.value = 'genel';
            const customRowReset = document.getElementById('privCustomCategoryRow');
            if (customRowReset) customRowReset.style.display = 'none';
            const customInputReset = document.getElementById('privCustomCategory');
            if (customInputReset) customInputReset.value = '';
            // Detay alanları varsayılan olarak katlı gelsin
            const advBoxReset = document.getElementById('depotAddAdvanced');
            if (advBoxReset) advBoxReset.style.display = 'none';
            const advToggleReset = document.getElementById('depotAddAdvancedToggle');
            if (advToggleReset) advToggleReset.textContent = window.t ? window.t('depot_add_advanced_toggle') : '▸ Arapça, meal, hedef, ses ve diğer detaylar';
            closeZikirlerimModal();
            const listModal = document.getElementById('listModal');
            if (listModal) { listModal.style.display = 'flex'; listModal.style.zIndex = '7000'; }
            
            // 'Dua Deposu' sekmesine geç ve üstteki 'Dua Ekle' formunu aç
            if (typeof toggleDepotAddForm === 'function') toggleDepotAddForm(true);
            switchListTab('depo');
        }

        function renderPrivatePrayerList() {
            const box = document.getElementById('privatePrayerList');
            if (!box) return;
            const prayers = getPrivatePrayers();
            if (!prayers.length) { box.innerHTML = ''; return; }
            box.innerHTML = '<div class="depot-cat-header">☁️ Buluttaki Kişisel Dualarım</div>' +
                prayers.map(p => `
                    <div class="priv-prayer-card">
                        <div style="flex:1;min-width:0;">
                            <b style="font-size:0.9rem;">${escapeHtml(p.name)}</b>
                            ${p.status === 'reddedildi' ? '<span style="font-size:0.65rem;color:#e74c3c;margin-left:6px;background:rgba(231,76,60,0.1);padding:2px 6px;border-radius:10px;">❌ reddedildi</span>' : ''}
                            <div style="font-size:0.75rem;opacity:0.6;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin-top:4px;">${escapeHtml(p.text || '')}</div>
                            ${p.status === 'reddedildi' && p.rejectReason ? `<div style="font-size:0.7rem; color:#e74c3c; margin-top:4px; font-weight:bold; background:rgba(231,76,60,0.1); padding:4px 8px; border-radius:6px; border:1px dashed rgba(231,76,60,0.5);">Sebep: ${escapeHtml(p.rejectReason)}</div>` : ''}
                        </div>
                        <div style="display:flex;flex-direction:row;gap:6px;flex-shrink:0; margin-top:8px;">
                            ${!(p.suggested || p._pendingAdmin || p.status === 'bekliyor' || p.status === 'pending' || p.status === 'suggested' || p.status === 'onaylandi' || p.status === 'onaylandı' || p.status === 'public')
                                ? `<button class="mini-btn" style="background:rgba(46,204,113,0.15); color:#2ecc71; border:1px solid rgba(46,204,113,0.3); font-weight:bold; padding:6px 12px; flex:1;" data-on-click="submitSinglePrivatePrayer" data-arg0="${escapeHtml(p.id)}" title="Dua Öner">🤲 Dua Öner</button>` : ''}
                            
                            <button class="mini-btn" style="color:#3498db;border-color:rgba(52,152,219,.3); flex:1;" data-on-click="editPrivatePrayer" data-arg0="${escapeHtml(p.id)}" title="Düzenle">✏️ Düzenle</button>
                        </div>
                    </div>`).join('');
        }
        // ─────────────────────────────────────────────────────────────────────
        function clearKuranMemoryOnHome() {
            if (!window._kuranVeri && !window._kuranYukleniyor && !window._kuranIstendi) return;
            window._prayerMemoryGeneration = (window._prayerMemoryGeneration || 0) + 1;
            window._kuranIstendi = false;
            window._kuranTalepPromise = null;
            if (typeof stopDuaAudio === 'function') { try { stopDuaAudio(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
            const isKuran = item => /^k(?:d)?\d+$/.test(String(item && (item.prayerId || item.id) || ''));
            const strip = items => (items || []).forEach(item => {
                if (!isKuran(item)) return;
                item.text = ''; item.meaning = ''; item.arabic = ''; item.source = '';
                item.name = ''; item.title = '';
                delete item.texts; delete item.meanings; delete item.names;
            });
            (state.lists || []).forEach(list => strip(list.items));
            strip(state.items);
            strip(prayerPool);
            (sharedLists || []).forEach(list => strip(list.items));
            const listIds = new Set((window._kuranVeri?.lists || KURAN_TEMPLATE_HEADERS).map(list => String(list.id)));
            window._serverSharedLists = (window._serverSharedLists || []).filter(list => !listIds.has(String(list.id)));
            prayerPool = (prayerPool || []).filter(item => !isKuran(item));
            window._kuranVeri = null;
            window._kuranIsaret = null;
            window._kuranYuklendi = false;
            const filter = document.getElementById('depotTypeFilter');
            if (filter && filter.value === 'kuran') filter.value = '';
            if (typeof _openDepotCategories !== 'undefined') _openDepotCategories.delete('kuran');
            sharedLists = buildSharedListsFromServer(window._serverSharedLists, prayerPool);
            ['listPreviewContent', 'depotRows', 'prayerPickerRows', 'listEditorRows'].forEach(id => {
                document.getElementById(id)?.replaceChildren();
            });
            updateQuranMemoryIndicator();
        }

        function goToHomeScreen() {
            closeAll();
            if (typeof closeZikirlerimModal === 'function') closeZikirlerimModal();
            setActiveListById('list_sayac', { skipPrompt: true });
            clearKuranMemoryOnHome();
        }

        function openDepotTab() {

            depotMultipleMode = false;
            // Doğrudan dua bulma ekranını aç.
            showList();
            setTimeout(() => {
                switchListTab('depo');
            }, 50);
        }

        async function showList() {
            // Menüye her girişte Github verilerini arka planda güncelle
            refreshPublicPrayersBackground();
            try {
                ensureStateLists();
                closeAll();
                _currentListTab = 'listelerim';
                // Ana ekranda Listelerim açıldığında varsayılan olarak kart görünümü gelsin:
                _listViewMode = localStorage.getItem('zikir_list_view_mode') || 'card';
                // Sekmeleri sıfırla
                ['listelerim','depo'].forEach(t => {
                    const btn = document.getElementById('tab-' + t);
                    const panel = document.getElementById('panel-' + t);
                    if (btn) btn.classList.toggle('active', t === 'listelerim');
                    if (panel) panel.style.display = t === 'listelerim' ? '' : 'none';
                });
                closeListEditor();
                renderListManager();
                const modal = document.getElementById('listModal');
                if (modal) { modal.style.display = 'flex'; modal.style.zIndex = '7000'; }
            } catch (err) {
                console.error('showList error:', err);
                const modal = document.getElementById('listModal');
                if (modal) { modal.style.display = 'flex'; modal.style.zIndex = '7000'; }
            }
        }

        async function deleteDuaAt(i) {
            if (window.__TV_SILME_KAPALI__) return; // TV'de dua silme varsayılan olarak kapalı
            if (!(await ensureActiveListEditable('dua silme'))) return;
            if (!Array.isArray(state.items) || !state.items[i]) return;
            const it = resolveDuaItem(state.items[i]);
            const delMsg = window.t ? window.t('confirm_delete_dua_named', { name: it.name }) : `"${it.name}" duası bu listeden çıkarılacak. Dua deposunda kalmaya devam eder.`;
            openDeleteDuaConfirm(delMsg, () => {
                if (!state.items[i]) return; // onay beklerken liste değişmiş olabilir
                state.items.splice(i, 1);
                if (state.active >= state.items.length) state.active = Math.max(0, state.items.length - 1);
                syncStateBackToActiveList();
                save();
                showList();
                updateUI();
            });
        }

        async function moveDua(i, dir) {
            if (!(await ensureActiveListEditable('sıralama değişikliği'))) return;
            const target = i + dir;
            if (target < 0 || target >= state.items.length) return;
            const temp = state.items[i];
            state.items[i] = state.items[target];
            state.items[target] = temp;
            syncStateBackToActiveList();
            save();
            showList();
        }

        // ─── SÜRÜKLE-BIRAK İLE YENİDEN SIRALAMA ────────────────────────────────
        let _dragState = null;
        let _dragInitDone = false;

        function initDragReorder() {
            ['listRows', 'listEditorRows', 'listManagerRows'].forEach(containerId => {
                const cont = document.getElementById(containerId);
                if (!cont) return;
                if (cont._dragBound) return;
                cont._dragBound = true;
                cont.addEventListener('pointerdown', _dragPointerDown);
                cont.addEventListener('pointermove', _dragPointerMove);
                cont.addEventListener('pointerup', _dragPointerUp);
                cont.addEventListener('pointercancel', _dragCancel);
                cont.addEventListener('lostpointercapture', _dragCancel);
                cont.addEventListener('click', e => {
                    if (Date.now() < (cont._suppressClickUntil || 0)) { e.preventDefault(); e.stopImmediatePropagation(); }
                }, true);
            });
        }

        function _dragPointerDown(e) {
            if (_dragState || e.isPrimary === false || (e.button !== undefined && e.button !== 0)) return;
            if (!e.target.closest || !e.target.closest('.drag-grip')) return;
            // Butonlara dokunulduğunda sürükleme başlatma (tıklama serbest kalsın)
            if (e.target.closest && e.target.closest('button, input, textarea, select, a')) return;

            // 1. Liste sıralama (listManagerRows içindeki listeler: hem liste hem kart görünümü)
            const listCard = e.target.closest ? e.target.closest('[data-list-idx]') : null;
            if (listCard) {
                const container = listCard.parentElement;
                if (!container) return;
                const src = parseInt(listCard.getAttribute('data-list-idx'), 10);
                if (isNaN(src)) return;
                _dragState = {
                    pointerId: e.pointerId, originRect: { top: listCard.getBoundingClientRect().top, left: listCard.getBoundingClientRect().left, width: listCard.offsetWidth, height: listCard.offsetHeight },
                    container, src, startX: e.clientX, startY: e.clientY,
                    moved: false, target: src, offsetY: 0, offsetX: 0,
                    isListManagerDrag: true,
                    selector: '[data-list-idx]'
                };
                listCard.setPointerCapture(e.pointerId);
                return;
            }

            // 2. Dua sıralama (listRows ve listEditorRows içindeki dualar)
            const card = e.target.closest ? e.target.closest('.list-item[data-idx]') : null;
            if (!card) return;
            const container = card.parentElement;
            if (!container) return;
            const src = parseInt(card.getAttribute('data-idx'), 10);
            if (isNaN(src)) return;
            _dragState = {
                pointerId: e.pointerId, originRect: { top: card.getBoundingClientRect().top, left: card.getBoundingClientRect().left, width: card.offsetWidth, height: card.offsetHeight },
                container, src, startX: e.clientX, startY: e.clientY,
                moved: false, target: src, offsetY: 0,
                listId: container.id === 'listEditorRows' && typeof _editingListId === 'string' ? _editingListId : null,
                selector: '.list-item[data-idx]'
            };
            card.setPointerCapture(e.pointerId);
        }

        function _dragPointerMove(e) {
            const d = _dragState;
            if (!d || e.pointerId !== d.pointerId) return;
            e.preventDefault();
            d.lastY = e.clientY; d.lastX = e.clientX;
            if (!d.scrollFrame) d.scrollFrame = requestAnimationFrame(_dragAutoScroll);
            const dx = e.clientX - d.startX;
            const dy = e.clientY - d.startY + (d.scrollOffset || 0);
            if (!d.moved) {
                if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
                d.moved = true;
                e.preventDefault();
                hapticVibrate(10);
                document.body.style.userSelect = 'none';
                document.body.style.webkitUserSelect = 'none';
            }
            const sel = d.selector || '.list-item[data-idx]';
            const card = d.container.querySelector('.dragging') || d.container.querySelector(sel + (d.isListManagerDrag ? '[data-list-idx="' + d.src + '"]' : '[data-idx="' + d.src + '"]'));
            if (!card) return;
            card.classList.add('dragging');
            if (d.isListManagerDrag && _listViewMode === 'card' && !card.classList.contains('reading-list-card')) {
                card.style.transform = `translate(${dx}px, ${dy}px) scale(1.03)`;
            } else {
                card.style.transform = 'translateY(' + dy + 'px)';
            }
            d.offsetY = dy;
            d.offsetX = dx;

            // Hedef indeksi: sürüklenen öğenin ortasına en yakın öğe
            const cards = Array.from(d.container.querySelectorAll(sel));
            const srcCard = cards.find(c => c !== card && parseInt(c.getAttribute(d.isListManagerDrag ? 'data-list-idx' : 'data-idx'), 10) === d.src) || card;
            const srcRect = d.originRect;
            const cardCenterX = srcRect.left + srcRect.width / 2 + dx;
            const cardCenterY = srcRect.top + srcRect.height / 2 + dy;

            let target = d.src;
            let bestDist = (d.isListManagerDrag && _listViewMode === 'card' && !card.classList.contains('reading-list-card')) ? Math.hypot(dx, dy) : Math.abs(dy);
            cards.forEach(c => {
                const idx = parseInt(c.getAttribute(d.isListManagerDrag ? 'data-list-idx' : 'data-idx'), 10);
                if (idx === d.src) return;
                const rect = c.getBoundingClientRect();
                const midX = rect.left + rect.width / 2;
                const midY = rect.top + rect.height / 2;
                const dist = (d.isListManagerDrag && _listViewMode === 'card' && !card.classList.contains('reading-list-card'))
                    ? Math.hypot(cardCenterX - midX, cardCenterY - midY)
                    : Math.abs(cardCenterY - midY);
                if (dist < bestDist) { bestDist = dist; target = idx; }
            });

            // Görsel hedef göstergesi
            cards.forEach(c => { c.classList.remove('drag-target-top', 'drag-target-bottom', 'drag-target-card'); });
            if (target !== d.src) {
                const tc = cards.find(c => parseInt(c.getAttribute(d.isListManagerDrag ? 'data-list-idx' : 'data-idx'), 10) === target);
                if (tc) {
                    if (d.isListManagerDrag && _listViewMode === 'card' && !card.classList.contains('reading-list-card')) {
                        tc.classList.add('drag-target-card');
                    } else {
                        tc.classList.add(target < d.src ? 'drag-target-top' : 'drag-target-bottom');
                    }
                    if (target !== d.target) {
                        d.target = target;
                        // Kenar kaydırması ayrı animasyon döngüsünde yapılır.
                    }
                }
            } else if (d.target !== d.src) {
                d.target = d.src;
            }
        }

        function _dragPointerUp(e) {
            const d = _dragState;
            if (!d || (e && e.pointerId !== d.pointerId)) return;
            cancelAnimationFrame(d.scrollFrame);
            _dragState = null;
            document.body.style.userSelect = '';
            document.body.style.webkitUserSelect = '';
            d.container.querySelectorAll('.list-item, .list-card').forEach(c => {
                c.classList.remove('dragging', 'drag-target-top', 'drag-target-bottom', 'drag-target-card');
                c.style.transform = '';
            });
            if (d.moved) d.container._suppressClickUntil = Date.now() + 350;
            if (!d.moved || d.target === d.src) return;

            const target = d.target;
            const src = d.src;

            // ─── 1. Liste Sıralama (listManagerRows) ───
            if (d.isListManagerDrag) {
                ensureStateLists();
                const visibleLists = visiblePersonalLists().filter(l => l.id !== 'list_sayac' && l.id !== 'list_default' && !l.autoSingleList);
                if (src < 0 || src >= visibleLists.length || target < 0 || target >= visibleLists.length) return;
                const srcList = visibleLists[src];
                const targetList = visibleLists[target];
                if (!srcList || !targetList) return;

                const actualSrcIdx = state.lists.indexOf(srcList);
                const actualTargetIdx = state.lists.indexOf(targetList);
                if (actualSrcIdx !== -1 && actualTargetIdx !== -1) {
                    const moved = state.lists.splice(actualSrcIdx, 1)[0];
                    state.lists.splice(actualTargetIdx, 0, moved);
                    save(true);
                    renderListManager();
                    if (typeof renderZikirlerimModalRows === 'function') renderZikirlerimModalRows();
                    updateUI();
                    hapticVibrate(15);
                }
                return;
            }

            // ─── 2. Dua Sıralama (listEditorRows veya listRows) ───
            const listId = d.listId;
            if (listId) {
                const lst = (state.lists || []).find(l => l.id === listId);
                if (!lst || !Array.isArray(lst.items)) return;
                if (src < 0 || src >= lst.items.length || target < 0 || target >= lst.items.length) return;
                const it = lst.items.splice(src, 1)[0];
                lst.items.splice(target, 0, it);
                let active = listId === state.activeListId ? state.active : (lst.active || 0);
                if (active === src) active = target;
                else if (active > src && active <= target) active--;
                else if (active < src && active >= target) active++;
                lst.active = active;
                if (listId === state.activeListId) {
                    state.items = lst.items;
                    state.active = active;
                }
                save(true);
                renderListEditorRows(listId);
                if (listId === state.activeListId) updateUI();
                return;
            }

            // ── Aktif liste görünümü (listRows) ──
            if (!Array.isArray(state.items)) return;
            if (src < 0 || src >= state.items.length || target < 0 || target >= state.items.length) return;
            const it = state.items.splice(src, 1)[0];
            state.items.splice(target, 0, it);
            if (state.active === src) state.active = target;
            else if (state.active > src && state.active <= target) state.active--;
            else if (state.active < src && state.active >= target) state.active++;
            syncStateBackToActiveList();
            save(true);
            if (typeof renderActiveListRows === 'function') renderActiveListRows();
            updateUI();
        }

        function _dragAutoScroll() {
            const d = _dragState;
            if (!d) return;
            d.scrollFrame = null;
            if (d.moved) {
                let scrollBox = d.container;
                while (scrollBox && scrollBox !== document.body) {
                    if (scrollBox.scrollHeight > scrollBox.clientHeight && /auto|scroll/.test(getComputedStyle(scrollBox).overflowY)) break;
                    scrollBox = scrollBox.parentElement;
                }
                if (scrollBox && scrollBox !== document.body) {
                    const r = scrollBox.getBoundingClientRect();
                    const edge = Math.min(56, r.height / 4);
                    const speed = d.lastY < r.top + edge ? -Math.min(12, (r.top + edge - d.lastY) / 4)
                        : d.lastY > r.bottom - edge ? Math.min(12, (d.lastY - r.bottom + edge) / 4) : 0;
                    const before = scrollBox.scrollTop;
                    scrollBox.scrollTop += speed;
                    const delta = scrollBox.scrollTop - before;
                    d.originRect.top -= delta;
                    d.scrollOffset = (d.scrollOffset || 0) + delta;
                    if (delta) {
                        d.scrollFrame = -1;
                        _dragPointerMove({ pointerId: d.pointerId, clientX: d.lastX, clientY: d.lastY, preventDefault() {} });
                    }
                }
            }
            d.scrollFrame = requestAnimationFrame(_dragAutoScroll);
        }

        function _dragCancel(e) {
            const d = _dragState;
            if (!d || (e && e.pointerId !== d.pointerId)) return;
            cancelAnimationFrame(d.scrollFrame);
            _dragState = null;
            document.body.style.userSelect = '';
            document.body.style.webkitUserSelect = '';
            d.container.querySelectorAll('.list-item, .list-card').forEach(c => {
                c.classList.remove('dragging', 'drag-target-top', 'drag-target-bottom', 'drag-target-card');
                c.style.transform = '';
            });
        }

        function hapticVibrate(durationOrPattern) {
            try {
                const av = window.AndroidVibration;
                if (av && typeof av.vibrate === 'function') {
                    // APK: WebView'in navigator.vibrate çağrıları, sistemdeki "dokunsal titreşim"
                    // ayarı kapalıyken Android tarafından sessizce yutulur. Bu yüzden burada
                    // doğrudan OS Vibrator servisine bağlanan köprüyü kullan; webview çağrısı hiç yapılmaz.
                    const pattern = Array.isArray(durationOrPattern) ? durationOrPattern : [durationOrPattern];
                    const joined = pattern.map(n => Math.max(0, Math.min(Number(n) || 0, 5000))).join(',');
                    if (typeof av.vibratePattern === 'function') {
                        av.vibratePattern(joined); // tam desen: titret-mola-titret…
                    } else {
                        av.vibrate(Math.max(0, Number(pattern[0]) || 0)); // eski APK köprüsü: tek atış
                    }
                } else if (navigator.vibrate) {
                    // Web/PWA: tarayıcı titreşimi OS ayarına tabidir, JS ile bypass edilemez.
                    navigator.vibrate(durationOrPattern);
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }
        // ─── GOOGLE DRIVE BAĞLANTI GÖSTERGESİ + OTOMATİK YENİDEN BAĞLANMA ───
        // 'ok' = Drive bağlı (yeşil), 'fail' = bağlı değil (kırmızı),
        // 'checking' = sorgulanıyor, 'unknown' = henüz bilinmiyor.
        // Kararlılık stratejisi:
        //  - Kırmızıyken 15 sn'de bir hızlı yoklama (hemen toparlama),
        //  - Yeşilken yavaş yoklama (60 sn, gerçek trafik varsa gerek yok),
        //  - Bağlantı geri gelince (fail → ok) kişisel dualar OTOMATİK tazelenir,
        //  - Uygulama ön plana gelince / internet dönünce anında kontrol.
        let fbConnState = 'unknown';
        let fbConnLastCheck = 0;
        let fbConnLastOk = 0;
        let fbConnCheckTimer = null;

        function setDriveConnState(newState) {
            fbConnState = newState;
            const el = document.getElementById('fbCloudStatus');
            const txt = document.getElementById('fbCloudStatusText');
            if (!el) return;
            if (!currentUser || currentUser === 'guest_user') { el.style.display = 'none'; return; }
            el.style.display = 'flex';
            el.classList.remove('ok', 'fail', 'checking', 'unknown');
            el.classList.add(newState === 'ok' ? 'ok' : 'fail');
            if (txt) {
                txt.textContent = newState === 'ok' ? 'Google Drive bağlı 🟢' : 'Google Drive bağlı değil ⚪';
            }
        }

        async function checkDriveConnection(manual = false) {
            if (!currentUser || currentUser === 'guest_user') return;
            const connected = typeof driveIsConnected === 'function' && driveIsConnected();
            setDriveConnState(connected ? 'ok' : 'fail');
            if (manual) showToast(connected ? '☁️ Google Drive bağlı ve aktif' : '☁️ Google Drive bağlı değil');
        }

        function scheduleDriveConnChecks() {
            if (currentUser && currentUser !== 'guest_user') {
                checkDriveConnection();
            }
        }

        // Uygulama ön plana döndüğünde (uygulama değiştirme, ekran açma) bağlantı
        // değişmiş olabilir — anında kontrol ve gerekirse tazeleme.
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'visible') return;
            if (!currentUser || currentUser === 'guest_user') return;
            checkDriveConnection();
        });

        function closeTopMenu() {
            const menu = document.getElementById('topActionMenu');
            if (menu) {
                if (menu.open && typeof menu.close === 'function') menu.close();
                menu.classList.remove('open');
                menu.style.maxHeight = '';
            }
            document.querySelectorAll('.top-menu-toggle').forEach(btn => btn.classList.remove('active'));
        }
        function updateTopActionMenuMaxHeight() {
            const menu = document.getElementById('topActionMenu');
            if (!menu || !menu.classList.contains('open')) return;
            const vh = window.visualViewport?.height || window.innerHeight;
            if (vh > 0) menu.style.maxHeight = Math.floor(vh) + 'px';
        }
        const menuPanel = document.getElementById('topActionMenu');
        if (menuPanel) {
            menuPanel.querySelector('#menuClose')?.addEventListener('click', closeTopMenu);
            menuPanel.addEventListener('cancel', event => { event.preventDefault(); closeTopMenu(); });
            menuPanel.addEventListener('click', event => {
                if (event.target !== menuPanel) return;
                const rect = menuPanel.getBoundingClientRect();
                if (event.clientY < rect.top || event.clientX < rect.left || event.clientX > rect.right) closeTopMenu();
            });
            const account = menuPanel.querySelector('#menuAccount');
            account?.addEventListener('toggle', () => {
                if (account.open) account.scrollIntoView?.({block:'nearest'});
            });
        }
        window.addEventListener('resize', updateTopActionMenuMaxHeight);
        if (window.visualViewport) window.visualViewport.addEventListener('resize', updateTopActionMenuMaxHeight);
        function toggleTopMenu(event, basilan) {
            event?.stopPropagation();
            const menu = document.getElementById('topActionMenu');
            // Tıklamalar document üzerinden dağıtılır; event.currentTarget düğme değil document'tır.
            const toggle = basilan || document.getElementById(document.body.classList.contains('is-sayac') ? 'sadeTopMenuToggle' : 'topMenuToggle');
            
            if (menu && toggle) {
                const wrap = toggle.closest('.top-menu-wrap');
                if (wrap && menu.parentElement !== wrap) {
                    wrap.appendChild(menu);
                }
            }
            
            if (!menu) return;
            if (menu.classList.contains('open')) { closeTopMenu(); return; }
            updateTopMenuAccount();
            const account = menu.querySelector('#menuAccount');
            if (account) account.open = false;
            menu.classList.add('open');
            updateTopActionMenuMaxHeight();
            if (typeof menu.showModal === 'function') menu.showModal();
            menu.scrollTop = 0;
            toggle?.classList.add('active');
            if (driveIsConnected()) {
                setDriveConnState(fbConnState);
                if (Date.now() - fbConnLastCheck > 60000) checkDriveConnection();
            }
        }
        function topMenuAccountAction() {
            if (!driveIsConnected()) {
                closeTopMenu();
                driveStartConnect();
            } else {
                if (confirm(window.t ? window.t('confirm_logout') : 'Oturumu kapatmak istediğinize emin misiniz?')) {
                    driveDisconnect();
                    if (typeof logoutUser === 'function') logoutUser();
                    closeTopMenu();
                }
            }
        }
        function updateTopMenuAccount() {
            const connected = driveIsConnected();
            const badge = document.getElementById('menuAccountStatus');
            if (badge) {
                const key = connected ? 'menu_linked' : 'menu_unlinked';
                badge.classList.toggle('linked', connected);
                badge.dataset.i18n = key;
                badge.textContent = window.t ? window.t(key) : (connected ? 'Bağlı' : 'Bağlı değil');
                const title = window.t ? window.t('menu_user_account') : 'Kullanıcı Hesabı';
                badge.closest('summary')?.setAttribute('aria-label', title + ', ' + badge.textContent);
            }
            const userInfo = document.getElementById('topMenuUserInfo');
            const fbStatus = document.getElementById('fbCloudStatus');
            const btn = document.getElementById('topMenuAccountBtn');
            const label = document.getElementById('topMenuAccountLabel');
            const icon = document.getElementById('topMenuAccountIcon');

            if (!connected) {
                // Giriş yapılmamış (Misafir) - metin göstermeye gerek yok, doğrudan Giriş Yap butonu
                if (userInfo) {
                    userInfo.style.display = 'none';
                    userInfo.textContent = '';
                }
                if (fbStatus) fbStatus.style.display = 'none';
                if (btn) {
                    btn.classList.remove('danger');
                    btn.style.background = 'linear-gradient(90deg, rgba(46, 204, 113, 0.22), rgba(46, 204, 113, 0.08))';
                    btn.style.border = '1px solid rgba(46, 204, 113, 0.55)';
                    btn.style.color = '#2ecc71';
                    btn.style.fontWeight = '800';
                    btn.title = window.t ? window.t('auth_google_btn') : 'Google ile Giriş Yap';
                }
                if (label) label.textContent = window.t ? window.t('auth_google_btn') : 'Google ile Giriş Yap';
                if (icon) {
                    icon.setAttribute('fill', 'none');
                    icon.setAttribute('stroke', 'currentColor');
                    icon.innerHTML = '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>';
                }
            } else {
                // Giriş yapılmış
                if (userInfo) {
                    userInfo.style.display = 'block';
                    userInfo.textContent = state.driveAccountEmail || currentEmail || 'Google Hesabı';
                    userInfo.style.overflow = 'hidden';
                    userInfo.style.textOverflow = 'ellipsis';
                    userInfo.style.whiteSpace = 'nowrap';
                    userInfo.style.fontWeight = '700';
                    userInfo.style.fontSize = '0.82rem';
                    userInfo.style.padding = '4px 6px';
                }
                if (fbStatus) {
                    fbStatus.style.display = 'flex';
                    setDriveConnState('ok');
                }
                if (btn) {
                    btn.classList.add('danger');
                    btn.style.background = '';
                    btn.style.border = '';
                    btn.style.color = '#e74c3c';
                    btn.style.fontWeight = '700';
                    btn.title = window.t ? window.t('menu_sign_out') : 'Çıkış Yap';
                }
                if (label) label.textContent = window.t ? window.t('menu_sign_out') : 'Çıkış Yap';
                if (icon) {
                    icon.setAttribute('fill', 'none');
                    icon.setAttribute('stroke', 'currentColor');
                    icon.innerHTML = '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>';
                }
            }
        }
        // ─── LİSTE YEDEĞİ (giriş yapmamış kullanıcılar dahil) ─────────────────
        // Yedek: liste id + liste adı + dua id'leri + hedef sayısı + istatistikler + görünüm/genel ayarlar.
        // Dua metinleri yazılmaz; sayaç ilerlemesi ve tüm istatistikler korunur.
        function buildListBackup(fullSync = true) {
            try { syncStateBackToActiveList(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            return {
                app: 'Zikirmatik',
                type: 'liste-yedegi',
                version: 3,
                fullSync,
                exportedAt: new Date().toISOString(),
                activeListId: state.activeListId || '',
                // Verinin kaydedildiği zaman: eşitleme motoru sıfırlama
                // kapsamını bu damga ile belirler (sıfırlamadan sonra kaydedilen
                // veri korunur).
                savedAt: state.savedAt || '',
                deletedListIds: [...(state.deletedListIds || [])],
                lists: (() => {
                    const allLists = [...(state.lists || [])].filter(Boolean);
                    if (fullSync && state.activeListId === 'list_single_prayer') {
                        const single = getActiveList();
                        if (single && single.id) {
                            const index = allLists.findIndex(l => l && l.id === single.id);
                            if (index >= 0) allLists[index] = single; else allLists.push(single);
                        }
                    }
                    if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) {
                        sharedLists.forEach(sl => {
                            if (!allLists.some(l => l.id === sl.id)) allLists.push(sl);
                        });
                    }
                    if (state.selectedSharedList && !allLists.some(l => l.id === state.selectedSharedList.id)) {
                        allLists.push(state.selectedSharedList);
                    }
                    return allLists.filter(l => fullSync || (l.id !== 'list_sayac' && l.id !== 'list_default')).map(l => ({
                        id: String(l.id || ''),
                        name: String(l.name || ''),
                        templateSourceId: l.templateSourceId || l.copiedFromSharedListId || '',
                        copiedFromSharedListId: l.copiedFromSharedListId || l.templateSourceId || '',
                        autoImportedTemplate: !!l.autoImportedTemplate,
                        userModified: !!l.userModified,
                        autoSingleList: !!l.autoSingleList,
                        completedSingleList: !!l.completedSingleList,
                        ...(Math.max(0, Math.floor(Number(l.progressGen) || 0)) > 0 ? { progressGen: Math.max(0, Math.floor(Number(l.progressGen) || 0)) } : {}),
                        active: Math.max(0, Number(l.active) || 0),
                        items: (Array.isArray(l.items) ? l.items : []).map(it => ({
                            id: String(it.id || it.prayerId || ''),
                            count: fullSync ? Math.max(0, Number(it.count) || 0) : 0,
                            prayerId: String(it.prayerId || it.id || ''),
                            goal: normalizeGoal(it.goal)
                        })).filter(it => it.prayerId),
                        stats: (l.stats && typeof l.stats === 'object') ? l.stats : {},
                        itemStats: (l.itemStats && typeof l.itemStats === 'object') ? l.itemStats : {}
                    })).filter(l => l.id);
                })(),
                timeStats: (state.timeStats && typeof state.timeStats === 'object') ? state.timeStats : {},
                listCompletionStats: state.listCompletionStats || {},
                listTimeStats: state.listTimeStats || {},
                // Kaza namazı takibi: yalnızca sayısal alanlar (gizlilik ilkesi)
                kazaDebt: normalizeKazaData(state.kazaDebt),
                settings: {
                    statsViewMode: state.statsViewMode || 'cards',
                    autoBackupMode: state.autoBackupMode || 'off',
                    driveBackupMode: state.driveBackupMode || 'off',
                    language: state.language || 'system',
                    reminderEnabled: !!state.reminderEnabled,
                    reminderTime: state.reminderTime || '20:00',
                    theme: state.theme,
                    accent: state.accent,
                    duaColor: state.duaColor,
                    sheetOpacity: state.sheetOpacity,
                    duaFontSize: state.duaFontSize,
                    titleFontSize: state.titleFontSize,
                    countFontSize: state.countFontSize,
                    duaFontFamily: state.duaFontFamily,
                    duaFontWeight: state.duaFontWeight,
                    duaFontStyle: state.duaFontStyle,
                    duaLineHeight: state.duaLineHeight,
                    duaTextEffect: state.duaTextEffect || 'none',
                    arabicFontSize: state.arabicFontSize,
                    arabicFontFamily: state.arabicFontFamily,
                    soundMode: state.soundMode,
                    vibrateDuration: state.vibrateDuration,
                    endDuaVibrate: state.endDuaVibrate,
                    funMode: state.funMode,
                    funEffect: state.funEffect || 'confetti',
                    autoFitEnabled: state.autoFitEnabled,
                    listViewMode: (typeof _listViewMode !== 'undefined' ? _listViewMode : (typeof localStorage !== 'undefined' && localStorage.getItem ? (localStorage.getItem('zikir_list_view_mode') || 'card') : 'card')),
                    lastCustomGoal: Number(state.lastCustomGoal || (typeof getLastCustomGoalFromStorage === 'function' ? getLastCustomGoalFromStorage() : 0)) || 0,
                    bgCounterMode: state.bgCounterMode,
                    bgCounterOpacity: normalizeBgCounterOpacity(state.bgCounterOpacity),
                    autoAdvance: state.autoAdvance,
                    keepAwake: state.keepAwake,
                    purgeStopsAudio: state.purgeStopsAudio !== false,
                    audioAutoCount: !!state.audioAutoCount,
                    audioRepeatPauseMs: [0, 500, 1000, 2000].includes(Number(state.audioRepeatPauseMs)) ? Number(state.audioRepeatPauseMs) : 500,
                    audioPlaybackRate: [0.8, 1, 1.25].includes(Number(state.audioPlaybackRate)) ? Number(state.audioPlaybackRate) : 1,
                    voiceListenMode: state.voiceListenMode === 'rhythm' ? 'rhythm' : 'word',
                    progressMode: ['manual', 'voice', 'auto'].includes(state.progressMode) ? state.progressMode : 'manual',
                    voiceSensitivity: ['high', 'medium', 'low'].includes(state.voiceSensitivity) ? state.voiceSensitivity : 'medium',
                    voiceCooldownMs: [600, 800, 1200, 1800].includes(Number(state.voiceCooldownMs)) ? Number(state.voiceCooldownMs) : 800,
                    voiceLang: ['tr-TR', 'ar-SA', 'en-US', 'auto'].includes(String(state.voiceLang)) ? String(state.voiceLang) : 'tr-TR',
                    voiceTransitionChime: state.voiceTransitionChime !== false,
                    voiceAnnounceNext: !!state.voiceAnnounceNext,
                    showStopwatch: state.showStopwatch,
                    pageTransition: state.pageTransition || 'slide',
                    bgColor: state.bgColor || '',
                    readerMode: !!state.readerMode,
                    reminderSabah: (state.reminderSabah && typeof state.reminderSabah === 'object') ? { enabled: !!state.reminderSabah.enabled, time: String(state.reminderSabah.time || '09:00'), listId: String(state.reminderSabah.listId || '') } : null,
                    reminderAksam: (state.reminderAksam && typeof state.reminderAksam === 'object') ? { enabled: !!state.reminderAksam.enabled, time: String(state.reminderAksam.time || '20:00'), listId: String(state.reminderAksam.listId || '') } : null
                }
            };
        }

        function exportListBackup() {
            closeTopMenu();
            try {
                const json = JSON.stringify(PhonePrivacy.sanitize(buildListBackup()), null, 2);
                window._lastBackupJson = json;
                const body = document.getElementById('backupModalBody');
                const title = document.getElementById('backupModalTitle');
                if (title) title.textContent = window.t('modal_backup_title');
                if (body) {
                    body.innerHTML = `
                        <section id="protectionCenter">
                            <div class="protection-head"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2 3 6v6q1 7 9 10 8-3 9-10V6Z"/><path d="m8 12 3 3 5-6"/></svg>Veri Koruma Merkezi</div>
                            <div class="protection-grid" aria-live="polite">
                                <div>Google Drive <b data-status="drive">—</b></div>
                                <div>Son eşitleme <b data-status="sync">—</b></div>
                                <div>Eşitleme durumu <b data-status="queue">—</b></div>
                                <div>Yerel kayıt filtresi <b data-status="privacy">—</b></div>
                                <div>Drive arşivi <b data-status="backup">Kontrol edilmedi</b></div>
                            </div>
                            <div class="protection-actions">
                                <button class="btn-primary" data-on-click="driveBackupNow">Şimdi yedekle</button>
                                <button id="checkArchive" class="btn-primary" data-on-click="verifyDriveArchive">Son yedeği kontrol et</button>
                            </div>
                            <button class="recovery-row" data-on-click="driveManageBackups">Bulut yedekleri</button>
                            <details><summary>Kurtarma noktaları</summary>
                                <p>Bu cihazdaki liste silme ve istatistik sıfırlama kopyaları 30 gün saklanır. Yeni sürümün ilk açılışında önceki ilerleme korunur. İstatistikler geri yüklenirken aynı günün yüksek değeri alınır. Uygulama kaldırılırsa yerel kopyalar silinir.</p>
                                <div id="recoveryPoints"></div>
                            </details>
                        </section>
                        <details class="export-details"><summary>Kimliklerle yerel yedek</summary>
                        <p>Listeler ve dualar yalnızca kimlikleriyle kaydedilir. Sayaçlar, süreler ve ayarlar korunur.</p>
                        <textarea id="backupExportText" readonly rows="7" style="width:100%; box-sizing:border-box; font-family:monospace; font-size:0.72rem; margin-bottom:10px; background:rgba(128,128,128,0.1); border:1px solid rgba(128,128,128,0.3); border-radius:10px; padding:10px; color:var(--text);"></textarea></details>
                        <div style="display:flex; gap:8px;">
                            <button class="btn-primary" style="flex:1; justify-content:center; background: rgba(255,255,255,0.1); color: var(--text);" data-on-click="importListBackup">📥 Geri Yükle</button>
                            <button class="btn-primary" style="flex:1; justify-content:center;" data-on-click="shareBackupFile">📤 Paylaş</button>
                        </div>`;
                }
                const ta = document.getElementById('backupExportText');
                renderDriveStatus();
                if (ta) ta.value = json;
                const modal = document.getElementById('backupModal');
                if (modal) modal.style.display = 'flex';
            } catch (err) {
                console.error("Yedek ekranı açma hatası:", err);
                const modal = document.getElementById('backupModal');
                if (modal) modal.style.display = 'flex';
            }
        }

        function copyBackupText() {
            const ta = document.getElementById('backupExportText');
            const text = ta ? ta.value : (window._lastBackupJson || '');
            if (!text) return showToast(window.t ? window.t('toast_no_backup') : 'Yedek bulunamadı');
            const done = () => showToast(window.t ? window.t('toast_backup_copied') : 'Yedek kopyalandı 📋');
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(done).catch(() => { if (fallbackCopyText(text)) done(); });
            } else {
                if (fallbackCopyText(text)) done();
            }
        }
        function fallbackCopyText(text) {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                const ok = document.execCommand('copy');
                ta.remove();
                return ok;
            } catch (_) { return false; }
        }

        async function downloadBackupFile() {
            const json = PhonePrivacy.cleanRaw(window._lastBackupJson || (document.getElementById('backupExportText') || {}).value || '{}');
            const filename = 'zikirmatik_yedek_' + localTodayStr(new Date(), 'calendar') + '.json';
            const isNative = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();

            if (isNative) {
                try {
                    const { Filesystem } = window.Capacitor.Plugins;
                    if (Filesystem) {
                        await Filesystem.writeFile({
                            path: filename,
                            data: json,
                            directory: 'DOCUMENTS',
                            encoding: 'utf8'
                        });
                        showToast('Yedek belgelerinize kaydedildi 📥');
                        return;
                    }
                } catch (nativeErr) {
                    console.error("Native filesystem err:", nativeErr);
                }
            }
            
            // Tarayıcı/PWA: Blob + objectURL
            try {
                const blob = new Blob([json], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
                showToast(window.t ? window.t('toast_backup_downloaded') : 'Yedek dosyası indirildi 📤');
            } catch (err) { 
                console.error("Download error:", err);
                showToast('İndirme yapılamadı, kopyalayın'); 
            }
        }

        async function shareBackupFile() {
            const json = PhonePrivacy.cleanRaw(window._lastBackupJson || (document.getElementById('backupExportText') || {}).value || '{}');
            const filename = 'zikirmatik_yedek_' + localTodayStr(new Date(), 'calendar') + '.json';
            const isNative = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();

            if (isNative) {
                try {
                    const { Filesystem, Share } = window.Capacitor.Plugins;
                    if (Filesystem && Share) {
                        const writeResult = await Filesystem.writeFile({
                            path: 'shared/' + filename,
                            data: json,
                            directory: 'CACHE',
                            encoding: 'utf8',
                            recursive: true
                        });
                        await Share.share({
                            title: 'Zikirmatik Yedek',
                            text: 'Zikirmatik listelerinizin yedeği.',
                            url: writeResult.uri,
                            dialogTitle: 'Yedeği Paylaş'
                        });
                        return;
                    }
                } catch (nativeErr) {
                    if (nativeErr.message && nativeErr.message.includes('abort')) return; 
                }
            }
            
            if (navigator.canShare) {
                try {
                    const file = new File([new Blob([json], { type: 'application/json' })], filename, { type: 'application/json' });
                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            files: [file],
                            title: 'Zikirmatik Yedek',
                            text: 'Zikirmatik listelerinizin yedeği'
                        });
                        return;
                    }
                } catch (e) {
                    window.__debugWarn && window.__debugWarn(e);
                }
                
                try {
                    await navigator.share({ title: 'Zikirmatik Yedek', text: json });
                } catch (shareErr) {
                    if (shareErr.name === 'AbortError') return;
                }
            } else {
                showToast('Tarayıcınız paylaşma özelliğini desteklemiyor. Kopyalayabilirsiniz.');
            }
        }

        function openUrlInAppOrBrowser(url) {
            const isNative = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
            if (isNative) {
                // mailto: gibi özel şemalar Browser eklentisinin Chrome Custom Tab'inde
                // açılamaz (Custom Tab yalnızca http/https çizer); denemesi beyaz ekran
                // yaratıp uygulama kilitlenmiş gibi görünür. WebView gezinmesi Capacitor
                // tarafından ACTION_VIEW intent'ine çevrilir ve e-posta uygulaması açılır.
                if (/^mailto:/i.test(url)) {
                    const temizle = () => {
                        clearTimeout(bekleme);
                        document.removeEventListener('visibilitychange', temizle);
                    };
                    const bekleme = setTimeout(() => {
                        temizle();
                        // Uygulama hâlâ görünürse e-posta uygulaması açılamamıştır
                        // (cihazda kurulu değil / engellenmiş).
                        if (document.visibilityState === 'visible') {
                            const adres = url.replace(/^mailto:/i, '').split('?')[0];
                            showToast('E-posta uygulaması açılamadı. Adres: ' + adres);
                        }
                    }, 2500);
                    document.addEventListener('visibilitychange', temizle);
                    window.location.href = url;
                    return;
                }
                try {
                    const { Browser } = (window.Capacitor && window.Capacitor.Plugins) || {};
                    if (Browser && typeof Browser.open === 'function') {
                        Browser.open({ url });
                        return;
                    }
                } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            }
            window.open(url, '_blank', 'noopener');
        }

