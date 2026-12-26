        // ─── KAZA NAMAZI BORÇ HESAPLAMA VE TAKİBİ ───
        // Borç, büluğdan bu yana kılınmayan farz (ve tercihen vitr) namazlarının
        // hesabını tutar; kılınan namazlar nesil (gen) bazlı artırmalı sayaçlarla
        // izlenir. Tüm veri sayısal olduğundan gizlilik ilkesine aykırı alan yoktur.
        const KAZA_DAYS_PER_YEAR = 365;
        const KAZA_PRAYERS = [
            { id: 'sabah', i18n: 'kaza_prayer_sabah', rekat: 2 },
            { id: 'ogle', i18n: 'kaza_prayer_ogle', rekat: 4 },
            { id: 'ikindi', i18n: 'kaza_prayer_ikindi', rekat: 4 },
            { id: 'aksam', i18n: 'kaza_prayer_aksam', rekat: 3 },
            { id: 'yatsi', i18n: 'kaza_prayer_yatsi', rekat: 4 },
            { id: 'vitr', i18n: 'kaza_prayer_vitr', rekat: 3 }
        ];
        // Büluğ yaşı cinsiyet varsayılanları (Diyanet): erkek 12, kadın 9.
        const KAZA_GENDER_DEFAULTS = { erkek: 12, kadin: 9 };

        function kazaT(key) {
            return (window.t ? window.t(key) : '') || key;
        }

        function kazaDefaultDebtMap() {
            return { sabah: 0, ogle: 0, ikindi: 0, aksam: 0, yatsi: 0, vitr: 0 };
        }

        function kazaDefaultData() {
            return { setup: null, gen: 1, debt: kazaDefaultDebtMap(), donePlus: {}, doneMinus: {} };
        }

        function kazaSafeCount(value) {
            const n = Math.floor(Number(value));
            return Number.isFinite(n) && n > 0 ? n : 0;
        }

        // Tarih string'i kaç yıl önce kaldığını verir (menopoz → yaş dönüşümü).
        function kazaYearsAgo(dateStr) {
            if (!dateStr) return null;
            const t = new Date(String(dateStr) + 'T00:00:00');
            if (isNaN(t.getTime())) return null;
            return Math.floor((Date.now() - t.getTime()) / 86400000 / 365.25);
        }

        // Gelen veriyi yalnızca sayısal/boolean alanlarla toparlar; metin içermez.
        function normalizeKazaData(raw) {
            if (!raw || typeof raw !== 'object') return null;
            const mapOf = obj => {
                const out = {};
                KAZA_PRAYERS.forEach(p => { out[p.id] = kazaSafeCount(obj && obj[p.id]); });
                return out;
            };
            const genMap = obj => {
                const out = {};
                if (obj && typeof obj === 'object') {
                    Object.keys(obj).forEach(g => {
                        const gen = Math.floor(Number(g));
                        if (!Number.isFinite(gen) || gen < 1 || !(obj[g] && typeof obj[g] === 'object')) return;
                        out[String(gen)] = mapOf(obj[g]);
                    });
                }
                return out;
            };
            const data = kazaDefaultData();
            data.gen = Math.max(1, Math.floor(Number(raw.gen) || 1));
            data.debt = mapOf(raw.debt);
            data.donePlus = genMap(raw.donePlus);
            data.doneMinus = genMap(raw.doneMinus);
            if (raw.setup && typeof raw.setup === 'object') {
                data.setup = {
                    cinsiyet: raw.setup.cinsiyet === 'kadin' ? 'kadin' : 'erkek',
                    bulukYasi: kazaSafeCount(raw.setup.bulukYasi),
                    dogumTarihi: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.setup.dogumTarihi || '')) ? String(raw.setup.dogumTarihi) : '',
                    guncelYas: kazaSafeCount(raw.setup.guncelYas),
                    kildigiYillar: kazaSafeCount(raw.setup.kildigiYillar),
                    vitrDahil: !!raw.setup.vitrDahil,
                    lohusaGun: Math.min(90, kazaSafeCount(raw.setup.lohusaGun)),
                    adetGunAy: Math.min(15, kazaSafeCount(raw.setup.adetGunAy)),
                    menopozTarihi: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.setup.menopozTarihi || '')) ? String(raw.setup.menopozTarihi) : '',
                    tarih: String(raw.setup.tarih || '')
                };
                if (!data.setup.bulukYasi) data.setup.bulukYasi = KAZA_GENDER_DEFAULTS[data.setup.cinsiyet] || 12;
                data.setup.baslangicTarihi = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.setup.baslangicTarihi || '')) ? String(raw.setup.baslangicTarihi) : '';
            }
            return data;
        }

        // Saf hesap fonksiyonu: borç yılı × 365 gün, her farz için aynı adet.
        // Kadınlarda adet (aylık gün × 12 × yıl) ve lohusalık günleri borçtan
        // düşülür; adet kesintisi yalnızca menopoz (adetten kesilme) tarihine
        // kadar olan yıllara uygulanır — sonrasında düşülmez.
        function calculateKazaDebt(params) {
            const yillar = Math.max(0,
                kazaSafeCount(params && params.guncelYas) -
                kazaSafeCount(params && params.bulukYasi) -
                kazaSafeCount(params && params.kildigiYillar));
            const per = yillar * KAZA_DAYS_PER_YEAR;
            let kesinti = 0;
            if (params && params.cinsiyet === 'kadin') {
                const adetAy = Math.min(15, kazaSafeCount(params.adetGunAy));
                const lohusa = Math.min(90, kazaSafeCount(params.lohusaGun));
                let adetYillar = yillar;
                if (params.menopozYasi) {
                    const buluk = kazaSafeCount(params.bulukYasi);
                    adetYillar = Math.min(yillar, Math.max(0, params.menopozYasi - buluk));
                }
                kesinti = adetAy * 12 * adetYillar + lohusa;
            }
            const net = Math.max(0, per - kesinti);
            const vitr = !!(params && params.vitrDahil);
            const debt = { sabah: net, ogle: net, ikindi: net, aksam: net, yatsi: net, vitr: vitr ? net : 0 };
            return { yillar, kesinti, debt, total: net * (vitr ? 6 : 5) };
        }

        function kazaCurrentGen(data) {
            return Math.max(1, Math.floor(Number(data && data.gen) || 1));
        }

        function kazaDoneOf(data, key) {
            if (!data) return 0;
            const gen = String(kazaCurrentGen(data));
            const plus = data.donePlus && data.donePlus[gen] ? data.donePlus[gen][key] : 0;
            const minus = data.doneMinus && data.doneMinus[gen] ? data.doneMinus[gen][key] : 0;
            return Math.max(0, kazaSafeCount(plus) - kazaSafeCount(minus));
        }

        // Otomatik artış (türetilmiş): hesap tarihinden bugüne (veya düzenli
        // namaza başlama tarihine) geçen gün sayısı kadar, taban borcu olan her
        // namazdan +1/gün eklenir. Depolanan borca dokunulmaz; eşitleme ve
        // sıfırlama etkilenmez. Tabanı 0 olan namaz (ör. hariç vitr) artmaz.
        function kazaGrowthDays(data) {
            if (!data || !data.setup || !data.setup.tarih) return 0;
            const hesap = new Date(data.setup.tarih);
            if (isNaN(hesap.getTime())) return 0;
            const hesapGun = new Date(hesap.getFullYear(), hesap.getMonth(), hesap.getDate()).getTime();
            const simdi = new Date();
            const bugunGun = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()).getTime();
            let bitis = bugunGun;
            if (data.setup.baslangicTarihi) {
                const baslangic = new Date(data.setup.baslangicTarihi + 'T00:00:00');
                if (!isNaN(baslangic.getTime()) && baslangic.getTime() < bitis) bitis = baslangic.getTime();
            }
            return Math.max(0, Math.floor((bitis - hesapGun) / 86400000));
        }

        function kazaDisplayedDebtOf(data, key) {
            const base = data && data.debt ? kazaSafeCount(data.debt[key]) : 0;
            if (!base) return 0;
            return base + kazaGrowthDays(data);
        }

        function kazaRemainingOf(data, key) {
            const debt = kazaDisplayedDebtOf(data, key);
            return Math.max(0, debt - kazaDoneOf(data, key));
        }

        function kazaTotals(data) {
            let debt = 0, done = 0;
            KAZA_PRAYERS.forEach(p => {
                debt += kazaDisplayedDebtOf(data, p.id);
                done += kazaDoneOf(data, p.id);
            });
            return { debt, done, remaining: Math.max(0, debt - done) };
        }

        function kazaHasActiveDebt(data) {
            return kazaTotals(data).debt > 0;
        }

        function kazaPrayerLabel(key) {
            const p = KAZA_PRAYERS.find(x => x.id === key);
            return p ? kazaT(p.i18n) : key;
        }

        function kazaFormatNumber(n) {
            const v = Number(n) || 0;
            try { return v.toLocaleString(window.I18N && window.I18N.currentLang ? window.I18N.currentLang : undefined); }
            catch (_) { return String(v); }
        }

        function openKazaModal() {
            closeAll();
            const modal = document.getElementById('kazaModal');
            if (!modal) return;
            if (!kazaHasActiveDebt(state.kazaDebt)) {
                kazaRenderCalcView();
            } else {
                kazaRenderTrackView();
            }
            modal.style.display = 'flex';
        }

        function closeKazaModal() {
            const modal = document.getElementById('kazaModal');
            if (modal) modal.style.display = 'none';
        }

        let _kazaGender = 'erkek';

        function kazaSetGender(gender) {
            _kazaGender = gender === 'kadin' ? 'kadin' : 'erkek';
            kazaSyncGenderUI();
            // Cinsiyet değişince büluğ yaşı cinsiyet varsayılanına döner.
            const buluk = document.getElementById('kazaBulukYasi');
            if (buluk) buluk.value = String(KAZA_GENDER_DEFAULTS[_kazaGender] || 12);
            kazaUpdatePreview();
        }

        function kazaSyncGenderUI() {
            const erkekBtn = document.getElementById('kazaGenderErkek');
            const kadinBtn = document.getElementById('kazaGenderKadin');
            if (erkekBtn) erkekBtn.classList.toggle('active', _kazaGender === 'erkek');
            if (kadinBtn) kadinBtn.classList.toggle('active', _kazaGender === 'kadin');
            const kadinFields = document.getElementById('kazaKadinFields');
            if (kadinFields) kadinFields.style.display = _kazaGender === 'kadin' ? '' : 'none';
        }

        function kazaRenderCalcView() {
            const calcView = document.getElementById('kazaCalcView');
            const trackView = document.getElementById('kazaTrackView');
            if (calcView) calcView.style.display = '';
            if (trackView) trackView.style.display = 'none';
            disarmKazaReset();
            const setup = state.kazaDebt && state.kazaDebt.setup ? state.kazaDebt.setup : null;
            const setVal = (id, v) => {
                const el = document.getElementById(id);
                if (el) el.value = (v === undefined || v === null) ? '' : String(v);
            };
            _kazaGender = setup && setup.cinsiyet === 'kadin' ? 'kadin' : 'erkek';
            kazaSyncGenderUI();
            setVal('kazaDogumTarihi', setup ? (setup.dogumTarihi || '') : '');
            setVal('kazaBulukYasi', setup ? (setup.bulukYasi || KAZA_GENDER_DEFAULTS[_kazaGender] || 12) : (KAZA_GENDER_DEFAULTS[_kazaGender] || 12));
            setVal('kazaKildigiYillar', setup ? (setup.kildigiYillar || 0) : 0);
            setVal('kazaBaslangicTarihi', setup ? (setup.baslangicTarihi || '') : '');
            setVal('kazaLohusaGun', setup ? (setup.lohusaGun || 0) : 0);
            setVal('kazaAdetGunAy', setup ? (setup.adetGunAy || 0) : 0);
            setVal('kazaMenopozTarihi', setup ? (setup.menopozTarihi || '') : '');
            const vitr = document.getElementById('kazaVitrDahil');
            if (vitr) vitr.checked = setup ? !!setup.vitrDahil : true;
            kazaUpdatePreview();
        }

        function kazaReadCalcInputs() {
            const num = id => {
                const el = document.getElementById(id);
                return el ? el.value : '';
            };
            const vitr = document.getElementById('kazaVitrDahil');
            const dogumTarihi = num('kazaDogumTarihi');
            // Güncel yaş doğum tarihinden türetilir; kullanıcı girmesin.
            const guncelYas = kazaSafeCount(dogumTarihi ? kazaYearsAgo(dogumTarihi) : 0);
            const menopozTarihi = num('kazaMenopozTarihi');
            // Menopoz yaşı doğum tarihine göre hesaplanır.
            let menopozYasi = 0;
            if (dogumTarihi && menopozTarihi) {
                const dogum = new Date(dogumTarihi + 'T00:00:00');
                const menopoz = new Date(menopozTarihi + 'T00:00:00');
                if (!isNaN(dogum.getTime()) && !isNaN(menopoz.getTime()) && menopoz > dogum) {
                    menopozYasi = Math.floor((menopoz.getTime() - dogum.getTime()) / 86400000 / 365.25);
                }
            }
            return {
                cinsiyet: _kazaGender,
                bulukYasi: num('kazaBulukYasi'),
                dogumTarihi,
                guncelYas: guncelYas ? String(guncelYas) : '',
                kildigiYillar: num('kazaKildigiYillar'),
                baslangicTarihi: num('kazaBaslangicTarihi'),
                vitrDahil: !!(vitr && vitr.checked),
                lohusaGun: num('kazaLohusaGun'),
                adetGunAy: num('kazaAdetGunAy'),
                menopozTarihi,
                menopozYasi
            };
        }

        // Geçerli değilse null döner; borç yılı en az 1 olmalı.
        function kazaValidateInputs(input) {
            const intOrNull = v => {
                const s = String(v == null ? '' : v).trim();
                if (!/^\d+$/.test(s)) return null;
                const n = parseInt(s, 10);
                return Number.isFinite(n) ? n : null;
            };
            const vitrDahil = !!(input && input.vitrDahil);
            const lohusaGun = Math.min(90, intOrNull((input && input.lohusaGun) || '0') || 0);
            const adetGunAy = Math.min(15, intOrNull((input && input.adetGunAy) || '0') || 0);
            const cinsiyet = input && input.cinsiyet === 'kadin' ? 'kadin' : 'erkek';
            const menopozTarihi = input && input.menopozTarihi ? String(input.menopozTarihi) : '';
            const menopozYasi = Math.max(0, Math.floor(Number(input && input.menopozYasi) || 0));
            // Menopoz tarihi geleceğe olamaz.
            if (menopozTarihi) {
                const t = new Date(menopozTarihi + 'T00:00:00');
                if (isNaN(t.getTime()) || t.getTime() > Date.now()) return null;
            }
            const buluk = intOrNull(input && input.bulukYasi);
            const guncel = intOrNull(input && input.guncelYas);
            const kildigi = intOrNull((input && input.kildigiYillar) || '0');
            // Doğum tarihi zorunlu ve geleceğe olamaz.
            const dogumTarihi = input && input.dogumTarihi ? String(input.dogumTarihi) : '';
            if (!dogumTarihi) return null;
            const dogum = new Date(dogumTarihi + 'T00:00:00');
            if (isNaN(dogum.getTime()) || dogum.getTime() > Date.now()) return null;
            // Başlama tarihi opsiyonel; gelecekte olabilir (planlanan başlangıç).
            const baslangicTarihi = input && input.baslangicTarihi ? String(input.baslangicTarihi) : '';
            if (baslangicTarihi && isNaN(new Date(baslangicTarihi + 'T00:00:00').getTime())) return null;
            if (buluk === null || buluk < 4 || buluk > 90) return null;
            if (guncel === null || guncel < 5 || guncel > 120) return null;
            if (guncel <= buluk) return null;
            if (kildigi === null || kildigi < 0 || kildigi >= guncel - buluk) return null;
            return { cinsiyet, bulukYasi: buluk, dogumTarihi, guncelYas: guncel, kildigiYillar: kildigi, baslangicTarihi, vitrDahil, lohusaGun, adetGunAy, menopozTarihi, menopozYasi };
        }

        function kazaUpdatePreview() {
            const totalEl = document.getElementById('kazaPreviewTotal');
            if (!totalEl) return;
            const input = kazaReadCalcInputs();
            const valid = kazaValidateInputs(input);
            const hintEl = document.getElementById('kazaPreviewHint');
            const rowsEl = document.getElementById('kazaPreviewRows');
            const invalidEl = document.getElementById('kazaPreviewInvalid');
            const kesintiEl = document.getElementById('kazaPreviewDeduction');
            const yasInfoEl = document.getElementById('kazaYasInfo');
            if (yasInfoEl) {
                // Doğum tarihinden türetilen güncel yaş (geçerliyse) gösterilir.
                const yasiniz = kazaSafeCount(input && input.guncelYas);
                if (yasiniz > 0) {
                    yasInfoEl.textContent = kazaT('kaza_current_age_label') + ': ' + yasiniz;
                    yasInfoEl.style.display = '';
                } else {
                    yasInfoEl.style.display = 'none';
                }
            }
            if (!valid) {
                totalEl.textContent = '—';
                if (hintEl) hintEl.textContent = '';
                if (rowsEl) rowsEl.innerHTML = '';
                if (kesintiEl) kesintiEl.style.display = 'none';
                if (invalidEl) invalidEl.style.display = '';
                return;
            }
            if (invalidEl) invalidEl.style.display = 'none';
            const result = calculateKazaDebt(valid);
            totalEl.textContent = kazaFormatNumber(result.total);
            if (hintEl) hintEl.textContent = kazaT('kaza_years_hint')
                .replace('{years}', String(result.yillar))
                .replace('{count}', String(valid.vitrDahil ? 6 : 5));
            if (kesintiEl) {
                if (result.kesinti > 0) {
                    kesintiEl.textContent = kazaT('kaza_deduction_hint').replace('{days}', kazaFormatNumber(result.kesinti));
                    kesintiEl.style.display = '';
                } else {
                    kesintiEl.style.display = 'none';
                }
            }
            if (rowsEl) {
                rowsEl.innerHTML = KAZA_PRAYERS.map(p => {
                    if (p.id === 'vitr' && !valid.vitrDahil) return '';
                    return '<div style="display:flex; justify-content:space-between; padding:2px 0;">' +
                        '<span style="opacity:0.8;">' + escapeHtml(kazaPrayerLabel(p.id)) +
                            ' <small style="opacity:0.75;">(' + p.rekat + ' ' + escapeHtml(kazaT('kaza_rakat_unit')) + ')</small></span>' +
                        '<span style="font-weight:700;">' + kazaFormatNumber(result.debt[p.id]) + '</span>' +
                        '</div>';
                }).join('');
            }
        }

        function kazaApplyCalculation() {
            const valid = kazaValidateInputs(kazaReadCalcInputs());
            if (!valid) {
                showToast(kazaT('kaza_invalid'));
                return;
            }
            const result = calculateKazaDebt(valid);
            const previous = normalizeKazaData(state.kazaDebt) || kazaDefaultData();
            const data = kazaDefaultData();
            // Kılınan sayaçlar korunur; borç ve kurulum güncellenir.
            data.gen = previous.gen;
            data.donePlus = previous.donePlus;
            data.doneMinus = previous.doneMinus;
            // menopozYasi tarih+yaştan türetilir; kaydetmeyiz, okuma anında hesaplanır.
            const setupFields = Object.assign({}, valid);
            delete setupFields.menopozYasi;
            data.setup = Object.assign(setupFields, { tarih: new Date().toISOString() });
            data.debt = result.debt;
            state.kazaDebt = data;
            kazaRenderTrackView();
            save(true);
            showToast(kazaT('kaza_saved'));
        }

        function kazaRenderTrackView() {
            const calcView = document.getElementById('kazaCalcView');
            const trackView = document.getElementById('kazaTrackView');
            if (calcView) calcView.style.display = 'none';
            if (trackView) trackView.style.display = '';
            const data = normalizeKazaData(state.kazaDebt);
            if (!data || !kazaHasActiveDebt(data)) { kazaRenderCalcView(); return; }
            const totals = kazaTotals(data);
            const pct = totals.debt > 0 ? Math.min(100, Math.max(0, Math.round(totals.done / totals.debt * 100))) : 0;
            const remEl = document.getElementById('kazaRemainingValue');
            const doneEl = document.getElementById('kazaDoneValue');
            const debtEl = document.getElementById('kazaDebtTotalValue');
            const fill = document.getElementById('kazaProgressBarFill');
            const pctText = document.getElementById('kazaProgressText');
            if (remEl) remEl.textContent = kazaFormatNumber(totals.remaining);
            if (doneEl) doneEl.textContent = kazaFormatNumber(totals.done);
            if (debtEl) debtEl.textContent = kazaFormatNumber(totals.debt);
            if (fill) fill.style.width = pct + '%';
            if (pctText) pctText.textContent = '%' + pct;
            const rowsEl = document.getElementById('kazaPrayerRows');
            if (rowsEl) {
                rowsEl.innerHTML = KAZA_PRAYERS.map(p => {
                    const debt = kazaDisplayedDebtOf(data, p.id);
                    const done = kazaDoneOf(data, p.id);
                    const remaining = Math.max(0, debt - done);
                    const rowPct = debt > 0 ? Math.min(100, Math.round(done / debt * 100)) : 0;
                    return '<div class="kaza-row">' +
                        '<div class="kaza-row-head">' +
                            '<span class="kaza-row-name">' + escapeHtml(kazaPrayerLabel(p.id)) +
                                ' <span class="kaza-row-rekat">(' + p.rekat + ' ' + escapeHtml(kazaT('kaza_rakat_unit')) + ')</span></span>' +
                            '<span class="kaza-row-count">' + kazaFormatNumber(done) + ' / ' + kazaFormatNumber(debt) + '</span>' +
                        '</div>' +
                        '<div class="kaza-row-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + rowPct + '"><div class="kaza-row-bar-fill" style="width:' + rowPct + '%"></div></div>' +
                        '<div class="kaza-row-actions">' +
                            // Etiket "−1" (borçtan düşen); içeride kılınan sayacı artırır,
                            // böylece kalan borç her dokunuşta 1 azalır.
                            '<button class="kaza-btn-sm kaza-btn-minus" data-on-click="kazaAdjust" data-arg0="' + p.id + '" data-arg1="1" aria-label="-1">−1</button>' +
                            '<span class="kaza-row-remain">' + escapeHtml(kazaT('kaza_remaining')) + ': <b>' + kazaFormatNumber(remaining) + '</b></span>' +
                            '<button class="kaza-btn-sm kaza-btn-edit" data-on-click="kazaEditDebt" data-arg0="' + p.id + '" title="' + escapeHtml(kazaT('kaza_edit_debt')) + '" aria-label="' + escapeHtml(kazaT('kaza_edit_debt')) + '">✎</button>' +
                        '</div>' +
                        '</div>';
                }).join('');
            }
            const growthEl = document.getElementById('kazaGrowthInfo');
            if (growthEl) {
                const gun = kazaGrowthDays(data);
                if (gun > 0) {
                    const per = data.setup && data.setup.vitrDahil ? 6 : 5;
                    growthEl.textContent = kazaT('kaza_growth_hint')
                        .replace('{days}', kazaFormatNumber(gun))
                        .replace('{per}', String(per));
                    growthEl.style.display = '';
                } else {
                    growthEl.style.display = 'none';
                }
            }
            disarmKazaReset();
        }

        function kazaBump(data, key, delta) {
            const gen = String(kazaCurrentGen(data));
            if (!data.donePlus[gen]) data.donePlus[gen] = kazaDefaultDebtMap();
            if (!data.doneMinus[gen]) data.doneMinus[gen] = kazaDefaultDebtMap();
            if (delta > 0) {
                data.donePlus[gen][key] = kazaSafeCount(data.donePlus[gen][key]) + delta;
                return;
            }
            // Düzeltme (eksi): toplam "kılınan" asla 0'ın altına düşmez.
            const step = Math.min(-delta, kazaDoneOf(data, key));
            if (step > 0) data.doneMinus[gen][key] = kazaSafeCount(data.doneMinus[gen][key]) + step;
        }

        function kazaAdjust(key, delta) {
            if (!state.kazaDebt) return;
            let data = normalizeKazaData(state.kazaDebt);
            if (!data) return;
            kazaBump(data, key, delta);
            state.kazaDebt = data;
            kazaRenderTrackView();
            save(true);
        }

        function kazaCompleteDay() {
            if (!state.kazaDebt) return;
            const data = normalizeKazaData(state.kazaDebt);
            if (!data) return;
            // Bir günlük kaza: borcu olan her namaz için bir adet kılınmış sayılır.
            KAZA_PRAYERS.forEach(p => {
                const debt = kazaSafeCount(data.debt[p.id]);
                if (debt > 0) kazaBump(data, p.id, 1);
            });
            state.kazaDebt = data;
            kazaRenderTrackView();
            save(true);
            showToast(kazaT('kaza_day_done'));
        }

        async function kazaEditDebt(key) {
            if (!state.kazaDebt) return;
            const label = kazaPrayerLabel(key);
            const value = await askGoalInput(kazaT('kaza_edit_debt'), label, kazaSafeCount(state.kazaDebt.debt && state.kazaDebt.debt[key]));
            if (value === null || value === undefined || !state.kazaDebt) return;
            state.kazaDebt.debt[key] = Math.max(0, Number(value) || 0);
            kazaRenderTrackView();
            save(true);
        }

        function kazaRecalculate() {
            kazaRenderCalcView();
        }

        let _kazaResetTimer = null;
        function disarmKazaReset() {
            if (_kazaResetTimer) { clearTimeout(_kazaResetTimer); _kazaResetTimer = null; }
            const btn = document.getElementById('kazaResetBtn');
            if (btn && btn.dataset.armed === '1') {
                btn.dataset.armed = '0';
                if (btn.dataset.originalText) btn.textContent = btn.dataset.originalText;
            }
        }

        function kazaResetConfirm() {
            const btn = document.getElementById('kazaResetBtn');
            if (!btn) { kazaResetAll(); return; }
            if (btn.dataset.armed === '1') {
                disarmKazaReset();
                kazaResetAll();
                return;
            }
            disarmKazaReset();
            btn.dataset.armed = '1';
            btn.dataset.originalText = btn.textContent;
            btn.textContent = kazaT('kaza_reset_confirm');
            _kazaResetTimer = setTimeout(disarmKazaReset, 4000);
        }

        function kazaResetAll() {
            // Takibi sıfırlar: nesil (gen) artırılır — eski sayaçlar geçersiz
            // kalır, borç sıfırlanır. Tüm işlemler artırmalı olduğundan cihazlar
            // arası eşitlemede de temiz yayılır.
            const previous = normalizeKazaData(state.kazaDebt) || kazaDefaultData();
            const data = kazaDefaultData();
            data.gen = previous.gen + 1;
            data.setup = previous.setup;
            state.kazaDebt = data;
            kazaRenderCalcView();
            save(true);
        }

        // ─── HATA VE SORUN BİLDİRİMİ ───
        const SUPPORT_EMAIL = 'garipzeka@gmail.com';

        function openFeedbackModal() {
            const modal = document.getElementById('feedbackModal');
            if (!modal) return;
            const desc = document.getElementById('feedbackDesc');
            if (desc) desc.value = '';
            feedbackResimKaldir();
            const pictures = document.getElementById('feedbackImageSection');
            if (pictures) pictures.hidden = !window.desktopFeedbackImages;
            modal.style.display = 'flex';
        }

        function closeFeedbackModal() {
            const modal = document.getElementById('feedbackModal');
            if (modal) modal.style.display = 'none';
            feedbackResimKaldir();
        }

        function buildFeedbackReport() {
            const categoryEl = document.getElementById('feedbackCategory');
            const descEl = document.getElementById('feedbackDesc');
            const incSysEl = document.getElementById('feedbackIncludeSysInfo');

            const category = categoryEl ? categoryEl.value : 'Genel';
            const desc = (descEl ? descEl.value : '').trim();
            const incSys = incSysEl ? incSysEl.checked : true;

            let lines = [];
            lines.push('⚠️ *Zikirmatik Hata / Sorun Bildirimi*');
            lines.push('*Kategori:* ' + category);
            lines.push('\n*Açıklama:*');
            lines.push(desc || '(Açıklama belirtilmedi)');

            if (incSys) {
                const isNative = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
                lines.push('\n────────────────');
                lines.push('*Sistem ve Cihaz Bilgisi:*');
                lines.push('• Uygulama Sürümü: ' + _mevcutSurumEtiketi());
                lines.push('• Platform: ' + (isNative ? 'Android (Capacitor)' : 'Web / Tarayıcı'));
                lines.push('• Dil: ' + (typeof getCurrentLang === 'function' ? getCurrentLang() : 'tr'));
                lines.push('• Aktif Liste ID: ' + (state.activeListId || '-'));
                if (typeof window !== 'undefined') {
                    lines.push('• Ekran: ' + window.innerWidth + 'x' + window.innerHeight);
                    if (navigator.userAgent) {
                        lines.push('• Tarayıcı/Cihaz: ' + navigator.userAgent.slice(0, 100));
                    }
                }
            }

            return lines.join('\n');
        }

        function validateFeedbackDesc() {
            const descEl = document.getElementById('feedbackDesc');
            const desc = (descEl ? descEl.value : '').trim();
            if (!desc) {
                showToast(window.t ? window.t('toast_feedback_empty') : 'Lütfen bir açıklama yazın');
                if (descEl) descEl.focus();
                return false;
            }
            return true;
        }

        function _mevcutSurumEtiketi() {
            // Sürüm etiketi (3 nokta menüsündeki appVersionDisplay) yönetici aracı ve
            // initAppVersion() tarafından otomatik güncellenir; rapor da buradan okur.
            try {
                const el = document.getElementById('appVersionDisplay');
                const eslesme = (el && el.textContent || '').match(/Sürüm\s+([^\s(]+)\s*\((\d+)\)/);
                if (eslesme) return eslesme[1] + ' (' + eslesme[2] + ')';
            } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
            return 'bilinmiyor';
        }

        async function submitFeedbackEmail() {
            if (!validateFeedbackDesc()) return;
            const categoryEl = document.getElementById('feedbackCategory');
            const category = categoryEl ? categoryEl.value : 'Hata Bildirimi';
            const report = buildFeedbackReport();
            const subject = 'Zikirmatik Hata/Sorun Bildirimi: ' + category;

            // Telefonda e-posta ekleri uygulamanın önbelleğine, panoya veya indirilenlere yazılmaz.
            if (window.desktopFeedbackImages && _feedbackImageBase64) {
                const kopyalandi = await feedbackResmiPanoyaKopyala();
                if (!kopyalandi) feedbackResmiIndir();
                showToast(kopyalandi ? 'Resim panoya kopyalandı; açılan e-postaya yapıştırın' : 'Resim indirildi; e-postaya elle ekleyin');
            }
            const mailtoUrl = 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(report);
            openUrlInAppOrBrowser(mailtoUrl);
            closeFeedbackModal();
            showToast('E-posta uygulaması açılıyor...');
        }

        // ─── GERİ BİLDİRİME RESİM EKLEME ───
        let _feedbackImageDataUrl = '';   // önizleme için tam dataURL (JPEG)
        let _feedbackImageBase64 = '';    // gönderim için başlıksız base64

        function feedbackResimSecildi(input) {
            const dosya = input && input.files && input.files[0];
            if (input) input.value = '';
            if (!window.desktopFeedbackImages || !dosya) return;
            if (!dosya.type || dosya.type.indexOf('image/') !== 0) {
                showToast('Lütfen bir resim dosyası seçin');
                return;
            }
            const okuyucu = new FileReader();
            okuyucu.onload = () => feedbackResimiKucult(String(okuyucu.result || ''));
            okuyucu.onerror = () => showToast('Resim okunamadı');
            okuyucu.readAsDataURL(dosya);
        }

        function feedbackResimiKucult(dataUrl) {
            if (!window.desktopFeedbackImages) return;
            // Resim, e-postaya uygun olsun diye en fazla 1280px'e küçültülüp JPEG'e çevrilir.
            const img = new Image();
            img.onload = () => {
                try {
                    const MAKS_KENAR = 1280;
                    let w = img.naturalWidth || img.width;
                    let h = img.naturalHeight || img.height;
                    if (w > MAKS_KENAR || h > MAKS_KENAR) {
                        const oran = MAKS_KENAR / Math.max(w, h);
                        w = Math.max(1, Math.round(w * oran));
                        h = Math.max(1, Math.round(h * oran));
                    }
                    const tuval = document.createElement('canvas');
                    tuval.width = w;
                    tuval.height = h;
                    tuval.getContext('2d').drawImage(img, 0, 0, w, h);
                    _feedbackImageDataUrl = tuval.toDataURL('image/jpeg', 0.85);
                    _feedbackImageBase64 = _feedbackImageDataUrl.split(',')[1] || '';
                    const onizleme = document.getElementById('feedbackImagePreview');
                    const thumb = document.getElementById('feedbackImageThumb');
                    const kaldirBtn = document.getElementById('feedbackImageRemoveBtn');
                    if (thumb) thumb.src = _feedbackImageDataUrl;
                    if (onizleme) onizleme.style.display = _feedbackImageBase64 ? 'block' : 'none';
                    if (kaldirBtn) kaldirBtn.style.display = _feedbackImageBase64 ? 'inline-flex' : 'none';
                } catch (e) {
                    showToast('Resim işlenemedi');
                }
            };
            img.onerror = () => showToast('Resim okunamadı');
            img.src = dataUrl;
        }

        function feedbackResimKaldir() {
            _feedbackImageDataUrl = '';
            _feedbackImageBase64 = '';
            const onizleme = document.getElementById('feedbackImagePreview');
            const thumb = document.getElementById('feedbackImageThumb');
            const kaldirBtn = document.getElementById('feedbackImageRemoveBtn');
            if (onizleme) onizleme.style.display = 'none';
            if (thumb) thumb.removeAttribute('src');
            if (kaldirBtn) kaldirBtn.style.display = 'none';
        }

        // Eski sürümlerde oluşturulmuş ekleri temizle.
        async function feedbackResimDosyalariniTemizle() {
            const Filesystem = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) || null;
            if (!Filesystem || typeof Filesystem.readdir !== 'function' || typeof Filesystem.deleteFile !== 'function') return;
            for (const dirPath of ['', 'shared']) {
                try {
                    const result = await Filesystem.readdir({ directory: 'CACHE', path: dirPath });
                    const adlar = ((result && result.files) || []).map(f => (typeof f === 'string' ? f : (f && f.name) || ''));
                    adlar.filter(ad => /^zikirmatik-hata-\d+\.jpg$/.test(ad)).forEach(ad => {
                        const fullPath = dirPath ? (dirPath + '/' + ad) : ad;
                        Filesystem.deleteFile({ path: fullPath, directory: 'CACHE' }).catch(() => {});
                    });
                } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            }
        }

        async function feedbackResmiPanoyaKopyala() {
            if (!window.desktopFeedbackImages) return false;
            // mailto eke izin vermediği için resim panoya kopyalanır; kullanıcı
            // açılan e-postaya yapıştırır. PNG zorunlu (pano JPEG kabul etmiyor).
            try {
                if (!navigator.clipboard || typeof ClipboardItem === 'undefined' || !_feedbackImageDataUrl) return false;
                const img = new Image();
                await new Promise((coz, reddet) => { img.onload = coz; img.onerror = reddet; img.src = _feedbackImageDataUrl; });
                const tuval = document.createElement('canvas');
                tuval.width = img.naturalWidth || img.width;
                tuval.height = img.naturalHeight || img.height;
                tuval.getContext('2d').drawImage(img, 0, 0);
                const pngBlob = await new Promise((c) => tuval.toBlob(c, 'image/png'));
                if (!pngBlob) return false;
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
                return true;
            } catch (e) {
                return false;
            }
        }

        function feedbackResmiIndir() {
            if (!window.desktopFeedbackImages) return;
            // Panoya kopyalama da olmadıysa son çare: resmi dosya olarak indir.
            try {
                if (!_feedbackImageDataUrl) return;
                const a = document.createElement('a');
                a.href = _feedbackImageDataUrl;
                a.download = 'zikirmatik-hata-' + Date.now() + '.jpg';
                document.body.appendChild(a);
                a.click();
                a.remove();
            } catch (e) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(e); }
        }

        function importListBackup() {
            closeTopMenu();
            const body = document.getElementById('backupModalBody');
            const title = document.getElementById('backupModalTitle');
            if (!body || !title) return showToast('Yedek penceresi bulunamadı');
            const _tBk = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            title.textContent = _tBk('modal_backup_restore_title');
            body.innerHTML = `
                <div style="font-size:0.82rem; opacity:0.8; margin-bottom:10px; line-height:1.5;">
                    ${_tBk('backup_restore_desc_html')}
                </div>
                <div style="display:flex; gap:8px; margin-bottom:10px;">
                    <button class="btn-primary" style="flex:1; justify-content:center; background: var(--card); border: 1px solid rgba(255,255,255,0.2); font-size:0.8rem; padding: 12px 5px;" data-on-click="clickById" data-arg0="backupFileInput">${_tBk('btn_choose_backup_file')}</button>
                    <button class="btn-primary" style="flex:1; justify-content:center; background: var(--accent); font-size:0.8rem; padding: 12px 5px;" data-on-click="loadAutoBackupDirectly">${_tBk('btn_quick_find_auto_backup')}</button>
                </div>
                <input type="file" id="backupFileInput" accept=".json,application/json" style="display:none;" />
                <textarea id="backupImportText" rows="6" placeholder="${_tBk('placeholder_backup_import')}" style="width:100%; box-sizing:border-box; font-family:monospace; font-size:0.72rem; margin-bottom:10px; background:rgba(128,128,128,0.1); border:1px solid rgba(128,128,128,0.3); border-radius:10px; padding:10px; color:var(--text);"></textarea>
                <button class="btn-primary" style="width:100%; justify-content:center; padding: 14px; font-size:0.9rem;" data-on-click="applyListBackup">${_tBk('btn_apply_backup_now')}</button>`;
            const modal = document.getElementById('backupModal');
            if (modal) modal.style.display = 'flex';
            const fileInput = document.getElementById('backupFileInput');
            if (fileInput) {
                fileInput.onchange = () => {
                    const f = fileInput.files && fileInput.files[0];
                    if (!f) return;
                    const generation = window._prayerMemoryGeneration;
                    fileInput.value = '';
                    const reader = new FileReader();
                    reader.onload = () => {
                        if (document.hidden || generation !== window._prayerMemoryGeneration || !fileInput.isConnected) return;
                        const t = document.getElementById('backupImportText');
                        if (t) t.value = String(reader.result || '');
                    };
                    reader.readAsText(f);
                };
            }
        }

        async function loadAutoBackupDirectly() {
            const generation = window._prayerMemoryGeneration;
            const ta = document.getElementById('backupImportText');
            if (!ta) return;
            try {
                const { Filesystem } = window.Capacitor.Plugins;
                if (!Filesystem) return showToast('Sistem desteklemiyor');
                const result = await Filesystem.readFile({
                    path: 'zikirmatik_otomatik_yedek.json',
                    directory: 'DOCUMENTS',
                    encoding: 'utf8'
                });
                if (document.hidden || generation !== window._prayerMemoryGeneration || !ta.isConnected) return;
                ta.value = result.data;
                showToast('Otomatik yedek dosyası okundu! Yükle butonuna basabilirsiniz.');
            } catch (e) {
                showToast('Henüz alınmış bir otomatik yedek bulunamadı.');
            }
        }

        function applyListBackup() {
            const ta = document.getElementById('backupImportText');
            const raw = ta ? ta.value.trim() : '';
            if (!raw) return showToast('Önce yedek metnini yapıştırın veya dosya seçin');
            applyListBackupData(raw);
        }

        // Drive'dan gelen yedek gibi ham JSON metnini doğrudan uygular (arayüz alanına bağlı değildir).
        function applyListBackupData(raw, options = {}) {
            let data = null;
            try { data = JSON.parse(raw); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            if (!data || typeof data !== 'object' || !Array.isArray(data.lists)) {
                return showToast('Geçersiz yedek dosyası');
            }
            state.deletedListIds = [...new Set([...(state.deletedListIds || []), ...(data.deletedListIds || [])])];
            state.lists = (state.lists || []).filter(l => !state.deletedListIds.includes(l.id));
            ensureStateLists();
            const serverIds = Array.isArray(window._serverSharedLists)
                ? new Set(window._serverSharedLists.map(serverListSafeId).filter(Boolean))
                : new Set();
            let added = 0, updated = 0;
            data.lists.forEach(sl => {
                const id = String(sl.id || '');
                if (!isSafeId(id)) return;
                if (!id || state.deletedListIds.includes(id) || (!data.fullSync && (id === 'list_sayac' || id === 'list_default' || serverIds.has(id)))) return;
                const seen = new Set();
                const items = (Array.isArray(sl.items) ? sl.items : []).map(it => {
                    const safeId = String(it.prayerId || it.id || '');
                    return {
                        id: String(it.id || safeId || generateId()),
                        prayerId: safeId,
                        count: data.fullSync ? Math.max(0, Number(it.count) || 0) : 0,
                        goal: normalizeGoal(it.goal)
                    };
                }).filter(it => isSafeId(it.prayerId) && isSafeId(it.id) && !seen.has(it.id) && (seen.add(it.id), true));
                const existing = state.lists.find(l => l.id === id);
                const slStats = (sl.stats && typeof sl.stats === 'object') ? sl.stats : {};
                const slItemStats = (sl.itemStats && typeof sl.itemStats === 'object') ? sl.itemStats : {};
                if (existing) {
                    if (!options.preferLocal) {
                        existing.name = String(sl.name || existing.name);
                        existing.completedSingleList = !!sl.completedSingleList;
                        const slGen = Math.max(0, Math.floor(Number(sl.progressGen) || 0));
                        existing.progressGen = options.snapshot ? slGen : Math.max(Math.max(0, Math.floor(Number(existing.progressGen) || 0)), slGen);
                    }
                    if (!options.preferLocal) {
                        if (options.snapshot) {
                            existing.items = items;
                        } else {
                            const existingItems = Array.isArray(existing.items) ? existing.items : [];
                            const byKey = new Map();
                            existingItems.forEach(cur => {
                                if (!cur || typeof cur !== 'object') return;
                                if (cur.id) byKey.set(String(cur.id), cur);
                                if (cur.prayerId) byKey.set(String(cur.prayerId), cur);
                            });
                            const mergedItems = [];
                            const usedRefs = new Set();
                            items.forEach(bkIt => {
                                const match = byKey.get(String(bkIt.id)) || byKey.get(String(bkIt.prayerId));
                                if (match) {
                                    usedRefs.add(match);
                                    mergedItems.push({
                                        ...match,
                                        id: bkIt.id,
                                        prayerId: bkIt.prayerId,
                                        count: Math.max(Number(match.count) || 0, Number(bkIt.count) || 0),
                                        goal: normalizeGoal(Number(bkIt.goal) || Number(match.goal))
                                    });
                                } else {
                                    mergedItems.push(bkIt);
                                }
                            });
                            existingItems.forEach(cur => {
                                if (cur && typeof cur === 'object' && !usedRefs.has(cur)) mergedItems.push(cur);
                            });
                            existing.items = mergedItems;
                        }
                        for (const key of ['templateSourceId', 'copiedFromSharedListId', 'autoImportedTemplate', 'userModified']) {
                            if (sl[key] !== undefined) existing[key] = sl[key];
                        }
                    }
                    if (!options.preferLocal) existing.active = Math.max(0, Math.min(Number(sl.active) || 0, Math.max(0, items.length - 1)));
                    // İstatistikleri birleştir: mevcut > yedek ise mevcut korunur (daha yüksek değer kazanır)
                    existing.stats = options.snapshot ? (options.preferLocal ? existing.stats || {} : slStats) : mergeMax(existing.stats || {}, slStats);
                    const merged = JSON.parse(JSON.stringify(existing.itemStats || {}));
                    Object.keys(slItemStats).forEach(date => {
                        merged[date] = mergeMax(merged[date] || {}, slItemStats[date]);
                    });
                    existing.itemStats = options.snapshot ? (options.preferLocal ? existing.itemStats || {} : slItemStats) : merged;
                    updated++;
                } else {
                    state.lists.push({
                        id,
                        name: String(sl.name || 'Yedek Liste'),
                        templateSourceId: sl.templateSourceId || sl.copiedFromSharedListId || '',
                        copiedFromSharedListId: sl.copiedFromSharedListId || sl.templateSourceId || '',
                        autoImportedTemplate: !!sl.autoImportedTemplate,
                        userModified: !!sl.userModified,
                        items,
                        active: Math.max(0, Math.min(Number(sl.active) || 0, Math.max(0, items.length - 1))),
                        stats: slStats,
                        itemStats: slItemStats,
                        autoSingleList: !!sl.autoSingleList,
                        completedSingleList: !!sl.completedSingleList,
                        progressGen: Math.max(0, Math.floor(Number(sl.progressGen) || 0)),
                        restoredFromPhone: true
                    });
                    added++;
                }
            });
            // Görünüm ve genel ayarları uygula (varsa)
            if (!options.preferLocal && data.settings && typeof data.settings === 'object') {
                const s = data.settings;
                if (s.statsViewMode !== undefined) state.statsViewMode = s.statsViewMode === 'table' ? 'table' : 'cards';
                if (['off', 'daily', 'weekly', 'monthly'].includes(s.autoBackupMode)) state.autoBackupMode = s.autoBackupMode;
                if (['off', 'daily', 'weekly'].includes(s.driveBackupMode)) state.driveBackupMode = s.driveBackupMode;
                if (s.language !== undefined) {
                    state.language = String(s.language);
                    if (window.I18N) window.I18N.setLanguage(state.language);
                    window.currentLang = (window.I18N && window.I18N.currentLang) || state.language;
                }
                if (s.purgeStopsAudio !== undefined) state.purgeStopsAudio = !!s.purgeStopsAudio;
                if (s.audioAutoCount !== undefined) state.audioAutoCount = !!s.audioAutoCount;
                if (s.audioRepeatPauseMs !== undefined) state.audioRepeatPauseMs = [0, 500, 1000, 2000].includes(Number(s.audioRepeatPauseMs)) ? Number(s.audioRepeatPauseMs) : 500;
                if (s.audioPlaybackRate !== undefined) state.audioPlaybackRate = [0.8, 1, 1.25].includes(Number(s.audioPlaybackRate)) ? Number(s.audioPlaybackRate) : 1;
                if (s.voiceListenMode !== undefined) state.voiceListenMode = s.voiceListenMode === 'rhythm' ? 'rhythm' : 'word';
                if (s.progressMode !== undefined) state.progressMode = ['manual', 'voice', 'auto'].includes(s.progressMode) ? s.progressMode : 'manual';
                if (s.voiceSensitivity !== undefined) state.voiceSensitivity = ['high', 'medium', 'low'].includes(s.voiceSensitivity) ? s.voiceSensitivity : 'medium';
                if (s.voiceCooldownMs !== undefined) state.voiceCooldownMs = [600, 800, 1200, 1800].includes(Number(s.voiceCooldownMs)) ? Number(s.voiceCooldownMs) : 800;
                if (s.voiceLang !== undefined) state.voiceLang = ['tr-TR', 'ar-SA', 'en-US', 'auto'].includes(String(s.voiceLang)) ? String(s.voiceLang) : 'tr-TR';
                if (s.voiceTransitionChime !== undefined) state.voiceTransitionChime = !!s.voiceTransitionChime;
                if (s.voiceAnnounceNext !== undefined) state.voiceAnnounceNext = !!s.voiceAnnounceNext;
                if (s.reminderEnabled !== undefined) state.reminderEnabled = !!s.reminderEnabled;
                if (s.reminderTime !== undefined) state.reminderTime = String(s.reminderTime);
                const str = (v, d) => (v !== undefined && v !== null) ? String(v) : d;
                const num = (v, d) => (v !== undefined && !isNaN(Number(v))) ? Number(v) : d;
                const bool = (v, d) => (v !== undefined) ? !!v : d;
                if (s.theme !== undefined) state.theme = s.theme;
                if (s.accent !== undefined) state.accent = str(s.accent, state.accent);
                if (s.duaColor !== undefined) state.duaColor = str(s.duaColor, state.duaColor);
                if (s.sheetOpacity !== undefined) state.sheetOpacity = num(s.sheetOpacity, state.sheetOpacity);
                if (s.duaFontSize !== undefined) state.duaFontSize = num(s.duaFontSize, state.duaFontSize);
                if (s.titleFontSize !== undefined) state.titleFontSize = num(s.titleFontSize, state.titleFontSize);
                if (s.countFontSize !== undefined) state.countFontSize = num(s.countFontSize, state.countFontSize);
                if (s.duaFontFamily !== undefined) state.duaFontFamily = str(s.duaFontFamily, state.duaFontFamily);
                if (s.duaFontWeight !== undefined) state.duaFontWeight = str(s.duaFontWeight, state.duaFontWeight);
                if (s.duaFontStyle !== undefined) state.duaFontStyle = str(s.duaFontStyle, state.duaFontStyle);
                if (s.duaLineHeight !== undefined) state.duaLineHeight = num(s.duaLineHeight, state.duaLineHeight);
                if (s.duaTextEffect !== undefined) state.duaTextEffect = ['none', 'emboss', 'depth', 'engraved'].includes(String(s.duaTextEffect)) ? String(s.duaTextEffect) : state.duaTextEffect;
                if (s.arabicFontSize !== undefined) state.arabicFontSize = num(s.arabicFontSize, state.arabicFontSize);
                if (s.arabicFontFamily !== undefined) state.arabicFontFamily = str(s.arabicFontFamily, state.arabicFontFamily);
                if (s.soundMode !== undefined) state.soundMode = str(s.soundMode, state.soundMode);
                if (s.vibrateDuration !== undefined) state.vibrateDuration = num(s.vibrateDuration, state.vibrateDuration);
                if (s.endDuaVibrate !== undefined) state.endDuaVibrate = num(s.endDuaVibrate, state.endDuaVibrate);
                if (s.funMode !== undefined) state.funMode = bool(s.funMode, state.funMode);
                if (s.funEffect !== undefined) state.funEffect = str(s.funEffect, state.funEffect || 'confetti');
                if (s.autoFitEnabled !== undefined) state.autoFitEnabled = bool(s.autoFitEnabled, state.autoFitEnabled);
                if (s.listViewMode === 'list' || s.listViewMode === 'card') {
                    _listViewMode = s.listViewMode;
                    window._listViewMode = s.listViewMode;
                    try { localStorage.setItem('zikir_list_view_mode', s.listViewMode); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                if (Number(s.lastCustomGoal) > 0) {
                    state.lastCustomGoal = Number(s.lastCustomGoal);
                    try { localStorage.setItem('zikir_last_custom_goal', String(state.lastCustomGoal)); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                if (s.bgCounterMode !== undefined) state.bgCounterMode = bool(s.bgCounterMode, state.bgCounterMode);
                if (s.bgCounterOpacity !== undefined) state.bgCounterOpacity = normalizeBgCounterOpacity(s.bgCounterOpacity);
                if (s.autoAdvance !== undefined) state.autoAdvance = bool(s.autoAdvance, state.autoAdvance);
                if (s.keepAwake !== undefined) state.keepAwake = bool(s.keepAwake, state.keepAwake);
                if (s.showStopwatch !== undefined) state.showStopwatch = bool(s.showStopwatch, state.showStopwatch);
                if (s.pageTransition !== undefined) state.pageTransition = str(s.pageTransition, state.pageTransition);
                if (s.bgColor !== undefined) {
                    state.bgColor = s.bgColor;
                    document.documentElement.style.setProperty('--bg-color', s.bgColor);
                    document.body.style.background = s.bgColor;
                    const mc = document.querySelector('.main-container');
                    if (mc) mc.style.background = s.bgColor;
                }
                if (s.readerMode !== undefined) {
                    state.readerMode = bool(s.readerMode, state.readerMode);
                    if (typeof applyReaderMode === 'function') { try { applyReaderMode(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }
                }
                if (s.reminderSabah && typeof s.reminderSabah === 'object') {
                    state.reminderSabah = { enabled: !!s.reminderSabah.enabled, time: String(s.reminderSabah.time || '09:00'), listId: String(s.reminderSabah.listId || '') };
                }
                if (s.reminderAksam && typeof s.reminderAksam === 'object') {
                    state.reminderAksam = { enabled: !!s.reminderAksam.enabled, time: String(s.reminderAksam.time || '20:00'), listId: String(s.reminderAksam.listId || '') };
                }
                // Hatırlatıcılar değiştiyse planları yeniden kur
                if (typeof hatirlaticilariGuncelle === 'function') {
                    setTimeout(() => { try { hatirlaticilariGuncelle(true); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } }, 800);
                }
                applyTheme();
                applyViewSettingsToCSS();
                syncInputs();
                // Yedekte "Sesle" modu kayıtlıysa mikrofon otomatik açılır.
                try { maybeAutoStartVoiceForSavedMode(0); } catch (_) {}
            }
            for (const field of ['listCompletionStats', 'listTimeStats']) {
                if (!data[field] || typeof data[field] !== 'object') continue;
                if (options.snapshot) {
                    if (!options.preferLocal) state[field] = data[field];
                    continue;
                }
                state[field] = state[field] || {};
                Object.keys(data[field]).forEach(id => {
                    state[field][id] = mergeMax(state[field][id] || {}, data[field][id]);
                });
            }
            // timeStats (kronometre) birleştir
            if (options.snapshot && !options.preferLocal && data.timeStats) state.timeStats = data.timeStats;
            if (!options.snapshot && data.timeStats && typeof data.timeStats === 'object') {
                if (!state.timeStats || typeof state.timeStats !== 'object') state.timeStats = {};
                Object.keys(data.timeStats).forEach(k => {
                    state.timeStats[k] = Math.max(Number(state.timeStats[k]) || 0, Number(data.timeStats[k]) || 0);
                });
            }
            // Kaza namazı takibini uygula (yalnızca sayısal alanlar taşınır)
            if (data.kazaDebt && !options.preferLocal) {
                const bkKaza = normalizeKazaData(data.kazaDebt);
                if (bkKaza) {
                    const curKaza = (!options.snapshot && state.kazaDebt) ? normalizeKazaData(state.kazaDebt) : null;
                    if (!curKaza) {
                        state.kazaDebt = bkKaza;
                    } else {
                        const mergedKaza = bkKaza.gen > curKaza.gen
                            ? { ...bkKaza, donePlus: { ...curKaza.donePlus }, doneMinus: { ...curKaza.doneMinus } }
                            : { ...curKaza, donePlus: { ...curKaza.donePlus }, doneMinus: { ...curKaza.doneMinus } };
                        const mergeGenCounters = (target, incoming) => {
                            Object.keys(incoming || {}).forEach(g => {
                                const tMap = (target[g] && typeof target[g] === 'object') ? { ...target[g] } : {};
                                const iMap = incoming[g] || {};
                                Object.keys(iMap).forEach(p => {
                                    tMap[p] = Math.max(Number(tMap[p]) || 0, Number(iMap[p]) || 0);
                                });
                                target[g] = tMap;
                            });
                        };
                        mergeGenCounters(mergedKaza.donePlus, bkKaza.donePlus);
                        mergeGenCounters(mergedKaza.doneMinus, bkKaza.doneMinus);
                        if (!curKaza.setup && bkKaza.setup) {
                            mergedKaza.setup = bkKaza.setup;
                            mergedKaza.debt = bkKaza.debt;
                        }
                        state.kazaDebt = mergedKaza;
                    }
                }
            }
            if (added + updated === 0 && !data.settings && !data.timeStats && !data.listCompletionStats && !data.listTimeStats && !data.kazaDebt) return showToast('Yedekte yüklenecek içerik bulunamadı');
            if (data.fullSync && !options.preferLocal && state.lists.some(l => l.id === data.activeListId)) state.activeListId = data.activeListId;
            // Geri yükleme bir TOPLAM getirir: eşitleme motoru bunu artış
            // sanıp bulutun üzerine eklemesin, en yüksek değer olarak kabul
            // etsin (aksi hâlde istatistik ya kaybolur ya iki kat sayılır).
            if (!options.snapshot) state.pendingAbsoluteImport = true;
            syncActiveListIntoState();
            save(true);
            updateUI();
            if (typeof refreshResumeModalIfOpen === 'function') refreshResumeModalIfOpen();
            if (options.silent) return true;
            closeBackupModal();
            if (typeof renderListManager === 'function') renderListManager();
            const listMsg = (added + updated) > 0 ? ` • ${added} yeni liste, ${updated} liste güncellendi` : '';
            const settMsg = data.settings ? ' • Ayarlar uygulandı' : '';
            const statMsg = data.timeStats ? ' • İstatistikler yüklendi' : '';
            showToast(`Yedek yüklendi 📥${listMsg}${settMsg}${statMsg}`);
        }

        function closeBackupModal() {
            const modal = document.getElementById('backupModal');
            if (modal) modal.style.display = 'none';
        }

        document.addEventListener('click', (event) => {
            if (!event.target.closest('.top-menu-wrap')) closeTopMenu();
        });
        function closeAll() {
            closeTopMenu();
            ['appearanceSheet', 'settingsSheet', 'statsSheet', 'qiblaSheet', 'qiblaMapSheet'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.classList.remove('open');
            });
            // Kıble pusulası açıkken pusula dinleyicilerini bırak
            if (typeof qiblaTeardown === 'function') qiblaTeardown();
            ['depotListChooser', 'listModal', 'resetConfirmModal', 'statsConfirmModal', 'editModal', 'accountDeleteModal', 'namazTertipModal'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.style.display = 'none';
            });
        }

        function openAppearance() { closeAll(); syncInputs(); renderAppearanceStyles(); document.getElementById('appearanceSheet')?.classList.add('open'); }
        function openSettings() {
            // Ayarları state'ten tazele — özellikle hatırlatıcı liste kutuları
            // (sabah/akşam) ancak burada doldurulur, yoksa boş görünür.
            syncInputs();
            closeAll();
            syncStatsDayStart();
            document.getElementById('settingsSheet')?.classList.add('open');
        }

        // ── Kıble Pusulası ─────────────────────────────────────────────
        // Kâbe (21.4225°N, 39.8262°E) ile büyük-daire açısı tamamen cihazda
        // hesaplanır; konum hiçbir yere gönderilmez, GPS konumu kaydedilmez.
        const QIBLA_KAABA = { lat: 21.4225, lon: 39.8262 };
        // 81 il merkezi (kıble hesabı için ±0.05° doğruluk yeterli)
        const QIBLA_CITIES = [
            ['Adana', 37.0000, 35.3213], ['Adıyaman', 37.7648, 38.2786], ['Afyonkarahisar', 38.7507, 30.5567],
            ['Ağrı', 39.7191, 43.0503], ['Aksaray', 38.3687, 34.0370], ['Amasya', 40.6499, 35.8354],
            ['Ankara', 39.9334, 32.8597], ['Antalya', 36.8969, 30.7133], ['Ardahan', 41.1105, 42.7022],
            ['Artvin', 41.1826, 41.8218], ['Aydın', 37.8560, 27.8416], ['Balıkesir', 39.6484, 27.8826],
            ['Bartın', 41.6344, 32.3375], ['Batman', 37.8812, 41.1351], ['Bayburt', 40.4651, 40.2675],
            ['Bilecik', 40.1426, 29.9793], ['Bingöl', 38.8854, 40.4983], ['Bitlis', 38.4004, 42.1095],
            ['Bolu', 40.7392, 31.6089], ['Burdur', 37.7203, 30.5876], ['Bursa', 40.1885, 29.0610],
            ['Çanakkale', 40.1553, 26.4142], ['Çankırı', 40.6013, 33.6134], ['Çorum', 40.5506, 34.9556],
            ['Denizli', 37.7765, 29.0864], ['Diyarbakır', 37.9144, 40.2308], ['Düzce', 40.8438, 31.1565],
            ['Edirne', 41.6818, 26.5623], ['Elazığ', 38.6810, 39.2264], ['Erzincan', 39.7467, 39.4915],
            ['Erzurum', 39.9086, 41.2769], ['Eskişehir', 39.7767, 30.5206], ['Gaziantep', 37.0662, 37.3833],
            ['Giresun', 40.9128, 38.3895], ['Gümüşhane', 40.4386, 39.5086], ['Hakkari', 37.5833, 43.7333],
            ['Hatay', 36.2025, 36.1606], ['Iğdır', 39.9208, 44.0448], ['Isparta', 37.7648, 30.5566],
            ['İstanbul', 41.0082, 28.9784], ['İzmir', 38.4237, 27.1428], ['Kahramanmaraş', 37.5858, 36.9371],
            ['Karabük', 41.2061, 32.6204], ['Karaman', 37.1810, 33.2150], ['Kars', 40.6013, 43.0975],
            ['Kastamonu', 41.3887, 33.7827], ['Kayseri', 38.7312, 35.4787], ['Kırıkkale', 39.8468, 33.5153],
            ['Kırklareli', 41.7333, 27.2167], ['Kırşehir', 39.1458, 34.1636], ['Kilis', 36.7184, 37.1212],
            ['Kocaeli', 40.8533, 29.8815], ['Konya', 37.8746, 32.4932], ['Kütahya', 39.4242, 29.9833],
            ['Malatya', 38.3552, 38.3095], ['Manisa', 38.6191, 27.4289], ['Mardin', 37.3212, 40.7245],
            ['Mersin', 36.8121, 34.6415], ['Muğla', 37.2153, 28.3636], ['Muş', 38.7432, 41.5064],
            ['Nevşehir', 38.6939, 34.6857], ['Niğde', 37.9667, 34.6833], ['Ordu', 40.9839, 37.8764],
            ['Osmaniye', 37.0742, 36.2478], ['Rize', 41.0201, 40.5234], ['Sakarya', 40.7833, 30.4033],
            ['Samsun', 41.2867, 36.3300], ['Siirt', 37.9333, 41.9500], ['Sinop', 42.0231, 35.1531],
            ['Sivas', 39.7477, 37.0179], ['Şanlıurfa', 37.1674, 38.7955], ['Şırnak', 37.5164, 42.4611],
            ['Tekirdağ', 40.9833, 27.5167], ['Tokat', 40.3167, 36.5544], ['Trabzon', 41.0015, 39.7178],
            ['Tunceli', 39.1079, 39.5401], ['Uşak', 38.6823, 29.4082], ['Van', 38.4891, 43.4089],
            ['Yalova', 40.6500, 29.2667], ['Yozgat', 39.8181, 34.8147], ['Zonguldak', 41.4564, 31.7987]
        ];
        const qiblaState = {
            lat: null, lon: null, source: null,
            heading: null, compassActive: false, wasAligned: false,
            compassEvt: null, compassHandler: null, compassTimer: null, compassTimeout: null,
            lastHeadingAt: 0, lastRaw: null, tiltBad: false
        };
        let qiblaMapState = null;
        let qiblaMapSdkPromise = null;
        let qiblaMapSdkFailed = false;
        let qiblaLeafletPromise = null;
        let qiblaMapType = 'hybrid'; // 'hybrid' (Uydu + yer adları) veya 'roadmap' (Standart Harita)

        function qiblaGetGoogleMapsKey() {
            const key = String(window.GOOGLE_MAPS_KEY || '').trim();
            if (!key || /Please apply|PLACEHOLDER|YOUR_KEY|YOUR_KEY_HERE|API_KEY/i.test(key)) return '';
            return key;
        }

        function qiblaMapLang() {
            const raw = (window.currentLang || document.documentElement.lang || 'tr');
            return String(raw).split('-')[0] || 'tr';
        }

        function qiblaSyncMapTypeBtn() {
            const btn = document.getElementById('qiblaMapTypeBtn');
            if (!btn) return;
            btn.textContent = qiblaMapType === 'hybrid'
                ? '🗺️ ' + qT('qibla_map_type_roadmap')
                : '🛰️ ' + qT('qibla_map_type_satellite');
        }

        /* Google Haritalar JS API yalnızca geçerli anahtar tanımlıysa yüklenir;
         * anahtar yoksa ücretsiz Leaflet haritası kullanılır (Haritalar'da aç penceresi çıkmaz). */
        function qiblaLoadMapSdk() {
            if (window.google && window.google.maps && window.google.maps.Map) return Promise.resolve(true);
            const key = qiblaGetGoogleMapsKey();
            if (!key || qiblaMapSdkFailed) return Promise.resolve(false);
            if (qiblaMapSdkPromise) return qiblaMapSdkPromise;
            qiblaMapSdkPromise = new Promise(resolve => {
                const cbName = '__qiblaGmapsReady';
                let settled = false, timer = null;
                const finish = (ok) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    if (!ok) qiblaMapSdkFailed = true;
                    resolve(ok);
                };
                window[cbName] = () => finish(!!(window.google && window.google.maps && window.google.maps.Map));
                const prevAuthFailure = window.gm_authFailure;
                window.gm_authFailure = () => {
                    qiblaMapSdkFailed = true;
                    if (typeof prevAuthFailure === 'function') {
                        try { prevAuthFailure(); } catch (_) {}
                    }
                    if (qiblaMapState && qiblaMapState.mode === 'jsapi') {
                        qiblaMapState = null;
                        qiblaLoadLeaflet().then(lfOk => {
                            if (lfOk && qiblaInitLeafletMap()) {
                                qiblaUpdateMap();
                                qiblaFitMap(false);
                            }
                        });
                    }
                    finish(false);
                };
                const sc = document.createElement('script');
                sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key)
                    + '&v=weekly&language=' + encodeURIComponent(qiblaMapLang())
                    + '&callback=' + cbName;
                sc.async = true;
                sc.defer = true;
                sc.onerror = () => finish(false);
                timer = setTimeout(() => {
                    if (!settled && !(window.google && window.google.maps && window.google.maps.Map)) finish(false);
                }, 12000);
                document.head.appendChild(sc);
            });
            return qiblaMapSdkPromise;
        }

        function qiblaLoadLeaflet() {
            if (window.L && typeof window.L.map === 'function') return Promise.resolve(true);
            if (qiblaLeafletPromise) return qiblaLeafletPromise;
            const cdns = [
                {
                    css: 'vendor/leaflet/leaflet.min.css',
                    js: 'vendor/leaflet/leaflet.min.js'
                }
            ];
            const tryCdn = (idx) => new Promise(resolve => {
                if (window.L && typeof window.L.map === 'function') return resolve(true);
                if (idx >= cdns.length) return resolve(false);
                const src = cdns[idx];
                if (!document.getElementById('qiblaLeafletCss-' + idx)) {
                    const lk = document.createElement('link');
                    lk.id = 'qiblaLeafletCss-' + idx;
                    lk.rel = 'stylesheet';
                    lk.href = src.css;
                    document.head.appendChild(lk);
                }
                const sc = document.createElement('script');
                sc.src = src.js;
                sc.async = true;
                let done = false;
                const finish = (ok) => {
                    if (done) return;
                    done = true;
                    clearTimeout(tm);
                    if (ok) resolve(true);
                    else tryCdn(idx + 1).then(resolve);
                };
                sc.onload = () => finish(!!(window.L && typeof window.L.map === 'function'));
                sc.onerror = () => finish(false);
                const tm = setTimeout(() => finish(!!(window.L && typeof window.L.map === 'function')), 10000);
                document.head.appendChild(sc);
            });
            qiblaLeafletPromise = tryCdn(0).then(ok => {
                if (!ok) qiblaLeafletPromise = null;
                return ok;
            });
            return qiblaLeafletPromise;
        }

        function qiblaMapHintText(msgKey) {
            const hint = document.getElementById('qiblaMapHint');
            if (!hint) return;
            hint.textContent = msgKey ? qT(msgKey) : '';
            hint.style.display = msgKey ? '' : 'none';
        }

        /* İki koordinat arasında küresel büyük-daire (jeodezik) noktaları üretir;
         * haritada konumunuzdan Kâbe'ye kadar gerçek kıble hattı çizilir. */
        function qiblaGeodesicPoints(lat1, lon1, lat2, lon2, steps) {
            const n = Math.max(8, steps || 64);
            const rad = d => d * Math.PI / 180;
            const deg = r => r * 180 / Math.PI;
            const p1 = rad(lat1), l1 = rad(lon1);
            const p2 = rad(lat2), l2 = rad(lon2);
            const x1 = Math.cos(p1) * Math.cos(l1), y1 = Math.cos(p1) * Math.sin(l1), z1 = Math.sin(p1);
            const x2 = Math.cos(p2) * Math.cos(l2), y2 = Math.cos(p2) * Math.sin(l2), z2 = Math.sin(p2);
            const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
            const omega = Math.acos(dot);
            if (!isFinite(omega) || omega < 1e-6) return [[lat1, lon1], [lat2, lon2]];
            const sinO = Math.sin(omega);
            const pts = [];
            let prevLon = null;
            for (let i = 0; i <= n; i++) {
                const f = i / n;
                const A = Math.sin((1 - f) * omega) / sinO;
                const B = Math.sin(f * omega) / sinO;
                const x = A * x1 + B * x2;
                const y = A * y1 + B * y2;
                const z = A * z1 + B * z2;
                const lat = deg(Math.atan2(z, Math.sqrt(x * x + y * y)));
                let lon = deg(Math.atan2(y, x));
                if (prevLon != null) {
                    while (lon - prevLon > 180) lon -= 360;
                    while (lon - prevLon < -180) lon += 360;
                }
                prevLon = lon;
                pts.push([lat, lon]);
            }
            return pts;
        }

        function qiblaSegmentBearing(a, b) {
            const rad = d => d * Math.PI / 180;
            const p1 = rad(a[0]), p2 = rad(b[0]), dl = rad(b[1] - a[1]);
            const y = Math.sin(dl) * Math.cos(p2);
            const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
            return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
        }

        function qiblaUpdateMapBadge() {
            const badge = document.getElementById('qiblaMapBadge');
            if (!badge) return;
            const hasLoc = qiblaState.lat != null && qiblaState.lon != null;
            if (!hasLoc) {
                badge.textContent = '';
                badge.style.display = 'none';
                return;
            }
            const b = qiblaBearing(qiblaState.lat, qiblaState.lon);
            const d = qiblaDistanceKm(qiblaState.lat, qiblaState.lon);
            const distTxt = (d < 100 ? d.toFixed(1) : Math.round(d).toLocaleString()) + ' km';
            const qt = qiblaCalculateTime(qiblaState.lat, qiblaState.lon, new Date());
            badge.textContent = Math.round(b) + '° • ' + distTxt + (qt ? ' • ☀ ' + qt.time : '');
            badge.style.display = '';
        }

        function qiblaMakeKaabaLeafletIcon() {
            return L.divIcon({
                className: 'qibla-lf-icon',
                iconSize: [26, 26],
                iconAnchor: [13, 13],
                html: '<div class="qibla-lf-kaaba"><svg viewBox="-12 -12 24 24" width="24" height="24"><rect x="-9" y="-9" width="18" height="18" rx="3" fill="#171717" stroke="#d4af37" stroke-width="2"/><rect x="-9" y="-2" width="18" height="3.6" fill="#d4af37"/></svg></div>'
            });
        }

        function qiblaMakeUserLeafletIcon(bearingDeg) {
            const rot = isFinite(bearingDeg) ? bearingDeg.toFixed(1) : '0';
            return L.divIcon({
                className: 'qibla-lf-icon',
                iconSize: [28, 28],
                iconAnchor: [14, 14],
                html: '<div class="qibla-lf-user"><svg viewBox="-14 -14 28 28" width="28" height="28"><g transform="rotate(' + rot + ')"><path d="M0 -13.5 L-4.2 -7.2 L4.2 -7.2 Z" fill="#10b981" stroke="#052e16" stroke-width="1"/></g><circle cx="0" cy="0" r="6.2" fill="#2563eb" stroke="#ffffff" stroke-width="2.4"/></svg></div>'
            });
        }

        function qiblaMakeArrowLeafletIcon(bearingDeg) {
            const rot = isFinite(bearingDeg) ? bearingDeg.toFixed(1) : '0';
            return L.divIcon({
                className: 'qibla-lf-icon',
                iconSize: [20, 20],
                iconAnchor: [10, 10],
                html: '<div class="qibla-lf-arrow"><svg viewBox="-10 -10 20 20" width="20" height="20"><g transform="rotate(' + rot + ')"><path d="M0 -8.5 L6.8 6.5 L0 2.8 L-6.8 6.5 Z" fill="#10b981" stroke="#052e16" stroke-width="1.3" stroke-linejoin="round"/></g></svg></div>'
            });
        }

        function qiblaApplyLeafletLayer() {
            if (!qiblaMapState || qiblaMapState.mode !== 'leaflet') return;
            const { map, layers } = qiblaMapState;
            if (qiblaMapType === 'hybrid') {
                if (map.hasLayer(layers.roadmap)) map.removeLayer(layers.roadmap);
                if (!map.hasLayer(layers.hybrid)) layers.hybrid.addTo(map);
            } else {
                if (map.hasLayer(layers.hybrid)) map.removeLayer(layers.hybrid);
                if (!map.hasLayer(layers.roadmap)) layers.roadmap.addTo(map);
            }
        }

        function qiblaInitLeafletMap() {
            const container = document.getElementById('qiblaMap');
            if (!container || !(window.L && typeof window.L.map === 'function')) return false;
            if (qiblaMapState && qiblaMapState.mode === 'leaflet') return true;
            try {
                container.textContent = '';
                const map = L.map(container, {
                    center: [QIBLA_KAABA.lat, QIBLA_KAABA.lon],
                    zoom: 4,
                    zoomControl: true,
                    attributionControl: false
                });
                const satBase = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
                    maxZoom: 19,
                    maxNativeZoom: 18
                });
                const satLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
                    maxZoom: 19,
                    maxNativeZoom: 18,
                    opacity: 0.9
                });
                const satRoads = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', {
                    maxZoom: 19,
                    maxNativeZoom: 18,
                    opacity: 0.6
                });
                const hybrid = L.layerGroup([satBase, satRoads, satLabels]);
                const roadmap = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    maxZoom: 19
                });
                const kaabaMarker = L.marker([QIBLA_KAABA.lat, QIBLA_KAABA.lon], {
                    icon: qiblaMakeKaabaLeafletIcon(),
                    title: qT('qibla_map_kaaba'),
                    zIndexOffset: 500
                }).addTo(map);
                const lineOutline = L.polyline([], {
                    color: '#052e16',
                    weight: 6.5,
                    opacity: 0.58,
                    lineCap: 'round',
                    interactive: false
                }).addTo(map);
                const line = L.polyline([], {
                    color: '#10b981',
                    weight: 3.6,
                    opacity: 0.96,
                    lineCap: 'round',
                    interactive: false
                }).addTo(map);
                const arrowLayer = L.layerGroup().addTo(map);
                qiblaMapState = {
                    mode: 'leaflet',
                    map,
                    layers: { hybrid, roadmap },
                    kaabaMarker,
                    userMarker: null,
                    lineOutline,
                    line,
                    arrowLayer,
                    routePts: []
                };
                qiblaApplyLeafletLayer();
                qiblaSyncMapTypeBtn();
                qiblaMapHintText('qibla_map_hint');
                return true;
            } catch (e) {
                qiblaMapState = null;
                return false;
            }
        }

        function qiblaInitJsMap() {
            const container = document.getElementById('qiblaMap');
            if (!container || !(window.google && window.google.maps && window.google.maps.Map)) return false;
            if (qiblaMapState && qiblaMapState.mode === 'jsapi') return true;
            try {
                container.textContent = '';
                const kaabaPos = { lat: QIBLA_KAABA.lat, lng: QIBLA_KAABA.lon };
                const map = new google.maps.Map(container, {
                    zoom: 4,
                    center: kaabaPos,
                    mapTypeId: qiblaMapType,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false,
                    clickableIcons: false,
                    gestureHandling: 'greedy'
                });
                const kaabaMarker = new google.maps.Marker({
                    map,
                    position: kaabaPos,
                    title: qT('qibla_map_kaaba'),
                    icon: {
                        path: google.maps.SymbolPath.CIRCLE,
                        scale: 9,
                        fillColor: '#d4af37',
                        fillOpacity: 1,
                        strokeColor: '#191919',
                        strokeWeight: 2.5
                    }
                });
                const userMarker = new google.maps.Marker({
                    map: null,
                    title: qT('qibla_map_you'),
                    icon: {
                        path: google.maps.SymbolPath.CIRCLE,
                        scale: 7,
                        fillColor: '#2563eb',
                        fillOpacity: 1,
                        strokeColor: '#ffffff',
                        strokeWeight: 2
                    }
                });
                const arrowSym = {
                    path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                    scale: 3.5,
                    strokeColor: '#052e16',
                    strokeWeight: 1,
                    fillColor: '#10b981',
                    fillOpacity: 1
                };
                const line = new google.maps.Polyline({
                    map,
                    path: [],
                    geodesic: true,
                    strokeColor: '#10b981',
                    strokeOpacity: 0.95,
                    strokeWeight: 3.6,
                    icons: [
                        { icon: arrowSym, offset: '25%' },
                        { icon: arrowSym, offset: '55%' },
                        { icon: arrowSym, offset: '85%' }
                    ]
                });
                qiblaMapState = { mode: 'jsapi', map, kaabaMarker, userMarker, line };
                qiblaSyncMapTypeBtn();
                qiblaMapHintText('qibla_map_hint');
                return true;
            } catch (e) {
                qiblaMapState = null;
                return false;
            }
        }

        function qiblaInitMap() {
            if (qiblaMapState) return true;
            if (window.google && window.google.maps && window.google.maps.Map && !qiblaMapSdkFailed) {
                if (qiblaInitJsMap()) return true;
            }
            if (window.L && typeof window.L.map === 'function') {
                return qiblaInitLeafletMap();
            }
            return false;
        }

        function qiblaFitMap(animate) {
            if (!qiblaMapState) return;
            const kaabaPos = { lat: QIBLA_KAABA.lat, lng: QIBLA_KAABA.lon };
            if (qiblaMapState.mode === 'leaflet') {
                const { map, routePts } = qiblaMapState;
                if (qiblaState.lat == null) {
                    map.setView([QIBLA_KAABA.lat, QIBLA_KAABA.lon], 4, { animate: !!animate });
                    return;
                }
                const pts = (routePts && routePts.length >= 2)
                    ? routePts
                    : [[qiblaState.lat, qiblaState.lon], [QIBLA_KAABA.lat, QIBLA_KAABA.lon]];
                map.fitBounds(L.latLngBounds(pts), {
                    padding: [36, 36],
                    maxZoom: 16,
                    animate: !!animate
                });
                return;
            }
            if (qiblaMapState.mode === 'jsapi') {
                const { map } = qiblaMapState;
                if (qiblaState.lat == null) {
                    if (animate && typeof map.panTo === 'function') map.panTo(kaabaPos);
                    else map.setCenter(kaabaPos);
                    map.setZoom(4);
                    return;
                }
                const userPos = { lat: qiblaState.lat, lng: qiblaState.lon };
                const bounds = new google.maps.LatLngBounds();
                bounds.extend(kaabaPos);
                bounds.extend(userPos);
                map.fitBounds(bounds, 48);
            }
        }

        function qiblaUpdateMap() {
            qiblaUpdateMapBadge();
            if (!qiblaMapState) return;
            const kaabaPos = { lat: QIBLA_KAABA.lat, lng: QIBLA_KAABA.lon };
            if (qiblaMapState.mode === 'leaflet') {
                const { map, lineOutline, line, arrowLayer } = qiblaMapState;
                arrowLayer.clearLayers();
                if (qiblaState.lat != null) {
                    const b = qiblaBearing(qiblaState.lat, qiblaState.lon);
                    const pts = qiblaGeodesicPoints(qiblaState.lat, qiblaState.lon, QIBLA_KAABA.lat, QIBLA_KAABA.lon, 64);
                    qiblaMapState.routePts = pts;
                    lineOutline.setLatLngs(pts);
                    line.setLatLngs(pts);
                    const kaabaEnd = pts[pts.length - 1];
                    qiblaMapState.kaabaMarker.setLatLng(kaabaEnd);
                    const userIcon = qiblaMakeUserLeafletIcon(b);
                    if (!qiblaMapState.userMarker) {
                        qiblaMapState.userMarker = L.marker([qiblaState.lat, qiblaState.lon], {
                            icon: userIcon,
                            title: qT('qibla_map_you'),
                            zIndexOffset: 600
                        }).addTo(map);
                    } else {
                        qiblaMapState.userMarker.setLatLng([qiblaState.lat, qiblaState.lon]);
                        qiblaMapState.userMarker.setIcon(userIcon);
                    }
                    // Hat boyunca Kâbe yönünü gösteren ok işaretçileri
                    const distKm = qiblaDistanceKm(qiblaState.lat, qiblaState.lon);
                    if (distKm >= 1) {
                        [0.25, 0.5, 0.75].forEach(frac => {
                            const idx = Math.min(pts.length - 2, Math.max(1, Math.round(frac * (pts.length - 1))));
                            const segB = qiblaSegmentBearing(pts[idx], pts[idx + 1]);
                            L.marker(pts[idx], {
                                icon: qiblaMakeArrowLeafletIcon(segB),
                                interactive: false,
                                zIndexOffset: 400
                            }).addTo(arrowLayer);
                        });
                    }
                } else {
                    qiblaMapState.routePts = [];
                    lineOutline.setLatLngs([]);
                    line.setLatLngs([]);
                    qiblaMapState.kaabaMarker.setLatLng([QIBLA_KAABA.lat, QIBLA_KAABA.lon]);
                    if (qiblaMapState.userMarker) {
                        map.removeLayer(qiblaMapState.userMarker);
                        qiblaMapState.userMarker = null;
                    }
                }
                return;
            }
            if (qiblaMapState.mode === 'jsapi') {
                const { map, userMarker, line } = qiblaMapState;
                if (qiblaState.lat != null) {
                    const userPos = { lat: qiblaState.lat, lng: qiblaState.lon };
                    userMarker.setPosition(userPos);
                    userMarker.setMap(map);
                    line.setPath([userPos, kaabaPos]);
                } else {
                    userMarker.setMap(null);
                    line.setPath([]);
                }
            }
        }

        function qiblaToggleMapType() {
            qiblaMapType = qiblaMapType === 'hybrid' ? 'roadmap' : 'hybrid';
            qiblaSyncMapTypeBtn();
            if (!qiblaMapState) return;
            if (qiblaMapState.mode === 'leaflet') {
                qiblaApplyLeafletLayer();
            } else if (qiblaMapState.mode === 'jsapi' && typeof qiblaMapState.map.setMapTypeId === 'function') {
                qiblaMapState.map.setMapTypeId(qiblaMapType);
            }
        }

        function qiblaFocusMapPoint(which) {
            if (!qiblaMapState) qiblaInitMap();
            if (!qiblaMapState) return;
            if (which === 'route') {
                qiblaFitMap(true);
                return;
            }
            if (which === 'kaaba') {
                if (qiblaMapState.mode === 'leaflet') {
                    const endPt = (qiblaMapState.routePts && qiblaMapState.routePts.length)
                        ? qiblaMapState.routePts[qiblaMapState.routePts.length - 1]
                        : [QIBLA_KAABA.lat, QIBLA_KAABA.lon];
                    qiblaMapState.map.setView(endPt, 17, { animate: true });
                } else if (qiblaMapState.mode === 'jsapi') {
                    qiblaMapState.map.panTo({ lat: QIBLA_KAABA.lat, lng: QIBLA_KAABA.lon });
                    qiblaMapState.map.setZoom(17);
                }
                return;
            }
            if (which === 'user') {
                if (qiblaState.lat == null) {
                    qiblaLocateMapButton(false);
                    return;
                }
                if (qiblaMapState.mode === 'leaflet') {
                    qiblaMapState.map.setView([qiblaState.lat, qiblaState.lon], 17, { animate: true });
                } else if (qiblaMapState.mode === 'jsapi') {
                    qiblaMapState.map.panTo({ lat: qiblaState.lat, lng: qiblaState.lon });
                    qiblaMapState.map.setZoom(17);
                }
            }
        }

        /* ---- Harita ekranı (başlıktaki harita düğmesi) ---- */
        function qiblaOpenMap() {
            closeAll();
            document.getElementById('qiblaMapSheet')?.classList.add('open');
            qiblaSyncMapTypeBtn();
            qiblaUpdateMapBadge();
            qiblaMapHintText('qibla_map_hint');
            qiblaShowMapStatus(qiblaState.lat != null ? '' : 'qibla_map_no_location');
            if (qiblaState.lat != null) qiblaLocateMapButton(true);
            const finishLeaflet = () => {
                const sheet = document.getElementById('qiblaMapSheet');
                if (!sheet || !sheet.classList.contains('open')) return;
                if (qiblaInitLeafletMap()) {
                    qiblaUpdateMap();
                    qiblaFitMap(false);
                    [120, 340].forEach(ms => setTimeout(() => {
                        try {
                            if (qiblaMapState && qiblaMapState.mode === 'leaflet' && sheet.classList.contains('open')) {
                                qiblaMapState.map.invalidateSize(false);
                                qiblaFitMap(false);
                            }
                        } catch (_) {}
                    }, ms));
                } else {
                    qiblaMapHintText('qibla_map_unavailable');
                }
            };
            qiblaLoadMapSdk().then(ok => {
                const sheet = document.getElementById('qiblaMapSheet');
                if (!sheet || !sheet.classList.contains('open')) return;
                if (ok && qiblaInitJsMap()) {
                    qiblaUpdateMap();
                    qiblaFitMap(false);
                    setTimeout(() => {
                        try {
                            if (qiblaMapState && qiblaMapState.mode === 'jsapi' && window.google && window.google.maps) {
                                google.maps.event.trigger(qiblaMapState.map, 'resize');
                                qiblaFitMap(false);
                            }
                        } catch (_) {}
                    }, 120);
                } else {
                    qiblaLoadLeaflet().then(lfOk => {
                        if (lfOk) finishLeaflet();
                        else qiblaMapHintText('qibla_map_unavailable');
                    });
                }
            });
        }
        function closeQiblaMap() {
            document.getElementById('qiblaMapSheet')?.classList.remove('open');
        }
        function qiblaBackToCompass() {
            closeQiblaMap();
            openQibla();
        }
        function qiblaShowMapStatus(key) {
            const el = document.getElementById('qiblaMapStatus');
            if (!el) return;
            if (!key) { el.textContent = ''; el.style.display = 'none'; return; }
            el.textContent = qT(key);
            el.style.display = '';
        }
        function qiblaLocateMapButton(quiet) {
            if (!quiet) qiblaShowMapStatus('qibla_locating');
            return qiblaRequestLocation({ quiet: !!quiet }).then(ok => {
                qiblaShowMapStatus(ok ? '' : 'qibla_map_no_location');
                if (ok) {
                    qiblaUpdateMap();
                    if (!quiet) qiblaFitMap(true);
                }
                return ok;
            });
        }
        function qT(key) { return typeof window.t === 'function' ? window.t(key) : key; }

        function qiblaBearing(lat, lon) {
            const rad = d => d * Math.PI / 180;
            const p1 = rad(lat), p2 = rad(QIBLA_KAABA.lat), dl = rad(QIBLA_KAABA.lon - lon);
            const y = Math.sin(dl), x = Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl);
            return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
        }
        function qiblaDistanceKm(lat, lon) {
            const rad = d => d * Math.PI / 180;
            const dp = rad(QIBLA_KAABA.lat - lat), dl = rad(QIBLA_KAABA.lon - lon);
            const a = Math.sin(dp / 2) * Math.sin(dp / 2) +
                Math.cos(rad(lat)) * Math.cos(rad(QIBLA_KAABA.lat)) * Math.sin(dl / 2) * Math.sin(dl / 2);
            return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        }

        /* Astronomik Güneş Konumu (NOAA / Jean Meeus):
         * Kıble Saati (Güneş'in kıble azimutundan geçtiği yerel saat) cihazda çevrimdışı hesaplanır;
         * konum hiçbir sunucuya gönderilmez ve Diyanet takvimleriyle dakikalık uyum sağlar. */
        function qiblaSolarPosition(utcMs, lat, lon) {
            const rad = d => d * Math.PI / 180;
            const deg = r => r * 180 / Math.PI;
            const jd = utcMs / 86400000 + 2440587.5;
            const T = (jd - 2451545.0) / 36525.0;
            const L0 = ((280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360 + 360) % 360;
            const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
            const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
            const Mr = rad(M);
            const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T))
                + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T)
                + Math.sin(3 * Mr) * 0.000289;
            const omega = 125.04 - 1934.136 * T;
            const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(rad(omega));
            const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
            const eps = eps0 + 0.00256 * Math.cos(rad(omega));
            const decl = Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda)));
            const y = Math.pow(Math.tan(rad(eps) / 2), 2);
            const L0r = rad(L0);
            const eot = 4 * deg(
                y * Math.sin(2 * L0r)
                - 2 * e * Math.sin(Mr)
                + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r)
                - 0.5 * y * y * Math.sin(4 * L0r)
                - 1.25 * e * e * Math.sin(2 * Mr)
            );
            const utcMin = ((utcMs / 60000) % 1440 + 1440) % 1440;
            const tst = ((utcMin + eot + 4 * lon) % 1440 + 1440) % 1440;
            const H = rad(tst / 4 - 180);
            const phi = rad(lat);
            const sinAlt = Math.max(-1, Math.min(1, Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(H)));
            const alt = deg(Math.asin(sinAlt));
            const az = (deg(Math.atan2(
                -Math.sin(H) * Math.cos(decl),
                Math.cos(phi) * Math.sin(decl) - Math.sin(phi) * Math.cos(decl) * Math.cos(H)
            )) + 360) % 360;
            return { az, alt };
        }

        function qiblaCalculateTime(lat, lon, dateObj) {
            if (lat == null || lon == null || !isFinite(lat) || !isFinite(lon)) return null;
            if (qiblaDistanceKm(lat, lon) < 0.5) return null;
            const now = dateObj instanceof Date ? dateObj : new Date();
            const startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
            const endMs = startMs + 86400000;
            const target = qiblaBearing(lat, lon);
            const angDiff = (az, tgt) => (((az - tgt + 540) % 360) + 360) % 360 - 180;
            const solveTarget = (tgt) => {
                const step = 3 * 60000;
                let prev = qiblaSolarPosition(startMs, lat, lon);
                let prevD = angDiff(prev.az, tgt);
                for (let t = startMs + step; t <= endMs; t += step) {
                    const cur = qiblaSolarPosition(t, lat, lon);
                    const curD = angDiff(cur.az, tgt);
                    if (Math.abs(curD - prevD) < 90 && ((prevD <= 0 && curD >= 0) || (prevD >= 0 && curD <= 0))) {
                        let lo = t - step, hi = t, loD = prevD;
                        for (let i = 0; i < 16; i++) {
                            const mid = (lo + hi) / 2;
                            const mp = qiblaSolarPosition(mid, lat, lon);
                            const mD = angDiff(mp.az, tgt);
                            if ((loD <= 0 && mD <= 0) || (loD >= 0 && mD >= 0)) { lo = mid; loD = mD; }
                            else { hi = mid; }
                        }
                        const best = (lo + hi) / 2;
                        const bp = qiblaSolarPosition(best, lat, lon);
                        if (bp.alt > -0.833) {
                            // En yakın dakikaya yuvarla
                            const dt = new Date(Math.round(best / 60000) * 60000);
                            const hh = String(dt.getHours()).padStart(2, '0');
                            const mm = String(dt.getMinutes()).padStart(2, '0');
                            return { time: hh + ':' + mm, altitude: bp.alt, dateMs: best };
                        }
                    }
                    prev = cur;
                    prevD = curD;
                }
                return null;
            };
            const direct = solveTarget(target);
            if (direct) return Object.assign(direct, { mode: 'direct' });
            const opp = solveTarget((target + 180) % 360);
            if (opp) return Object.assign(opp, { mode: 'opposite' });
            return null;
        }

        function qiblaRenderTimeInfo(lat, lon) {
            const tv = document.getElementById('qiblaTimeVal');
            const note = document.getElementById('qiblaTimeNote');
            if (!tv) return;
            const res = qiblaCalculateTime(lat, lon, new Date());
            if (!res) {
                tv.textContent = '–';
                if (note) { note.textContent = ''; note.style.display = 'none'; }
                return;
            }
            tv.textContent = res.mode === 'opposite'
                ? res.time + ' (' + qT('qibla_time_opp_tag') + ')'
                : res.time;
            if (note) {
                note.textContent = qT(res.mode === 'opposite' ? 'qibla_time_hint_opp' : 'qibla_time_hint');
                note.style.display = '';
            }
        }

        function qiblaSetStatus(msg, kind) {
            const el = document.getElementById('qiblaStatus');
            if (!el) return;
            el.textContent = msg;
            el.classList.remove('qibla-error', 'qibla-ok');
            if (kind) el.classList.add(kind);
        }
        function qiblaSaveManual(lat, lon) {
            try { localStorage.setItem('zikir_kible_konum', JSON.stringify({ lat, lon })); } catch (_) { /* saklama kapalı */ }
        }
        function qiblaLoadManual() {
            try {
                const raw = localStorage.getItem('zikir_kible_konum');
                if (!raw) return null;
                const v = JSON.parse(raw);
                if (v && typeof v.lat === 'number' && typeof v.lon === 'number') return v;
            } catch (_) { /* bozuk kayıt */ }
            return null;
        }

        function qiblaApplyLocation(lat, lon, source) {
            const hadLoc = qiblaState.lat != null && qiblaState.lon != null;
            qiblaState.lat = lat;
            qiblaState.lon = lon;
            qiblaState.source = source;
            const b = qiblaBearing(lat, lon), d = qiblaDistanceKm(lat, lon);
            const needle = document.getElementById('qiblaNeedleG');
            if (needle) {
                needle.style.display = '';
                needle.setAttribute('transform', 'rotate(' + b.toFixed(2) + ' 120 120)');
            }
            const bv = document.getElementById('qiblaBearingVal');
            const dv = document.getElementById('qiblaDistanceVal');
            if (bv) bv.textContent = Math.round(b) + '°';
            if (dv) dv.textContent = (d < 100 ? d.toFixed(1) : Math.round(d).toLocaleString()) + ' km';
            qiblaRenderTimeInfo(lat, lon);
            qiblaSetStatus('');
            qiblaShowMapStatus('');
            qiblaUpdateMap();
            if (!hadLoc && document.getElementById('qiblaMapSheet')?.classList.contains('open')) {
                qiblaFitMap(true);
            }
            if (source === 'manual') qiblaSaveManual(lat, lon);
        }

        function qiblaBuildCitySelect() {
            const sel = document.getElementById('qiblaCitySelect');
            if (!sel || sel.options.length) return;
            const ph = document.createElement('option');
            ph.value = '';
            ph.textContent = '— ' + qT('qibla_city') + ' —';
            sel.appendChild(ph);
            QIBLA_CITIES.forEach((c, i) => {
                const o = document.createElement('option');
                o.value = String(i);
                o.textContent = c[0];
                sel.appendChild(o);
            });
        }
        function qiblaShowManual(msg) {
            qiblaSetStatus(msg, 'qibla-error');
            const m = document.getElementById('qiblaManual');
            if (m) m.style.display = '';
            qiblaBuildCitySelect();
        }
        function qiblaCityChanged(v) {
            const i = parseInt(v, 10);
            if (isNaN(i) || !QIBLA_CITIES[i]) return;
            const c = QIBLA_CITIES[i];
            const latIn = document.getElementById('qiblaLatInput');
            const lonIn = document.getElementById('qiblaLonInput');
            if (latIn) latIn.value = c[1];
            if (lonIn) lonIn.value = c[2];
            qiblaApplyLocation(c[1], c[2], 'manual');
        }
        function qiblaApplyManual() {
            const lat = parseFloat(document.getElementById('qiblaLatInput')?.value);
            const lon = parseFloat(document.getElementById('qiblaLonInput')?.value);
            if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return;
            qiblaApplyLocation(lat, lon, 'manual');
        }
        function qiblaRetry() {
            const m = document.getElementById('qiblaManual');
            if (m) m.style.display = 'none';
            qiblaRequestLocation();
        }
        async function qiblaRequestLocation(opts) {
            const quiet = !!(opts && opts.quiet);
            if (!quiet) qiblaSetStatus(qT('qibla_locating'));
            const Geo = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Geolocation;
            try {
                let lat, lon;
                if (Geo && typeof Geo.getCurrentPosition === 'function') {
                    if (typeof Geo.requestPermissions === 'function') await Geo.requestPermissions();
                    const pos = await Geo.getCurrentPosition({
                        enableHighAccuracy: true, timeout: 15000, maximumAge: 60000
                    });
                    lat = pos.coords.latitude; lon = pos.coords.longitude;
                } else if (navigator.geolocation) {
                    const pos = await new Promise((resolve, reject) =>
                        navigator.geolocation.getCurrentPosition(resolve, reject,
                            { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }));
                    lat = pos.coords.latitude; lon = pos.coords.longitude;
                } else {
                    throw new Error('no geolocation');
                }
                qiblaApplyLocation(lat, lon, 'auto');
                return true;
            } catch (err) {
                const saved = qiblaLoadManual();
                if (saved) {
                    qiblaApplyLocation(saved.lat, saved.lon, 'manual');
                    if (!quiet) qiblaSetStatus(qT('qibla_denied'), 'qibla-error');
                } else if (!quiet) {
                    qiblaShowManual(err && err.code === 1 ? qT('qibla_denied') : qT('qibla_unavailable'));
                }
                return false;
            }
        }

        // Kadran her açılışta yeniden kurulur; dil etiketleri tazelenir.
        function qiblaBuildDial() {
            const rot = document.getElementById('qiblaDialRot');
            if (!rot) return;
            const NS = 'http://www.w3.org/2000/svg';
            rot.setAttribute('transform', '');
            rot.textContent = '';
            for (let a = 0; a < 360; a += 6) {
                const major = a % 30 === 0;
                const rad = a * Math.PI / 180;
                const r1 = 110, r2 = major ? 99 : 105;
                const line = document.createElementNS(NS, 'line');
                line.setAttribute('x1', (120 + r1 * Math.sin(rad)).toFixed(2));
                line.setAttribute('y1', (120 - r1 * Math.cos(rad)).toFixed(2));
                line.setAttribute('x2', (120 + r2 * Math.sin(rad)).toFixed(2));
                line.setAttribute('y2', (120 - r2 * Math.cos(rad)).toFixed(2));
                line.setAttribute('class', major ? 'qibla-tick-major' : 'qibla-tick');
                rot.appendChild(line);
            }
            [['qibla_n', 0], ['qibla_e', 90], ['qibla_s', 180], ['qibla_w', 270]].forEach(([key, deg]) => {
                const rad = deg * Math.PI / 180;
                const tx = document.createElementNS(NS, 'text');
                tx.setAttribute('x', (120 + 84 * Math.sin(rad)).toFixed(2));
                tx.setAttribute('y', (120 - 84 * Math.cos(rad)).toFixed(2));
                tx.setAttribute('class', 'qibla-cardinal' + (deg === 0 ? ' qibla-cardinal-n' : ''));
                tx.textContent = qT(key);
                rot.appendChild(tx);
            });
            // Kıble ibresi: Kâbe işareti, konum bilinen yönü gösterir.
            const needle = document.createElementNS(NS, 'g');
            needle.id = 'qiblaNeedleG';
            needle.style.display = 'none';
            const line = document.createElementNS(NS, 'line');
            line.setAttribute('x1', '120');
            line.setAttribute('y1', '112');
            line.setAttribute('x2', '120');
            line.setAttribute('y2', '58');
            line.setAttribute('class', 'qibla-needle-line');
            needle.appendChild(line);
            const kaaba = document.createElementNS(NS, 'g');
            kaaba.setAttribute('class', 'qibla-kaaba');
            kaaba.setAttribute('transform', 'translate(120 46)');
            const body = document.createElementNS(NS, 'rect');
            body.setAttribute('x', '-9');
            body.setAttribute('y', '-9');
            body.setAttribute('width', '18');
            body.setAttribute('height', '18');
            body.setAttribute('rx', '2.5');
            const band = document.createElementNS(NS, 'rect');
            band.setAttribute('x', '-9');
            band.setAttribute('y', '-1.6');
            band.setAttribute('width', '18');
            band.setAttribute('height', '3.4');
            kaaba.appendChild(body);
            kaaba.appendChild(band);
            needle.appendChild(kaaba);
            rot.appendChild(needle);
            // Dil değişiminde yeniden kurulumda konum ve dönüş korunur.
            if (qiblaState.lat != null) {
                needle.style.display = '';
                needle.setAttribute('transform',
                    'rotate(' + qiblaBearing(qiblaState.lat, qiblaState.lon).toFixed(2) + ' 120 120)');
            }
            qiblaRenderDial();
        }

        function qiblaStartCompass() {
            if (qiblaState.compassHandler) return;
            const absolute = 'ondeviceorientationabsolute' in window;
            const evt = absolute ? 'deviceorientationabsolute' : 'deviceorientation';
            const handler = e => {
                if ((typeof e.beta === 'number' && Math.abs(e.beta) > 35) ||
                    (typeof e.gamma === 'number' && Math.abs(e.gamma) > 35)) {
                    qiblaState.tiltBad = true;
                    qiblaSetStatus(qT('qibla_hold_flat'), 'qibla-error');
                    return;
                }
                qiblaState.tiltBad = false;
                let heading = null;
                if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) {
                    heading = e.webkitCompassHeading; // iOS gerçek kuzey verir
                } else if (e.alpha != null && (absolute || e.absolute === true)) {
                    heading = (360 - e.alpha) % 360; // alpha saat yönünün tersine döner
                } else if (e.alpha != null) {
                    // Android'de absolute yoksa alpha MANYETİK kuzeyi verir.
                    // WMM2020 ile true kuzeye çevir.
                    const dec = (typeof qiblaDeclination === 'function' && qiblaState.lat != null)
                        ? qiblaDeclination(qiblaState.lat, qiblaState.lon, new Date().getFullYear()) : 0;
                    heading = ((360 - e.alpha) % 360 + dec + 360) % 360;
                }
                if (heading == null) return;
                qiblaState.compassActive = true;
                qiblaOnHeading(heading);
            };
            qiblaState.compassEvt = evt;
            qiblaState.compassHandler = handler;
            window.addEventListener(evt, handler, true);
            qiblaState.lastHeadingAt = 0;   // yeni oturum: ilk okuma doğrudan uygulanır
            clearTimeout(qiblaState.compassTimer);
            // Sensör hiç okuma vermezse (masaüstü, izin reddi) kullanıcıyı bilgilendir.
            // Okumalar sürerken bu sayaç sıfırlanır; ilk okuma sonrası sensör
            // sessizleşirse de aynı uyarı yeniden kurulur.
            const armSensorTimeout = () => {
                clearTimeout(qiblaState.compassTimer);
                qiblaState.compassTimer = setTimeout(() => {
                    if (!qiblaState.compassActive) qiblaSetStatus(qT('qibla_no_sensor'));
                    qiblaState.compassActive = false;
                }, 2000);
            };
            qiblaState.compassTimeout = armSensorTimeout;
            armSensorTimeout();
        }
        // Pusula olayı başına yumuşatma + çizim: rAF'e bağımlı değil (arka plan
        // sekmelerinde rAF kısa kesilir; cihaz olayları 15-60 Hz akar).
        // Zaman sabitli (tau) 1. derece alçak geçiren: yumuşatma sensörün örnekleme
        // hızından bağımsızdır. Sabit katsayı kullanıldığında 10 Hz'lik bir sensörde
        // telefon gerçek yönden ~20-30° geride kalıyordu (ibre yavaş/gecikmeli
        // dönüyordu); 60 Hz'de ise her okumada %10 ilerleyip titriyordu.
        const QIBLA_SMOOTH_TAU_MS = 110;     // yumuşatma zaman sabiti
        const QIBLA_SENSOR_GAP_MS = 400;     // bu süreden uzun boşluk = sensör yeniden başladı
        const QIBLA_CATCHUP_DEG = 90;        // büyük sıçrama: süzme yerine doğrudan takip
        function qiblaNowMs() {
            try { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
            catch (_) { return Date.now(); }
        }
        function qiblaOnHeading(raw) {
            // Herhangi bir geçerli başlık okuması pusulayı aktif sayar;
            // sensör zaman aşımı mesajı yönlendirmeyi ezmesin.
            qiblaState.compassActive = true;
            clearTimeout(qiblaState.compassTimer);
            // Sonraki okumalar için sessizlik sayacını yeniden kur.
            if (qiblaState.compassHandler && typeof qiblaState.compassTimeout === 'function') {
                qiblaState.compassTimer = setTimeout(() => {
                    qiblaState.compassActive = false;
                    if (!document.getElementById('qiblaStatus')?.classList.contains('qibla-ok')) {
                        qiblaSetStatus(qT('qibla_no_sensor'));
                    }
                }, 2000);
            }
            const now = qiblaNowMs();
            const last = qiblaState.lastHeadingAt || 0;
            const dt = last ? Math.min(1000, now - last) : 0;
            qiblaState.lastHeadingAt = now;
            const lastRaw = qiblaState.lastRaw;
            let h = qiblaState.heading == null ? raw : qiblaState.heading;
            const diff = ((raw - h + 540) % 360) - 180; // en kısa yol
            // Sensör boşluğu ya da çok büyük sıçrama: yumuşatmadan doğrudan geç.
            // Aksi halde k = 1 - exp(-dt/tau) ile zamana bağlı ilerle.
            const reset = !dt || dt > QIBLA_SENSOR_GAP_MS || Math.abs(diff) > QIBLA_CATCHUP_DEG;
            const k = reset ? 1 : Math.min(1, 1 - Math.exp(-dt / QIBLA_SMOOTH_TAU_MS));
            h = (h + diff * k + 360) % 360;
            qiblaState.heading = h;
            qiblaState.lastRaw = raw;
            const ca = document.getElementById('qiblaCurrentAngle');
            if (ca) ca.textContent = Math.round(h) + '°';
            qiblaRenderDial();
        }
        function qiblaRenderDial() {
            const rot = document.getElementById('qiblaDialRot');
            if (rot) {
                const h = qiblaState.heading;
                rot.setAttribute('transform', h == null ? '' : 'rotate(' + (-h).toFixed(2) + ' 120 120)');
            }
            qiblaUpdateAlignment();
        }
        function qiblaEnableCompass() {
            // iOS 13+: izin diyaloğu ancak kullanıcı hareketi içinde istenir.
            // Sonuç ne olursa olsun dinleyici kurulur: izin yoksa iOS olay
            // tetiklemez (2 sn sonra no_sensor mesajı çıkar), Android/Chromium'da
            // cihaz pusulası ek izin gerektirmez.
            if (typeof DeviceOrientationEvent !== 'undefined' &&
                typeof DeviceOrientationEvent.requestPermission === 'function') {
                DeviceOrientationEvent.requestPermission()
                    .then(() => qiblaStartCompass())
                    .catch(() => qiblaStartCompass());
            } else {
                qiblaStartCompass();
            }
        }
        function qiblaUpdateAlignment() {
            const dial = document.getElementById('qiblaDial');
            if (!dial) return;
            const h = qiblaState.heading;
            const b = qiblaState.lat == null ? null : qiblaBearing(qiblaState.lat, qiblaState.lon);
            const diff = (h == null || b == null) ? null : ((b - h + 540) % 360) - 180;
            const aligned = diff != null && qiblaState.compassActive && Math.abs(diff) <= 4.5;
            dial.classList.toggle('aligned', aligned);
            if (aligned) {
                if (!qiblaState.wasAligned) qiblaSetStatus(qT('qibla_aligned'), 'qibla-ok');
            } else if (diff != null && qiblaState.compassActive && !qiblaState.tiltBad) {
                // Telefonu hangi yöne çevirmesi gerektiği: en kısa açı farkı.
                const key = diff > 0 ? 'qibla_turn_right' : 'qibla_turn_left';
                const msg = qT(key).replace('%d', String(Math.round(Math.abs(diff))));
                qiblaSetStatus(msg, 'qibla-error');
            } else if (document.getElementById('qiblaStatus')?.classList.contains('qibla-ok')) {
                qiblaSetStatus('');
            }
            qiblaState.wasAligned = aligned;
        }

        function openQibla() {
            closeAll();
            document.getElementById('qiblaSheet')?.classList.add('open');
            qiblaBuildDial();
            if (qiblaState.lat != null) {
                qiblaApplyLocation(qiblaState.lat, qiblaState.lon, qiblaState.source || 'auto');
            }
            // Menü dokunuşu kullanıcı hareketidir: iOS pusula izni bu hareket
            // içinde istenir (Android'de doğrudan dinleyici açılır).
            qiblaEnableCompass();
            if (qiblaState.source !== 'manual') qiblaRequestLocation();
        }
        function closeQibla() {
            document.getElementById('qiblaSheet')?.classList.remove('open');
            qiblaTeardown();
        }
        function qiblaTeardown() {
            if (qiblaState.compassHandler) {
                window.removeEventListener(qiblaState.compassEvt, qiblaState.compassHandler, true);
                qiblaState.compassHandler = null;
                qiblaState.compassEvt = null;
            }
            clearTimeout(qiblaState.compassTimer);
            qiblaState.compassTimer = null;
            qiblaState.compassActive = false;
            qiblaState.wasAligned = false;
            qiblaState.heading = null;
            qiblaState.lastRaw = null;
            qiblaState.lastHeadingAt = 0;
            qiblaState.tiltBad = false;
            const ca = document.getElementById('qiblaCurrentAngle');
            if (ca) ca.textContent = '–';
            const dial = document.getElementById('qiblaDial');
            if (dial) dial.classList.remove('aligned');
        }
        function setStatsViewMode(mode) {
            mode = mode === 'table' ? 'table' : 'cards';
            if (state.statsViewMode !== mode) { state.statsViewMode = mode; save(); }
            window._statsViewMode = mode;
            const cardsCont = document.getElementById('statsCardsContainer');
            const tableWrap = document.getElementById('statsTableWrapper');
            const cardsBtn = document.getElementById('statsViewModeCardsBtn');
            const tableBtn = document.getElementById('statsViewModeTableBtn');
            if (mode === 'table') {
                if (cardsCont) cardsCont.style.display = 'none';
                if (tableWrap) tableWrap.style.display = 'block';
                if (cardsBtn) cardsBtn.classList.remove('active');
                if (tableBtn) tableBtn.classList.add('active');
            } else {
                if (cardsCont) cardsCont.style.display = 'flex';
                if (tableWrap) tableWrap.style.display = 'none';
                if (cardsBtn) cardsBtn.classList.add('active');
                if (tableBtn) tableBtn.classList.remove('active');
            }
        }

        function openCurrentDuaStats() {
            const item = state.items && state.items[state.active];
            if (!item) return;
            syncStateBackToActiveList();
            openStats(state.activeListId, false, item.id);
        }

        function openStats(targetListId, isShared, targetItemId) {
            ensureStateLists();
            closeAll();
            const today = localTodayStr();
            const monthPrefix = today.substring(0, 7), yearPrefix = today.substring(0, 4);

            let globalToday = 0;
            let globalAll = 0;
            let allRows = [];

            let allListsToProcess = [];

            // Tüm listeleri topla
            if (Array.isArray(state.lists)) {
                allListsToProcess = [...state.lists];
            }
            if (state.activeListId === 'list_single_prayer' && !allListsToProcess.some(l => l && l.id === 'list_single_prayer') && typeof getActiveList === 'function') {
                const single = getActiveList();
                if (single && single.id === 'list_single_prayer') allListsToProcess.push(single);
            }
            if (typeof sharedLists !== 'undefined' && Array.isArray(sharedLists)) {
                sharedLists.forEach(sl => {
                    if (!allListsToProcess.some(l => l.id === sl.id)) {
                        allListsToProcess.push(sl);
                    }
                });
            }
            const historyGroups = personalListGroups(allListsToProcess);
            const activeHistoryGroup = historyGroups.find(group => group.members.some(list => list.id === state.activeListId));
            const activeStatsListId = activeHistoryGroup?.list.id;
            const activeStatsIndex = Math.max(0, Number(state.active) || 0);

            let isSingleList = false;
            let targetList = null;
            if (targetListId) {
                targetList = allListsToProcess.find(l => l.id === targetListId);
                if (targetList) {
                    const group = historyGroups.find(g => g.members.some(l => l.id === targetListId));
                    if (targetItemId !== undefined && targetItemId !== null) {
                        const index = targetList.items.findIndex(it => it.id === targetItemId);
                        if (index >= 0) targetItemId = group.list.items[index]?.id || targetItemId;
                    }
                    targetList = groupedHistoryList(group);
                    allListsToProcess = [targetList];
                    isSingleList = true;
                }
            }
            if (!isSingleList) allListsToProcess = historyGroups.map(groupedHistoryList);

            const isSingleItem = targetItemId !== undefined && targetItemId !== null;
            if (isSingleItem && !targetList) return;
            const targetItem = isSingleItem && targetList.items.find(item => item.id === targetItemId);
            if (isSingleItem && !targetItem) return;
            const titleEl = document.getElementById('statsSheetTitle');
            const _tStats = (k, p) => (typeof window !== 'undefined' && window.t) ? window.t(k, p) : k;
            if (titleEl) titleEl.textContent = isSingleList ? _tStats('stats_list_title', { name: getLocalizedListName(targetList) }) : _tStats('stats_general_table_title');

            if (isSingleItem && titleEl) titleEl.textContent = getDuaNameValue(resolveDuaItem(targetItem)) + ' • ' + _tStats('stats_title');

            // Zaman istatistiklerini ve sıfırlama butonunu göster (yalnızca genel istatistikse)
            const ttCard = document.getElementById('statsTimeTodayCard');
            const tyCard = document.getElementById('statsTimeYesterdayCard');
            const tmCard = document.getElementById('statsTimeMonthCard');
            const taCard = document.getElementById('statsTimeAllCard');
            const resetBtn = document.getElementById('statsResetBtn');
            if (ttCard) ttCard.style.display = isSingleList ? 'none' : '';
            if (tyCard) tyCard.style.display = isSingleList ? 'none' : '';
            if (tmCard) tmCard.style.display = isSingleList ? 'none' : '';
            if (taCard) taCard.style.display = isSingleList ? 'none' : '';
            if (resetBtn) resetBtn.style.display = isSingleList ? 'none' : '';

            let orderIndex = 1;
            const prayerDays = Object.create(null);
            let cardItems = [];
            let tableRows = [];

            const legacyMapObj = (typeof window !== 'undefined' && window.LEGACY_ID_MAP && typeof window.LEGACY_ID_MAP === 'object') ? window.LEGACY_ID_MAP : {};
            allListsToProcess.forEach(lst => {
                if (!isSingleItem && (lst.id === 'list_default' || lst.id === 'list_sayac')) return; // Sistem listelerini gizle

                const ownItemIds = new Set((Array.isArray(lst.items) ? lst.items : []).map(it => String(it && it.id || '')));
                let listItemToday = 0;
                let listItemAll = 0;

                if (Array.isArray(lst.items)) {
                    lst.items.forEach((rawIt, itemIndex) => {
                        if (isSingleItem && rawIt.id !== targetItemId) return;
                        const isCurrentPrayer = isSingleItem ? rawIt.id === targetItemId : lst.id === activeStatsListId && itemIndex === activeStatsIndex;
                        const rowAttributes = isCurrentPrayer ? ' class="stats-current-prayer" aria-current="true"' : '';
                        const resolvedIt = resolveDuaItem(rawIt);
                        const itemName = String(resolvedIt.name || '').trim();
                        if (!isSingleItem && itemName === 'Sade Sayaç') return;

                        const legacyKeys = Object.keys(legacyMapObj).filter(oldId => {
                            if (ownItemIds.has(oldId)) return false;
                            const mapped = String(legacyMapObj[oldId] || '');
                            return mapped && (mapped === String(rawIt.prayerId || '') || mapped === String(rawIt.id || ''));
                        });

                        let itBugun = 0, itAy = 0, itYil = 0, itToplam = 0;
                        for (let date in (lst.itemStats || {})) {
                            const dayObj = lst.itemStats[date] || {};
                            const valId = Number(dayObj[rawIt.id]) || 0;
                            const valPrayer = (rawIt.prayerId && rawIt.prayerId !== rawIt.id) ? (Number(dayObj[rawIt.prayerId]) || 0) : 0;
                            let valLegacy = 0;
                            if (valId === 0 && legacyKeys.length > 0) {
                                legacyKeys.forEach(lk => { valLegacy += Number(dayObj[lk]) || 0; });
                            }
                            const val = valId + valPrayer + valLegacy;
                            if (isSingleItem) prayerDays[date] = val;
                            itToplam += val;
                            if (date === today) itBugun = val;
                            if (date.startsWith(monthPrefix)) itAy += val;
                            if (date.startsWith(yearPrefix)) itYil += val;
                        }
                        if (isSingleItem && lst.id === 'list_sayac' && lst.stats && typeof lst.stats === 'object') {
                            let stToday = 0, stMonth = 0, stYear = 0, stAll = 0;
                            Object.keys(lst.stats).forEach(d => {
                                if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
                                const v = Number(lst.stats[d]) || 0;
                                prayerDays[d] = Math.max(prayerDays[d] || 0, v);
                                stAll += v;
                                if (d === today) stToday = v;
                                if (d.startsWith(monthPrefix)) stMonth += v;
                                if (d.startsWith(yearPrefix)) stYear += v;
                            });
                            itBugun = Math.max(itBugun, stToday);
                            itAy = Math.max(itAy, stMonth);
                            itYil = Math.max(itYil, stYear);
                            itToplam = Math.max(itToplam, stAll);
                        }

                        // Sadece istatistiği olanları veya aktif duaları göstermek mantıklı ama şimdilik hepsini listeleyelim
                        if (isCurrentPrayer || isSingleItem || itToplam > 0 || itBugun > 0) {
                            listItemToday += itBugun;
                            listItemAll += itToplam;
                            const goalText = Math.max(1, Number(resolvedIt.goal) || 33);
                            const listNameStr = escapeHtml(getLocalizedListName(lst));
                            const itemNameStr = escapeHtml(itemName || 'Dua');
                            const orderNum = orderIndex++;

                            cardItems.push({
                                isCurrentPrayer,
                                order: orderNum,
                                listName: listNameStr,
                                 itemName: itemNameStr,
                                goal: goalText,
                                today: itBugun,
                                month: itAy,
                                year: itYil,
                                total: itToplam
                            });

                            // Tablo satırı: tekli listede liste sütunu gizlenir
                            if (isSingleList) {
                                tableRows.push(`<tr${rowAttributes}>
                                    <td style="text-align:center;width:36px;font-size:0.75rem;opacity:0.7;">${orderNum}</td>
                                    <td style="font-weight:600;font-size:0.82rem;">${itemNameStr}</td>
                                    <td style="text-align:center;font-size:0.78rem;opacity:0.85;">${goalText}</td>
                                    <td style="text-align:center;color:var(--accent);font-weight:800;font-size:0.85rem;">${itBugun}</td>
                                    <td style="text-align:center;font-size:0.82rem;">${itAy}</td>
                                    <td style="text-align:center;font-size:0.82rem;">${itYil}</td>
                                    <td style="text-align:center;font-weight:800;font-size:0.85rem;">${itToplam}</td>
                                </tr>`);
                            } else {
                                tableRows.push(`<tr${rowAttributes}>
                                    <td style="text-align:center;width:36px;font-size:0.75rem;opacity:0.7;">${orderNum}</td>
                                    <td><span style="font-size:0.7rem;opacity:0.8;">${listNameStr}</span></td>
                                    <td style="font-weight:600;font-size:0.82rem;">${itemNameStr}</td>
                                    <td style="text-align:center;font-size:0.78rem;opacity:0.85;">${goalText}</td>
                                    <td style="text-align:center;color:var(--accent);font-weight:800;font-size:0.85rem;">${itBugun}</td>
                                    <td style="text-align:center;font-size:0.82rem;">${itAy}</td>
                                    <td style="text-align:center;font-size:0.82rem;">${itYil}</td>
                                    <td style="text-align:center;font-weight:800;font-size:0.85rem;">${itToplam}</td>
                                </tr>`);
                            }
                        }
                    });
                }
                if (!isSingleItem && lst.stats && typeof lst.stats === 'object') {
                    let stToday = 0, stAll = 0;
                    Object.keys(lst.stats).forEach(d => {
                        if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
                        const v = Number(lst.stats[d]) || 0;
                        if (d === today) stToday = v;
                        stAll += v;
                    });
                    globalToday += Math.max(listItemToday, stToday);
                    globalAll += Math.max(listItemAll, stAll);
                } else {
                    globalToday += listItemToday;
                    globalAll += listItemAll;
                }
            });

            // Sade Sayaç (ana ekran) zikirleri tabloya satır olarak eklenmez ama
            // Bugün/Toplam kartlarına DAHİL edilir — aksi halde ana ekranda
            // çekilen zikirler istatistik ekranında hiç görünmez.
            (Array.isArray(state.lists) ? state.lists : []).forEach(lst => {
                if (isSingleList || isSingleItem || lst.id !== 'list_sayac') return;
                const s = (lst.stats && typeof lst.stats === 'object') ? lst.stats : {};
                Object.keys(s).forEach(d => {
                    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
                    const v = Number(s[d]) || 0;
                    if (d === today) globalToday += v;
                    globalAll += v;
                });
            });

            const statsTodayEl = document.getElementById('statsToday');
            if (statsTodayEl) statsTodayEl.textContent = globalToday;

            const statsAllEl = document.getElementById('statsAll');
            if (statsAllEl) statsAllEl.textContent = globalAll;

            // 1. Kart Görünümü render
            const cardsContainer = document.getElementById('statsCardsContainer');
            if (cardsContainer) {
                if (cardItems.length > 0) {
                    cardsContainer.innerHTML = cardItems.map(c => `
                        <div class="stats-prayer-card${c.isCurrentPrayer ? ' stats-current-prayer' : ''}"${c.isCurrentPrayer ? ' aria-current="true"' : ''} style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.09); border-radius:14px; padding:12px 14px; box-sizing:border-box;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:4px;">
                                <div style="font-weight:700; font-size:0.92rem; color:var(--text); line-height:1.35; flex:1;">
                                    <span style="opacity:0.5; font-size:0.78rem; margin-right:4px;">#${c.order}</span>
                                    ${c.itemName}
                                </div>
                                <span style="background:rgba(255,255,255,0.08); padding:3px 8px; border-radius:8px; font-size:0.72rem; font-weight:700; white-space:nowrap; opacity:0.85;">🎯 ${_tStats('stats_th_goal')}: ${c.goal}</span>
                            </div>
                            ${!isSingleList ? `<div style="font-size:0.72rem; opacity:0.65; margin-bottom:8px;">📋 ${c.listName}</div>` : ''}
                            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; margin-top:8px;">
                                <div style="background:rgba(46,204,113,0.12); border:1px solid rgba(46,204,113,0.25); border-radius:10px; padding:6px 2px; text-align:center;">
                                    <div style="font-size:0.62rem; color:var(--accent); font-weight:700; text-transform:uppercase;">${_tStats('stats_th_today')}</div>
                                    <div style="font-size:1.05rem; font-weight:800; color:var(--accent);">${c.today}</div>
                                </div>
                                <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.06); border-radius:10px; padding:6px 2px; text-align:center;">
                                    <div style="font-size:0.62rem; opacity:0.6; font-weight:600; text-transform:uppercase;">${_tStats('stats_th_month')}</div>
                                    <div style="font-size:1.05rem; font-weight:700;">${c.month}</div>
                                </div>
                                <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.06); border-radius:10px; padding:6px 2px; text-align:center;">
                                    <div style="font-size:0.62rem; opacity:0.6; font-weight:600; text-transform:uppercase;">${_tStats('stats_th_year')}</div>
                                    <div style="font-size:1.05rem; font-weight:700;">${c.year}</div>
                                </div>
                                <div style="background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1); border-radius:10px; padding:6px 2px; text-align:center;">
                                    <div style="font-size:0.62rem; opacity:0.8; font-weight:700; text-transform:uppercase;">${_tStats('stats_th_total')}</div>
                                    <div style="font-size:1.05rem; font-weight:800;">${c.total}</div>
                                </div>
                            </div>
                        </div>
                    `).join('');
                } else {
                    cardsContainer.innerHTML = `<div style="text-align:center; opacity:0.6; padding:24px 16px; background:rgba(255,255,255,0.03); border-radius:14px; font-size:0.85rem;">${_tStats('stats_no_data')}</div>`;
                }
            }

            // 2. Tablo Görünümü render
            const tableContainer = document.getElementById('statsDetailBody')?.parentElement;
            if (tableContainer) {
                const theadHtml = isSingleList ? `
                    <thead>
                        <tr>
                            <th style="width:36px; text-align:center;">${_tStats('stats_th_order')}</th>
                            <th>${_tStats('stats_th_dhikr')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_goal')}</th>
                            <th style="text-align:center; color:#2ecc71;">${_tStats('stats_th_today')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_month')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_year')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_total')}</th>
                        </tr>
                    </thead>
                ` : `
                    <thead>
                        <tr>
                            <th style="width:36px; text-align:center;">${_tStats('stats_th_order')}</th>
                            <th>${_tStats('stats_th_list')}</th>
                            <th>${_tStats('stats_th_dhikr')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_goal')}</th>
                            <th style="text-align:center; color:#2ecc71;">${_tStats('stats_th_today')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_month')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_year')}</th>
                            <th style="text-align:center;">${_tStats('stats_th_total')}</th>
                        </tr>
                    </thead>
                `;
                const colSpan = isSingleList ? 7 : 8;
                tableContainer.innerHTML = `
                    ${theadHtml}
                    <tbody id="statsDetailBody">
                        ${tableRows.length > 0 ? tableRows.join('') : `<tr><td colspan="${colSpan}" style="text-align:center; opacity:0.6; padding:20px;">${_tStats('stats_no_data')}</td></tr>`}
                    </tbody>
                `;
            }

            setStatsViewMode(state.statsViewMode || 'cards');
            document.getElementById('statsSheet')?.classList.add('open');
            const chart = document.getElementById('prayerChart');
            const sheet = document.getElementById('statsSheet');
            if (chart && sheet) {
                chart.replaceChildren();
                delete sheet.dataset.view;
                if (isSingleItem && cardItems.length && typeof mountDurationChart === 'function') {
                    mountDurationChart(chart, [{lst:{stats:prayerDays}}], cardItems[0]);
                    sheet.scrollTop = 0;
                }
            }
            if (!isSingleItem) scrollStatsToCurrentPrayer();
        }
        // İstatistik sayfası açılışında vurgulu güncel dua (kart/satır) görünür
        // alana kaydırılır; uzun listelerde vurgu ekranın dışında kalmasın.
        // Kart/sayfa birlikte kaydığı için açılış animasyonu sonucu etkilemez.
        function scrollStatsToCurrentPrayer() {
            try {
                const sheet = document.getElementById('statsSheet');
                const current = sheet && [...sheet.querySelectorAll('.stats-current-prayer')]
                    .find(el => el.clientHeight > 0);
                if (current) current.scrollIntoView({ block: 'center' });
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }
        function closeAppearance() { document.getElementById('appearanceSheet')?.classList.remove('open'); }
        function closeSettings() { document.getElementById('settingsSheet')?.classList.remove('open'); }
        function closeStats() { document.getElementById('statsSheet')?.classList.remove('open'); }
        function closeList() { cancelEdit(); document.getElementById('listModal').style.display = 'none'; }
        function toggleTheme() { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyTheme(); save(); }
        function setAccent(c) { pickPaletteColor('accent', c); }
        function showToast(msg, duration = 2000, isHtml = false) {
            const t = document.getElementById('toast');
            if (t) {
                t.innerHTML = isHtml ? msg : escapeHtml(msg);
                t.classList.add('show');
                t.onclick = () => t.classList.remove('show');
                if (window._toastTimer) clearTimeout(window._toastTimer);
                window._toastTimer = setTimeout(() => t.classList.remove('show'), duration);
            }
        }
        // Tebrik metni telefona gömülmez; GitHub'daki dualar.json'dan gelir.
        function getCongratsText() {
            return (window.t ? window.t('toast_target_completed') : (window.CONGRATS_TEXT || 'Hedef tamamlandı'));
        }
        function showStatsConfirm() { document.getElementById('statsConfirmModal').style.display = 'flex'; }
        function hideStatsConfirm() { document.getElementById('statsConfirmModal').style.display = 'none'; }
        function executeClearStats() {
            if (!protectProgress('reset')) return;
            if (Array.isArray(state.lists)) {
                state.lists.forEach(l => {
                    l.stats = {};
                    l.itemStats = {};
                });
            }
            state.timeStats = {};
            state.listCompletionStats = {};
            state.listTimeStats = {};
            if (state.selectedSharedList) { state.selectedSharedList.stats = {}; state.selectedSharedList.itemStats = {}; }
            // Sıfırlamanın zamanı: bu andan sonra kaydedilen veri (ör. başka
            // bir cihazdan gelen yedek) eşitlemede silinmemelidir.
            state.pendingStatsResetAt = new Date().toISOString();
            // İstatistik kasası da temizlenir; aksi hâlde silinen geçmiş
            // bir sonraki açılışta geri gelirdi.
            if (typeof statsVaultTemizle === "function") statsVaultTemizle();
            resetDriveStatistics();
            syncActiveListIntoState(); 
            save(true); 
            openStats(); 
            hideStatsConfirm(); 
            showToast(window.t ? window.t('toast_stats_deleted') : "İstatistikler silindi");
        }
        function showAccountDeleteModal() {
            closeAll();
            const m = document.getElementById('accountDeleteModal');
            if (m) m.style.display = 'flex';
        }
        function hideAccountDeleteModal() {
            const m = document.getElementById('accountDeleteModal');
            if (m) m.style.display = 'none';
        }
        async function executeDeleteAccountAndData() {
            hideAccountDeleteModal();
            try {
                try {
                    if (typeof driveDisconnect === 'function') await driveDisconnect();
                } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                try {
                    localStorage.clear();
                    sessionStorage.clear();
                    const fs = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem;
                    if (fs && typeof fs.deleteFile === 'function') {
                        await fs.deleteFile({ path: NATIVE_PROGRESS_FILE, directory: 'DATA' }).catch(() => {});
                        await fs.deleteFile({ path: NATIVE_SETTINGS_FILE, directory: 'DATA' }).catch(() => {});
                        await fs.deleteFile({ path: 'hatim_konum.json', directory: 'DATA' }).catch(() => {});
                        await fs.deleteFile({ path: 'zikir_state_v1.json', directory: 'DATA' }).catch(() => {});
                        await fs.deleteFile({ path: 'zikir_ui_settings_v1.json', directory: 'DATA' }).catch(() => {});
                    }
                } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                showToast(window.t ? window.t('account_deleted_toast') : 'Hesabınız ve yerel verileriniz başarıyla silindi.');
                setTimeout(() => { window.location.reload(); }, 1200);
            } catch (err) {
                console.error('Hesap silme işlemi hatası:', err);
                showToast('İşlem sırasında bir hata oluştu.');
            }
        }

        // Service Worker Kaydı (scope uyumlu + eski kayıtları temizle)
        if ('serviceWorker' in navigator) {
            // Native (APK) ortamında eski kayıtları HEMEN temizle — üstüne kurulumlarda
            // bayat service worker önbelleği eski sürümü gösterebiliyor.
            const isNativeEarly = window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform();
            if (isNativeEarly) {
                if (window.caches) caches.keys().then(keys => Promise.all(keys.map(key => caches.delete(key)))).catch(() => {});
                navigator.serviceWorker.getRegistrations().then(regs => {
                    regs.forEach(r => { try { r.unregister(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); } });
                }).catch(() => {});
            }
            window.addEventListener('load', async () => {
                try {
                    const isNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform();
                    // Live Server'da ve Capacitor Native ortamında SW kapatılır (localhost / connection hatalarını önler)
                    if (IS_LIVE_SERVER || isNative) {
                        const regs = await navigator.serviceWorker.getRegistrations();
                        for (const r of regs) {
                            await r.unregister();
                        }
                        return;
                    }

                    const basePath = location.pathname.startsWith('/zikir') ? '/zikir/' : '/';
                    const swUrl = new URL('sw.js', location.origin + basePath).toString();
                    const reg = await navigator.serviceWorker.register(swUrl, { scope: basePath });

                    // Eski/yanlış scope'lu SW kayıtlarını temizle
                    const regs = await navigator.serviceWorker.getRegistrations();
                    for (const r of regs) {
                        if (r.scope !== reg.scope && r.active && r.active.scriptURL.includes('sw.js')) {
                            await r.unregister();
                        }
                    }

                    if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                    reg.addEventListener('updatefound', () => {
                        const worker = reg.installing;
                        if (!worker) return;
                        worker.addEventListener('statechange', () => {
                            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                                worker.postMessage({ type: 'SKIP_WAITING' });
                            }
                        });
                    });

                    window.__debugLog && window.__debugLog('SW Hazır:', reg.scope);
                } catch (err) {
                    window.__debugLog && window.__debugLog('SW Hatası:', err);
                }
            });
        }

        // Başlat
        // ─── ANDROID GERİ TUŞU: önce açık ekranı/paneli kapat, hiçbir şey açık değilse çık ───
        function _modalVisible(id) {
            const el = document.getElementById(id);
            return !!(el && (el.style.display === 'flex' || el.style.display === 'block'));
        }

        function handleAndroidBack() {
            try {
                if (window.__tvGeriTusu && window.__tvGeriTusu()) return;
                // Bekleyen "dua temizleme" uyarısı varsa iptal et
                if (purgeScheduled) { cancelPendingPurge(); return; }

                // Kullanım Koşulları modalı açıksa kapat
                const termsMod = document.getElementById('termsModal');
                if (termsMod && termsMod.style.display === 'flex') { closeTermsModal(); return; }

                // Meal katmanı açıksa kapat
                const meaningOv = document.getElementById('meaningOverlay');
                if (meaningOv && meaningOv.style.display === 'block') { toggleMeaning(); return; }

                // Açık sheet'leri kapat (Görünüm / Ayarlar / İstatistik)
                const sheetMap = { qiblaMapSheet: closeQiblaMap, qiblaSheet: closeQibla, appearanceSheet: closeAppearance, settingsSheet: closeSettings, statsSheet: closeStats };
                for (const [id, fn] of Object.entries(sheetMap)) {
                    const el = document.getElementById(id);
                    if (el && el.classList.contains('open')) { fn(); return; }
                }

                // Üst menü (3 nokta) açıksa kapat
                const menu = document.getElementById('topActionMenu');
                if (menu && menu.classList.contains('open')) { closeTopMenu(); return; }

                // Tam ekran okuma modundan çık
                if (state.readerMode) { toggleReaderMode(); return; }

                // Açık ses katmanlarını kapat
                if (document.getElementById('userAudioModalOverlay') && typeof closeUserAudioModal === 'function') { closeUserAudioModal(); return; }
                const voiceOptsOv = document.getElementById('voiceListenSettingsOverlay');
                if (voiceOptsOv) { voiceOptsOv.remove(); return; }
                const audioOptsOv = document.getElementById('audioRepeatSettingsOverlay');
                if (audioOptsOv) { audioOptsOv.remove(); return; }
                const kariOv = document.getElementById('kariPickerOverlay');
                if (kariOv) { kariOv.remove(); return; }

                // Açık modalları kapat (üstte açılan önce)
                if (_modalVisible('deleteDuaConfirmModal')) { closeDeleteDuaConfirm(); return; }
                if (_modalVisible('goalInputModal')) { closeGoalInput(); return; }
                if (_modalVisible('textInputModal')) { closeTextPrompt(); return; }
                if (_modalVisible('prayerPickerModal')) { closePrayerPickerModal(); return; }
                if (_modalVisible('zikirlerimModal')) { closeZikirlerimModal(); return; }
                if (_modalVisible('listPreviewModal')) { closeListPreview(); return; }
                if (_modalVisible('editModal')) { closeEditModal(); return; }
                if (_modalVisible('deleteListConfirmModal')) { hideDeleteListConfirm(); return; }
                if (_modalVisible('resetConfirmModal')) { hideResetConfirm(); return; }
                if (_modalVisible('statsConfirmModal')) { hideStatsConfirm(); return; }
                if (_modalVisible('accountDeleteModal')) { hideAccountDeleteModal(); return; }
                if (_modalVisible('kazaModal')) { closeKazaModal(); return; }
                if (_modalVisible('namazTertipModal')) { closeNamazTertipModal(); return; }
                if (_modalVisible('feedbackModal')) { closeFeedbackModal(); return; }
                if (_modalVisible('customGoalModal') && typeof hideCustomGoalModal === 'function') { hideCustomGoalModal(); return; }
                if (_modalVisible('goalChangeConfirmModal') && typeof hideGoalChangeConfirm === 'function') { hideGoalChangeConfirm(); return; }
                if (_modalVisible('backupModal') && typeof closeBackupModal === 'function') { closeBackupModal(); return; }
                if (_modalVisible('genelIstatistikModal') && typeof closeGenelIstatistik === 'function') { closeGenelIstatistik(); return; }
                if (_modalVisible('startupListModal') && typeof closeStartupListModal === 'function') { closeStartupListModal(); return; }
                if (_modalVisible('resumeModeModal') && typeof declineResumeAndGoHome === 'function') { declineResumeAndGoHome(); return; }
                if (_modalVisible('listModal')) {
                    // Dualarım içindeki liste düzenleyici açıksa önce onu kapat
                    const editor = document.getElementById('listEditorPanel');
                    if (editor && editor.style.display !== 'none') { closeListEditor(); return; }
                    closeList(); return;
                }

                // Hiçbir panel veya modal açık değilse (ana ekrandayken) geri tuşuna basıldığında ASLA uygulamadan çıkma
                if (window.__ZIKIRMATIK_IS_TV__ && typeof window.__handleTvRootBack === 'function') {
                    window.__handleTvRootBack();
                }
                return;
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        // Capacitor (Android) geri tuşu dinleyicisi
        try {
            if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App && typeof window.Capacitor.Plugins.App.addListener === 'function') {
                window.Capacitor.Plugins.App.addListener('backButton', () => { handleAndroidBack(); }).catch(() => {});
            }
        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        // Google Drive OAuth yönlendirmesi: uygulama açıkken dönerse appUrlOpen,
        // kapalıyken/açılmadan dönerse getLaunchUrl ile yakalanır.
        try {
            const _capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
            if (_capApp && typeof _capApp.addListener === 'function') {
                _capApp.addListener('appUrlOpen', (data) => { handleDriveRedirect(data && data.url); }).catch(() => {});
                Promise.resolve(_capApp.getLaunchUrl ? _capApp.getLaunchUrl() : null).then((lu) => {
                    if (lu && lu.url) handleDriveRedirect(lu.url);
                }).catch(() => {});
            }
        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        // Arka plandan döndüğünde günlük/haftalık yedek zamanlarını tekrar değerlendir
        // (uygulama açıkken gün değişirse de yedek alınabilsin); bekleyen kişisel
        // dua yazması varsa Drive'a aktarılır, güncel liste tazelenir.
        try {
            const _capApp2 = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
            if (_capApp2 && typeof _capApp2.addListener === 'function') {
                _capApp2.addListener('resume', () => {
                    setTimeout(() => {
                        startDriveSync();
                        checkAndRunAutoBackup();
                        checkAndRunDriveBackup();
                        // Önce Drive'dan çek (bekleyenleri koruyarak), sonra kirli yazma varsa push et
                        fetchPrivatePrayersFromDrive().then(() => {
                            if (_drivePrivDirty) return drivePushPrivatePrayers();
                        }).catch(() => { });
                    }, 3000);
                }).catch(() => {});
            }
        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        // Eski (Cordova uyumlu) dinleyici — gerekirse
        try {
            document.addEventListener('backbutton', () => { handleAndroidBack(); });
        } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

        function updateAutoBackup() {
            const sel = document.getElementById('autoBackupSelect');
            if (!sel) return;
            state.autoBackupMode = sel.value;
            save();
            showToast(sel.value === 'off' ? (window.t ? window.t('toast_auto_backup_off') : 'Otomatik yedekleme kapalı') : (window.t ? window.t('toast_auto_backup_on') : 'Otomatik yedekleme açık'));
        }

        async function checkAndRunAutoBackup() {
            try {
                if (!state.autoBackupMode || state.autoBackupMode === 'off') return;
                const now = Date.now();
                const last = Number(state.lastBackupDate) || 0;
                const intervals = { daily: 86400000, weekly: 604800000, monthly: 2592000000 };
                const ms = intervals[state.autoBackupMode];
                if (!ms || (now - last) < ms) return;
                const backup = buildListBackup ? buildListBackup() : null;
                if (!backup) return;
                const { Filesystem } = (window.Capacitor && window.Capacitor.Plugins) || {};
                if (!Filesystem || !PhonePrivacy.documentsAccessible()) return;
                await Filesystem.writeFile({
                    path: 'zikirmatik_otomatik_yedek.json',
                    data: JSON.stringify(PhonePrivacy.sanitize(backup)),
                    directory: 'DOCUMENTS',
                    encoding: 'utf8',
                    recursive: true
                });
                state.lastBackupDate = now;
                save();
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        // ═══ GOOGLE DRIVE YEDEK (kullanıcının KENDİ hesabı, gizli appDataFolder) ═══
        // Kişisel dualar, ayar ve istatistik yedeği
        // kullanıcının kendi Google Drive'ının uygulamaya özel gizli klasörüne yazılır.
        const DRIVE_OAUTH = {
            clientId: '284416304977-acvv5eicbqee6ljmh0pn6jhff6tfeu0d.apps.googleusercontent.com',
            redirectUri: 'com.googleusercontent.apps.284416304977-acvv5eicbqee6ljmh0pn6jhff6tfeu0d:/oauth2redirect',
            scope: 'openid email profile https://www.googleapis.com/auth/drive.appdata',
            authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
            tokenUrl: 'https://oauth2.googleapis.com/token',
            revokeUrl: 'https://oauth2.googleapis.com/revoke'
        };
        const DRIVE_FILE_NAME = 'zikirmatik_yedek.json';
        const DRIVE_PKCE_KEY = 'drive_pkce_verifier';
        const DRIVE_OAUTH_STATE_KEY = 'drive_oauth_state';
        let _driveAccessToken = '';
        let _driveTokenExpiresAt = 0;

        function _b64url(buf) {
            const bytes = new Uint8Array(buf);
            let bin = '';
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        }

        async function _drivePkcePair() {
            const rnd = new Uint8Array(32);
            crypto.getRandomValues(rnd);
            const verifier = _b64url(rnd);
            const challenge = _b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
            return { verifier, challenge };
        }

        function driveIsConnected() { return !!state.driveRefreshToken; }

        // Tek hesap akışı: Google ile giriş yapıldıysa ve bulut yedeği açıkken Drive
        // hâlâ bağlı değilse, Drive iznini otomatik olarak iste (oturum başına bir kez).
        function maybeAutoConnectDrive() {
            // Devre dışı: Mükerrer / çift Google giriş ekranı açmasını önle
            return;
        }

        function renderDriveStatus() {
            renderProtectionCenter();
            const el = document.getElementById('driveBackupStatus');
            if (!el) return;
            if (driveIsConnected()) {
                el.title = 'Son eşitleme: ' + (state.driveLastSyncDate ? new Date(state.driveLastSyncDate).toLocaleString() : 'Bekliyor');
                el.innerHTML = (window.t ? window.t('backup_drive_connected') : '🟢 Bağlı') + (state.driveAccountEmail ? ': <b>' + escapeHtml(state.driveAccountEmail) + '</b>' : '') + ' ' + (window.t ? window.t('backup_drive_connected_note') : '— yedekler kendi Drive alanınıza yazılır.');
                el.innerHTML += '<br>Otomatik eşitleme: ' + (state.driveLastSyncDate ? new Date(state.driveLastSyncDate).toLocaleString() : 'Bekliyor');
            } else {
                el.textContent = window.t ? window.t('backup_drive_not_connected') : '⚪ Bağlı değil — önce Google hesabınızı bağlayın.';
            }
            const btn = document.getElementById('driveDisconnectBtn');
            if (btn) btn.style.display = driveIsConnected() ? '' : 'none';
            const connectBtn = document.getElementById('driveConnectBtn');
            if (connectBtn) connectBtn.style.display = driveIsConnected() ? 'none' : '';
        }

        // ── TV'DE GOOGLE GİRİŞİ ──
        // TV'de tarayıcı bulunmaz, kodla giriş de (google.com/device) drive.appdata iznini
        // desteklemez. İzin, cihazdaki Google hesabından alınır. Yenileme anahtarı yoktur:
        // bu işaret saklanır, erişim anahtarı gerektikçe Google Play hizmetlerinden istenir.
        const DRIVE_TV_ISARET = 'tv-cihaz-hesabi';
        let _tvGoogleBekleyen = null;
        function tvGoogleVar() {
            return !!(window.__ZIKIRMATIK_IS_TV__ && window.AndroidDevice && typeof window.AndroidDevice.tvGoogleAuthorize === 'function');
        }
        window.__tvGoogleSonuc = function (sonuc) {
            const bekleyen = _tvGoogleBekleyen;
            _tvGoogleBekleyen = null;
            if (bekleyen) bekleyen.bitir(sonuc || {});
        };
        // ekranAc: hesap seçme/onay ekranı açılabilir mi? Arka plandaki yenilemede açılmaz.
        function tvGoogleAnahtari(ekranAc) {
            if (_tvGoogleBekleyen && (_tvGoogleBekleyen.ekranAc || !ekranAc)) return _tvGoogleBekleyen.soz;
            const eski = _tvGoogleBekleyen;
            const istek = { ekranAc: !!ekranAc };
            istek.soz = new Promise((resolve, reject) => {
                const sure = setTimeout(() => { if (_tvGoogleBekleyen === istek) _tvGoogleBekleyen = null; reject(new Error('zaman aşımı')); }, ekranAc ? 300000 : 20000);
                istek.bitir = s => {
                    clearTimeout(sure);
                    if (s.token) return resolve(s.token);
                    // İzin kalkmışsa oturum kapanır; geçici Google hatasında açık kalır.
                    reject(Object.assign(new Error(s.hata === 'izin_gerekli' ? 'token yenilenemedi' : 'Google: ' + (s.hata || 'yanıt yok')), { tvKod: s.hata }));
                };
            });
            if (eski) istek.soz.then(token => eski.bitir({ token }), e => eski.bitir({ hata: e.tvKod }));
            _tvGoogleBekleyen = istek;
            window.AndroidDevice.tvGoogleAuthorize(!!ekranAc);
            return istek.soz;
        }
        async function driveTvGiris() {
            try {
                const token = await tvGoogleAnahtari(true);
                const res = await _driveFetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + token } });
                const profil = await res.json();
                if (!res.ok || !profil.sub) throw new Error('hesap bilgisi alınamadı');
                await driveGirisTamamla({ access_token: token, refresh_token: DRIVE_TV_ISARET, expires_in: 3000, profil });
            } catch (e) {
                if (e && (e.tvKod === 'iptal' || e.tvKod === 'google_16')) return showToast('Google girişi iptal edildi.');
                driveGirisHatasi(e);
            }
        }

        async function driveStartConnect() {
            try {
                const isNative = window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform();
                if (!isNative) {
                    showToast('Google Drive bağlantısı Android cihazda veya emülatörde çalışır.');
                    return;
                }
                if (tvGoogleVar()) {
                    await driveTvGiris();
                    return;
                }
                if (window.__ZIKIRMATIK_IS_TV__ && window.AndroidDevice && typeof window.AndroidDevice.hasBrowser === 'function' && !window.AndroidDevice.hasBrowser()) {
                    const authOv = document.getElementById('authOverlay');
                    if (authOv && (!currentUser || currentUser === 'guest_user') && !document.body.classList.contains('is-sayac') && document.querySelector('.main-container')?.style.display === 'none') {
                        authOv.style.display = 'flex';
                    }
                    showToast('Bu TV cihazında web tarayıcısı bulunmadığı için Google girişi açılamıyor. Misafir olarak tüm özellikleri kullanabilirsiniz.', 6500);
                    const guestBtn = document.querySelector('.btn-guest');
                    if (guestBtn && authOv && authOv.style.display !== 'none') { try { guestBtn.focus(); } catch (_) {} }
                    return;
                }
                const { challenge, verifier } = await _drivePkcePair();
                localStorage.setItem(DRIVE_PKCE_KEY, verifier);
                // CSRF koruması: dönüşte aynı state değeri beklenir (RFC 9700).
                const oauthState = _b64url(crypto.getRandomValues(new Uint8Array(16)));
                localStorage.setItem(DRIVE_OAUTH_STATE_KEY, oauthState);
                const qs = new URLSearchParams({
                    client_id: DRIVE_OAUTH.clientId,
                    redirect_uri: DRIVE_OAUTH.redirectUri,
                    response_type: 'code',
                    scope: DRIVE_OAUTH.scope,
                    code_challenge: challenge,
                    code_challenge_method: 'S256',
                    state: oauthState,
                    access_type: 'offline',
                    prompt: 'consent select_account'
                }).toString();
                const { Browser } = (window.Capacitor && window.Capacitor.Plugins) || {};
                if (!Browser) return showToast('Tarayıcı bileşeni bulunamadı');
                await Browser.open({ url: DRIVE_OAUTH.authUrl + '?' + qs });
            } catch (e) {
                showToast('Bağlama ekranı açılamadı: ' + (e && e.message ? e.message : 'bilinmeyen hata'));
            }
        }

        // Gizlilik Politikası — Google Docs üzerinde yayınlanır (Play Console'daki URL ile aynı).
        // Uygulama içinde harici tarayıcıda açılır; web'de window.open fallback'i kullanılır.
        const PRIVACY_POLICY_URL = 'https://docs.google.com/document/d/e/2PACX-1vTec80heiteSyLPH82AjRkFE616UYrXGBfGUGle0U1107GboaW7HxQC9YUW33PBa3ogpYICBRN8UETh/pub';
        async function openPrivacyPolicy() {
            if (window.__ZIKIRMATIK_IS_TV__ && typeof window.openTvPrivacyModal === 'function') {
                window.openTvPrivacyModal();
                return;
            }
            try {
                const { Browser } = (window.Capacitor && window.Capacitor.Plugins) || {};
                if (Browser) {
                    await Browser.open({ url: PRIVACY_POLICY_URL });
                    return;
                }
            } catch (e) {
                window.__debugWarn && window.__debugWarn('Tarayıcı bileşeni ile açılamadı, fallback kullanılıyor.', e);
            }
            window.open(PRIVACY_POLICY_URL, '_blank', 'noopener');
        }

        // Kullanım Koşulları — uygulama içinde, seçili uygulama diline göre (14 dil) çevrimdışı gösterilir.
        function renderTermsModal() {
            const body = document.getElementById('termsModalBody');
            if (!body) return;
            const trFn = typeof window.t === 'function' ? window.t : (k => k);
            const docData = trFn('terms_doc');
            body.textContent = '';

            const meta = document.createElement('div');
            meta.className = 'terms-meta';
            ['terms_meta_updated', 'terms_meta_developer', 'terms_meta_app', 'terms_meta_contact'].forEach(function (k) {
                const val = trFn(k);
                if (!val || val === k) return;
                const line = document.createElement('div');
                if (k === 'terms_meta_contact' && String(val).indexOf('garipzeka@gmail.com') !== -1) {
                    const parts = String(val).split('garipzeka@gmail.com');
                    line.appendChild(document.createTextNode(parts[0]));
                    const a = document.createElement('a');
                    a.href = 'mailto:garipzeka@gmail.com';
                    a.textContent = 'garipzeka@gmail.com';
                    a.className = 'terms-mail-link';
                    line.appendChild(a);
                    if (parts[1]) line.appendChild(document.createTextNode(parts[1]));
                } else {
                    line.textContent = val;
                }
                meta.appendChild(line);
            });
            body.appendChild(meta);

            if (docData && typeof docData === 'object') {
                if (docData.intro) {
                    const introEl = document.createElement('p');
                    introEl.className = 'terms-intro';
                    introEl.textContent = docData.intro;
                    body.appendChild(introEl);
                }
                if (Array.isArray(docData.sections)) {
                    docData.sections.forEach(function (sec) {
                        if (!sec || typeof sec !== 'object') return;
                        const box = document.createElement('section');
                        box.className = 'terms-section';
                        if (sec.title) {
                            const h4 = document.createElement('h4');
                            h4.textContent = sec.title;
                            box.appendChild(h4);
                        }
                        if (Array.isArray(sec.paragraphs)) {
                            sec.paragraphs.forEach(function (pText) {
                                if (!pText) return;
                                const p = document.createElement('p');
                                p.textContent = pText;
                                box.appendChild(p);
                            });
                        }
                        body.appendChild(box);
                    });
                }
            }
        }

        function openTermsModal() {
            const modal = document.getElementById('termsModal');
            if (!modal) return;
            renderTermsModal();
            modal.style.display = 'flex';
            const body = document.getElementById('termsModalBody');
            if (body) body.scrollTop = 0;
            if (window.I18N && window.I18N.currentLang && window.I18N.currentLang !== 'tr' && typeof window.I18N.loadLanguage === 'function') {
                window.I18N.loadLanguage(window.I18N.currentLang).then(function () {
                    const m = document.getElementById('termsModal');
                    if (m && m.style.display === 'flex') renderTermsModal();
                });
            }
            if (window.__ZIKIRMATIK_IS_TV__ && window.ZikirmatikTV && typeof window.ZikirmatikTV.focusActiveScope === 'function') {
                window.ZikirmatikTV.focusActiveScope();
            }
        }

        function closeTermsModal() {
            const modal = document.getElementById('termsModal');
            if (modal) modal.style.display = 'none';
            if (window.__ZIKIRMATIK_IS_TV__ && window.ZikirmatikTV && typeof window.ZikirmatikTV.focusActiveScope === 'function') {
                window.ZikirmatikTV.focusActiveScope();
            }
        }

        // Google'dan dönen yönlendirmeyi yakala (sıcak başlangıç + soğuk başlangıç)
        async function handleDriveRedirect(url) {
            try {
                if (!url || !String(url).startsWith('com.googleusercontent.apps.')) return;
                try { const { Browser } = window.Capacitor.Plugins || {}; if (Browser) await Browser.close(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                const u = new URL(String(url));
                const err = u.searchParams.get('error');
                const code = u.searchParams.get('code');
                const verifier = localStorage.getItem(DRIVE_PKCE_KEY) || '';
                localStorage.removeItem(DRIVE_PKCE_KEY);
                const expectedState = localStorage.getItem(DRIVE_OAUTH_STATE_KEY) || '';
                localStorage.removeItem(DRIVE_OAUTH_STATE_KEY);
                if (err) return showToast('Drive bağlantısı iptal edildi.');
                if (!expectedState || u.searchParams.get('state') !== expectedState) {
                    return showToast('Drive bağlantısı doğrulanamadı, lütfen yeniden deneyin.');
                }
                if (!code || !verifier) return;
                const res = await _driveFetch(DRIVE_OAUTH.tokenUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                        client_id: DRIVE_OAUTH.clientId,
                        code: code,
                        code_verifier: verifier,
                        redirect_uri: DRIVE_OAUTH.redirectUri,
                        grant_type: 'authorization_code'
                    }).toString()
                });
                const data = await res.json();
                if (!res.ok || !data.access_token || !data.refresh_token) {
                    window.__debugWarn && window.__debugWarn('Drive token hatası', data);
                    return showToast('Drive bağlantısı kurulamadı: ' + (data.error || 'bilinmeyen hata'));
                }
                await driveGirisTamamla(data);
            } catch (e) {
                driveGirisHatasi(e);
            }
        }
        function driveGirisHatasi(e) {
            window.__debugWarn && window.__debugWarn('Drive redirect hatası', e);
            const msg = 'Drive bağlantısı tamamlanamadı:\n\n' + (e && e.message ? e.message : 'bilinmeyen hata');
            try { alert(msg); } catch (_) { showToast(msg, 10000); }
        }
        // Google'dan gelen belirteçle oturumu açar (telefonda yönlendirme, TV'de cihazdaki hesap sonrası).
        async function driveGirisTamamla(data) {
            try {
                if (data.scope && !data.scope.includes('drive')) {
                    showToast('⚠️ Google Drive izni onaylanmadı! Lütfen giriş yaparken "Google Drive" kutucuğunu işaretleyin.', 7000);
                    state.driveRefreshToken = '';
                    state.driveAccountEmail = '';
                    state.driveLastSyncDate = 0;
                    state.driveLastBackupDate = 0;
                    _driveAccessToken = '';
                    currentUser = 'guest_user';
                    currentEmail = '';
                    save(true);
                    if (typeof updateTopMenuAccount === 'function') updateTopMenuAccount();
                    return;
                }
                state.driveRefreshToken = data.refresh_token;
                _driveAccessToken = data.access_token;
                _driveTokenExpiresAt = Date.now() + (Number(data.expires_in) || 3600) * 1000;
                // Bağlanan hesabın e-postası ve kullanıcı kimliği (Tek Giriş - Tek Hesap Akışı)
                let userSub = '';
                let userEmail = '';
                try {
                    const payload = data.profil || JSON.parse(decodeURIComponent(escape(atob((data.id_token || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))));
                    if (payload.email) {
                        state.driveAccountEmail = payload.email;
                        userEmail = payload.email;
                    }
                    if (payload.sub) {
                        userSub = payload.sub;
                    }
                } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

                // Kullanıcı oturumunu doğrudan Drive girişinden aç (Artık ikinci kez giriş sormaz!)
                currentUser = userSub || userEmail || 'google_user';
                currentEmail = userEmail || state.driveAccountEmail || 'Google Kullanıcısı';
                try { localStorage.removeItem('isGuestMode'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }

                // Önce kimlik bilgisini yerel depoya yaz; yedek/eşitleme modunu
                // buluttan gelecek ayarları ezmeden koru (bulutta ayar yoksa varsayılan kalır).
                _driveSyncReady = false;
                saveAppSettingsToPhone();
                try { saveSettingsToNativeStorage(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                try { saveToLocal(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                renderDriveStatus();
                if (typeof setDriveConnState === 'function') setDriveConnState('ok');
                if (typeof updateTopMenuAccount === 'function') updateTopMenuAccount();
                showToast('Google ile Giriş Yapıldı ve Drive Bağlandı ✔');
                startAppWithFullscreen();

                // Kişisel dualar ve otomatik eşitleme/yedekleme doğrudan başlar
                setTimeout(() => {
                    fetchPrivatePrayersFromDrive().catch(() => { });
                    if (typeof refreshUserAudioDriveIndex === 'function') refreshUserAudioDriveIndex().catch(() => { });
                }, 500);
                await startDriveSync();
                if (_driveSyncReady) {
                    if (!state.driveBackupMode) state.driveBackupMode = 'daily';
                    if (!state.autoBackupMode) state.autoBackupMode = 'daily';
                    try { await checkAndRunDriveBackup(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
                try { await checkAndRunAutoBackup(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            } catch (e) {
                driveGirisHatasi(e);
            }
        }

        async function getDriveAccessToken() {
            if (_driveAccessToken && Date.now() < _driveTokenExpiresAt - 60000) return _driveAccessToken;
            if (!state.driveRefreshToken) throw new Error('Drive bağlı değil');
            if (state.driveRefreshToken === DRIVE_TV_ISARET) {
                if (!tvGoogleVar()) throw new Error('Drive bağlı değil');
                _driveAccessToken = await tvGoogleAnahtari(false);
                _driveTokenExpiresAt = Date.now() + 10 * 60000; // Google Play hizmetleri geçerli anahtarı kendisi tutar
                return _driveAccessToken;
            }
            const res = await _driveFetch(DRIVE_OAUTH.tokenUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    client_id: DRIVE_OAUTH.clientId,
                    refresh_token: state.driveRefreshToken,
                    grant_type: 'refresh_token'
                }).toString()
            });
            const data = await res.json();
            if (!res.ok || !data.access_token) throw new Error(data.error || 'token yenilenemedi');
            _driveAccessToken = data.access_token;
            _driveTokenExpiresAt = Date.now() + (Number(data.expires_in) || 3600) * 1000;
            return _driveAccessToken;
        }

        // Zaman aşımı korumalı fetch: yavaş/kopuk ağda istek sonsuza kadar askıda kalmaz.
        async function _driveFetch(url, opts) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 20000);
            try {
                return await fetch(url, { ...(opts || {}), cache: 'no-store', signal: ctrl.signal });
            } catch (e) {
                if (e && e.name === 'AbortError') throw new Error('zaman aşımı (ağ çok yavaş)');
                throw e;
            } finally {
                clearTimeout(timer);
            }
        }

        async function _driveFindFileId(token, fileName) {
            const q = "name='" + fileName + "'";
            const res = await _driveFetch('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name)&q=' + encodeURIComponent(q), {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) {
                let detail = '';
                try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive erişim hatası (' + res.status + ')' + (detail ? ' — ' + detail : ''));
            }
            const data = await res.json();
            return (data.files && data.files[0] && data.files[0].id) || '';
        }

        async function driveUploadJson(fileName, jsonStr) {
            const token = await getDriveAccessToken();
            const fileId = await _driveFindFileId(token, fileName);
            if (fileId) {
                // Mevcut dosyanın İÇERİĞİNİ güncelle (üst klasör korunur)
                const res = await _driveFetch('https://www.googleapis.com/upload/drive/v3/files/' + fileId + '?uploadType=media', {
                    method: 'PATCH',
                    headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                    body: jsonStr
                });
                if (!res.ok) {
                    let detail = '';
                    try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    throw new Error('Drive yükleme hatası (' + res.status + ')' + (detail ? ' — ' + detail : ''));
                }
                return true;
            }
            // Yeni dosya: appDataFolder üst klasörüyle OLUŞTURULMALI. Media-only yükleme
            // üst klasörsüz dosya yaratır → appData izni köke yazmayı yasakladığından
            // 403 "insufficient permissions" döner.
            const createRes = await _driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
                method: 'POST',
                headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: fileName, parents: ['appDataFolder'] })
            });
            if (!createRes.ok) {
                let detail = '';
                try { const j = await createRes.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive dosya oluşturma hatası (' + createRes.status + ')' + (detail ? ' — ' + detail : ''));
            }
            const created = await createRes.json();
            const newId = created && created.id;
            if (!newId) throw new Error('Drive dosya kimliği alınamadı');
            const upRes = await _driveFetch('https://www.googleapis.com/upload/drive/v3/files/' + newId + '?uploadType=media', {
                method: 'PATCH',
                headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                body: jsonStr
            });
            if (!upRes.ok) {
                let detail = '';
                try { const j = await upRes.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive yükleme hatası (' + upRes.status + ')' + (detail ? ' — ' + detail : ''));
            }
            return true;
        }

        async function driveDownloadJson(fileName) {
            const token = await getDriveAccessToken();
            const fileId = await _driveFindFileId(token, fileName);
            if (!fileId) return null;
            const res = await _driveFetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media', {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) throw new Error('Drive okuma hatası: ' + res.status);
            return await res.text();
        }

        // ─── Kullanıcı ses kayıtları için Drive appDataFolder ikili (Blob) yardımcıları ───
        // Ses baytları yalnızca kullanıcının gizli Drive klasöründe veya geçici RAM'de yaşar;
        // telefonun kalıcı depolamasına asla yazılmaz.
        const USER_AUDIO_DRIVE_PREFIX = 'zikir_usr_ses_';
        const USER_AUDIO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

        function userAudioSafeKey(itemKey) {
            return String(itemKey || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
        }

        function userAudioExtFromMime(mime) {
            const m = String(mime || '').toLowerCase();
            if (m.includes('webm')) return '.webm';
            if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return '.m4a';
            if (m.includes('ogg')) return '.ogg';
            if (m.includes('wav')) return '.wav';
            return '.mp3';
        }

        async function driveListUserAudioFiles() {
            const token = await getDriveAccessToken();
            const q = "name contains '" + USER_AUDIO_DRIVE_PREFIX + "'";
            const res = await _driveFetch('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=100&fields=' + encodeURIComponent('files(id,name,mimeType,size)') + '&q=' + encodeURIComponent(q), {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) {
                let detail = '';
                try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive ses listeleme hatası (' + res.status + ')' + (detail ? ' — ' + detail : ''));
            }
            const data = await res.json();
            return (data.files || []).filter(f => f && f.name && f.name.indexOf(USER_AUDIO_DRIVE_PREFIX) === 0);
        }

        async function driveUploadBlob(fileName, blob, mimeType) {
            const token = await getDriveAccessToken();
            let fileId = await _driveFindFileId(token, fileName);
            if (!fileId) {
                const createRes = await _driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
                    method: 'POST',
                    headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: fileName, parents: ['appDataFolder'] })
                });
                if (!createRes.ok) {
                    let detail = '';
                    try { const j = await createRes.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    throw new Error('Drive ses dosyası oluşturma hatası (' + createRes.status + ')' + (detail ? ' — ' + detail : ''));
                }
                const created = await createRes.json();
                fileId = created && created.id;
                if (!fileId) throw new Error('Drive dosya kimliği alınamadı');
            }
            const upRes = await _driveFetch('https://www.googleapis.com/upload/drive/v3/files/' + fileId + '?uploadType=media', {
                method: 'PATCH',
                headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': mimeType || (blob && blob.type) || 'application/octet-stream' },
                body: blob
            });
            if (!upRes.ok) {
                let detail = '';
                try { const j = await upRes.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive ses yükleme hatası (' + upRes.status + ')' + (detail ? ' — ' + detail : ''));
            }
            return { fileId, fileName };
        }

        async function driveDownloadBlobById(fileId) {
            const token = await getDriveAccessToken();
            const res = await _driveFetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media', {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) {
                let detail = '';
                try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive ses okuma hatası (' + res.status + ')' + (detail ? ' — ' + detail : ''));
            }
            return await res.blob();
        }

        async function driveDeleteFileById(fileId) {
            return await driveDeleteBackupById(fileId);
        }

        // ─── Sürümlü bulut yedeği: her yedek ayrı dosya, son 10'u korunur ───
        const DRIVE_BACKUP_PREFIX = 'zikirmatik_yedek';
        const DRIVE_BACKUP_KEEP = 10;

        // Protection center. Store only IDs, numeric progress and dates in local recovery points.
        function hasBackupProgress(data) {
            const positive = obj => Object.values(obj || {}).some(n => typeof n === 'object' ? positive(n) : Number(n) > 0);
            return !!data && Array.isArray(data.lists) && (
                data.lists.some(l => l && (positive(l.stats) || positive(l.itemStats) ||
                    (l.items || []).some(i => Number(i.count) > 0 || (i.prayerId && l.id !== 'list_sayac' && l.id !== 'list_default')))) ||
                positive(data.timeStats) || positive(data.listTimeStats) || positive(data.listCompletionStats) ||
                positive(data.kazaDebt?.donePlus) || positive(data.kazaDebt?.debt));
        }

        function recoveryKey() {
            if (driveIsConnected() && !state.driveAccountEmail) throw Error('Account unavailable');
            return 'zikir_recovery_v1_' + (driveIsConnected() ? state.driveAccountEmail : 'guest');
        }
        function recoveryEntries() {
            const key = recoveryKey();
            const stored = JSON.parse(localStorage.getItem(key) || '[]');
            const entries = stored.filter(entry => Date.now() < entry.expires);
            if (entries.length !== stored.length) localStorage.setItem(key, JSON.stringify(entries));
            return entries;
        }
        function protectProgress(reason, listId, previous) {
            try {
                const entries = recoveryEntries();
                const now = Date.now(), day = localTodayStr(new Date(now), 'calendar');
                if (reason === 'daily' && entries.some(e => e.day === day && e.reason === reason)) return true;
                const raw = previous || buildListBackup(true);
                const lists = raw.lists.filter(l => !listId || l.id === listId).map(l => ({
                    id:l.id, active:l.active, items:l.items, stats:l.stats, itemStats:l.itemStats,
                    templateSourceId:l.templateSourceId, progressGen:l.progressGen || 0
                }));
                const data = PhonePrivacy.sanitize({lists, timeStats:listId ? {} : raw.timeStats,
                    listCompletionStats:listId ? {[listId]:raw.listCompletionStats?.[listId] || {}} : raw.listCompletionStats,
                    listTimeStats:listId ? {[listId]:raw.listTimeStats?.[listId] || {}} : raw.listTimeStats});
                if (!hasBackupProgress(data) && reason !== 'list') return true;
                if (listId && !lists.length) throw Error();
                const monthly = reason === 'daily' && !entries.some(e => e.monthly && e.day.slice(0,7) === day.slice(0,7));
                const entry = {at:now,day,reason,monthly,expires:now+(monthly ? 366 : 30)*86400000,data};
                // Keep room for the live statistics. Never discard an unexpired manual recovery point.
                const kept = [entry, ...entries];
                while (JSON.stringify(kept).length > 800000) {
                    let i = kept.length - 1;
                    while (i > 0 && (kept[i].reason !== 'daily' || kept[i].monthly)) i--;
                    if (i <= 0) throw Error();
                    kept.splice(i,1);
                }
                const key = recoveryKey();
                localStorage.setItem(key,JSON.stringify(kept));
                if (recoveryEntries()[0]?.at !== now) throw Error();
                return true;
            } catch (_) {
                if (reason === 'reset' || reason === 'list') showToast('Kurtarma kopyası oluşturulamadı. Silme iptal edildi.',5000);
                else showToast('Otomatik kurtarma kopyası oluşturulamadı.',5000);
                return false;
            }
        }

        function restoreLocalPoint(entry) {
            if (!confirm('Bu kaydı geri yüklemek istiyor musunuz? Mevcut değerler korunur. Silinen liste yeni bir kimlikle eklenir.')) return;
            const data = entry.data;
            if (entry.reason === 'list') {
                const old = data.lists[0];
                const id = 'list_restored_' + entry.at;
                if (state.lists.some(l => l.id === old.id || l.id === id) || (state.deletedListIds || []).includes(id)) {
                    showToast('Liste zaten mevcut.');
                    return;
                }
                const copy = {...old,id,name:'Liste ' + (state.lists.length + 1), userModified:true};
                const map = field => ({[id]:data[field]?.[old.id] || {}});
                applyListBackupData(JSON.stringify({fullSync:true,lists:[copy],listTimeStats:map('listTimeStats'),listCompletionStats:map('listCompletionStats')}));
            } else {
                // Merge only history for the same IDs. Do not replace current list membership or settings.
                const historic = Object.fromEntries(data.lists.map(l => [l.id,l]));
                statsVaultUygula({...data,lists:historic});
                state.pendingAbsoluteImport = true;
                syncActiveListIntoState();
                save(true);
                updateUI();
                closeBackupModal();
                showToast('İstatistikler geri yüklendi.');
            }
        }

        function renderProtectionCenter() {
            const panel = document.getElementById('protectionCenter');
            if (!panel) return;
            const set = (k,v,tone='') => {
                const node = panel.querySelector('[data-status="'+k+'"]');
                if (node) {node.textContent = v; node.dataset.tone=tone;}
            };
            const linked = driveIsConnected();
            set('drive', window.t(linked ? 'menu_linked' : 'menu_unlinked'), linked ? 'good' : '');
            set('sync',linked && state.driveLastSyncDate ? new Date(state.driveLastSyncDate).toLocaleString() : '—');
            let status = '—';
            if (linked) {
                try {
                    const record = driveLocalRecord();
                    status = _driveSyncRunning ? 'Eşitleniyor' :
                        _driveSyncTimer || state.pendingStatsReset || state.pendingAbsoluteImport ||
                        record.uploaded !== JSON.stringify(record.model) || !state.driveLastSyncDate ? 'Bekliyor' : 'Güncel';
                } catch (_) {status='Kontrol edilemedi';}
            }
            set('queue',status,status === 'Güncel' ? 'good' : '');
            try {
                const keys = Object.keys(localStorage).filter(PhonePrivacy.owns);
                const clean = keys.every(k => {
                    const s = localStorage.getItem(k);
                    return JSON.stringify(JSON.parse(s)) === PhonePrivacy.cleanRaw(s);
                });
                set('privacy',!keys.length ? '—' : clean ? 'Kontrol edildi' : 'İnceleme gerekli',clean && keys.length ? 'good' : '');
            } catch (_) {set('privacy','Kontrol edilemedi');}
            const group = panel.querySelector('#recoveryPoints');
            group.replaceChildren();
            try {
                const key = recoveryKey();
                const entries = recoveryEntries();
                for (const entry of entries) {
                    const button = document.createElement('button');
                    button.type='button';
                    button.className='recovery-row';
                    const label = entry.reason === 'list' ? 'Silinen liste' : entry.reason === 'reset' ? 'Sıfırlama öncesi' : entry.reason === 'update' ? 'Güncelleme öncesi' : entry.monthly ? 'Aylık' : 'Günlük';
                    button.textContent = label + ' · ' + new Date(entry.at).toLocaleString();
                    button.addEventListener('click', () => {
                        if (key === recoveryKey() && entry.expires > Date.now()) restoreLocalPoint(entry);
                    });
                    group.appendChild(button);
                }
                if (!entries.length) group.textContent='Henüz kurtarma noktası yok.';
            } catch (_) {group.textContent='Kayıtlar okunamadı.';}
        }

        async function verifyDriveArchive() {
            const panel = document.getElementById('protectionCenter');
            if (!panel) return;
            const button = panel.querySelector('#checkArchive');
            const result = panel.querySelector('[data-status="backup"]');
            if (button.disabled) return;
            if (!driveIsConnected()) {result.textContent='Önce Drive hesabınızı bağlayın.';return;}
            const account = state.driveAccountEmail;
            const valid = () => panel.isConnected && driveIsConnected() && state.driveAccountEmail === account;
            button.disabled=true;
            result.dataset.tone='';
            result.textContent='Kontrol ediliyor…';
            try {
                const list = await _driveListBackups();
                if (!valid()) return;
                if (!list.length) {result.textContent='Yedek yok';return;}
                const raw = await driveDownloadFileById(list[0].id);
                if (!valid()) return;
                const data = JSON.parse(raw);
                if (!hasBackupProgress(data)) throw Error();
                result.textContent = list.length + ' yedek · Son yedek okunabildi';
                result.dataset.tone='good';
            } catch (_) {
                if (valid()) result.textContent='Doğrulanamadı';
            } finally {
                button.disabled=false;
                if (!valid()) result.textContent='—';
            }
        }

        function _driveBackupStampName() {
            const d = new Date();
            const p = n => String(n).padStart(2, '0');
            return DRIVE_BACKUP_PREFIX + '_' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + '.json';
        }

        async function _driveListBackups() {
            const token = await getDriveAccessToken();
            const q = "trashed = false and name contains '" + DRIVE_BACKUP_PREFIX + "'";
            const res = await _driveFetch('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&orderBy=' + encodeURIComponent('createdTime desc') + '&pageSize=50&fields=' + encodeURIComponent('files(id,name,createdTime,size)') + '&q=' + encodeURIComponent(q), {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) {
                let detail = '';
                try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive listeleme hatası (' + res.status + ')' + (detail ? ' — ' + detail : ''));
            }
            const data = await res.json();
            return (data.files || []).filter(f => f.name && f.name.indexOf(DRIVE_BACKUP_PREFIX) === 0);
        }

        async function driveUploadNewBackup(jsonStr) {
            const backup = JSON.parse(jsonStr);
            if (!hasBackupProgress(backup)) throw Error('Boş yedek gönderilmedi.');
            const owner = state.driveAccountEmail;
            const token = await getDriveAccessToken();
            if (!driveIsConnected() || state.driveAccountEmail !== owner) throw Error('Hesap değişti.');
            const name = _driveBackupStampName();
            // 1) Yeni dosyayı gizli klasörde OLUŞTUR (media-only + parents yok → 403 verir)
            const createRes = await _driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
                method: 'POST',
                headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: 'pending_' + name, parents: ['appDataFolder'] })
            });
            if (!createRes.ok) {
                let detail = '';
                try { const j = await createRes.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive dosya oluşturma hatası (' + createRes.status + ')' + (detail ? ' — ' + detail : ''));
            }
            const created = await createRes.json();
            if (!created || !created.id) throw new Error('Drive dosya kimliği alınamadı');
            try {
                // 2) İçeriği yaz
                const upRes = await _driveFetch('https://www.googleapis.com/upload/drive/v3/files/' + created.id + '?uploadType=media', {
                    method: 'PATCH',
                    headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                    body: jsonStr
                });
                if (!upRes.ok) {
                    let detail = '';
                    try { const j = await upRes.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    throw new Error('Drive yükleme hatası (' + upRes.status + ')' + (detail ? ' — ' + detail : ''));
                }
                // Never rotate an archive until the exact content has been read back.
                if (!driveIsConnected() || state.driveAccountEmail !== owner ||
                    await driveDownloadFileById(created.id) !== jsonStr) {
                    throw Error('Yedek doğrulanamadı. Eski yedekler korundu.');
                }
                // Pending uploads stay outside the visible backup list until verified.
                if (state.driveAccountEmail !== owner || !driveIsConnected()) throw Error('Hesap değişti.');
                const published = await _driveFetch('https://www.googleapis.com/drive/v3/files/' + created.id + '?fields=id,name', {
                    method: 'PATCH',
                    headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                    body: JSON.stringify({name})
                });
                if (!published.ok) throw Error('Yedek arşive eklenemedi.');
            } catch (error) {
                // Only the newly created staging object can be discarded on failure.
                try {
                    await _driveFetch('https://www.googleapis.com/drive/v3/files/' + created.id, {
                        method:'DELETE', headers:{'Authorization':'Bearer ' + token}
                    });
                } catch (_) {}
                throw error;
            }
            // 3) Saklama politikası: en yeni DRIVE_BACKUP_KEEP adet timestamped yedek dışındakiler silinir
            try {
                const all = await _driveListBackups();
                if (!all.some(f => f.id === created.id) || state.driveAccountEmail !== owner) return name;
                const stampeds = all.filter(f => f.name !== 'zikirmatik_yedek.json' && Number(f.size) > 0);
                for (const f of stampeds.slice(DRIVE_BACKUP_KEEP)) {
                    if (f.id === created.id || !driveIsConnected() || state.driveAccountEmail !== owner) continue;
                    try {
                        await _driveFetch('https://www.googleapis.com/drive/v3/files/' + f.id, { method: 'DELETE', headers: { 'Authorization': 'Bearer ' + token } });
                    } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            return name;
        }

        async function driveDownloadFileById(fileId) {
            const token = await getDriveAccessToken();
            const res = await _driveFetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media', {
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) {
                let detail = '';
                try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('Drive okuma hatası (' + res.status + ')' + (detail ? ' — ' + detail : ''));
            }
            return await res.text();
        }

        async function driveDeleteBackupById(fileId) {
            const token = await getDriveAccessToken();
            const res = await _driveFetch('https://www.googleapis.com/drive/v3/files/' + fileId, {
                method: 'DELETE',
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok && res.status !== 404) {
                let detail = '';
                try { const j = await res.json(); detail = (j && j.error && j.error.message) || ''; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                throw new Error('silme hatası (' + res.status + ')' + (detail ? ' — ' + detail : ''));
            }
        }

        function _formatDriveBackupSize(size) {
            if (size === undefined || size === null || size === '') return '';
            const bytes = Number(size);
            if (!Number.isFinite(bytes) || bytes < 0) return '';
            if (bytes === 0) return '0 KB';
            if (bytes < 10240) {
                const kb = Math.max(0.1, Math.round((bytes / 1024) * 10) / 10);
                return (Number.isInteger(kb) ? String(kb) : kb.toFixed(1)) + ' KB';
            }
            return Math.round(bytes / 1024) + ' KB';
        }

        // Tüm bulut yedeklerini listeler; her satırda görüntüle/uygula/sil bulunur.
        async function driveManageBackups() {
            if (!driveIsConnected()) return showToast('Önce Google hesabınızı bağlayın.', 4000);
            showToast(window.t ? window.t('toast_listing_backups') : 'Yedekler listeleniyor…', 2500);
            let backups;
            try {
                backups = await _driveListBackups();
            } catch (e) {
                const msg = window.t ? window.t('backups_list_failed', { err: (e && e.message ? e.message : '—') }) : ('Yedekler listelenemedi:\n\n' + (e && e.message ? e.message : 'bilinmeyen hata'));
                try { alert(msg); } catch (_) { showToast(msg, 10000); }
                return;
            }
            if (!backups.length) {
                const msg = window.t ? window.t('no_cloud_backups') : 'Bulutta henüz yedek yok.\n\n"Şimdi Yedekle" ile ilk yedeğinizi alın.';
                try { alert(msg); } catch (_) { showToast(msg, 8000); }
                return;
            }
            const rows = backups.map(b => {
                const when = b.createdTime ? new Date(b.createdTime).toLocaleString(window.I18N ? window.I18N.currentLang : 'tr-TR') : (b.name || '?');
                const kb = _formatDriveBackupSize(b.size);
                return `
                    <div style="display:flex; align-items:center; gap:8px; padding:9px 10px; border:1px solid rgba(255,255,255,0.08); border-radius:12px; margin-bottom:8px; background:rgba(255,255,255,0.03);">
                        <div style="flex:1; min-width:0;">
                            <div style="font-size:0.82rem; font-weight:700; color:var(--text);">${escapeHtml(when)}</div>
                            <div style="display:flex; align-items:center; gap:6px; margin-top:2px;">
                                <span style="flex:1; min-width:0; font-size:0.68rem; opacity:0.6; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(b.name || '')}</span>
                                ${kb ? `<span style="flex-shrink:0; font-size:0.68rem; font-weight:700; color:var(--text); opacity:0.85; background:rgba(128,128,128,0.16); border:1px solid rgba(128,128,128,0.25); padding:1px 6px; border-radius:6px; white-space:nowrap;">${escapeHtml(kb)}</span>` : ''}
                            </div>
                        </div>
                        <button style="display:flex; align-items:center; justify-content:center; flex-shrink:0; width:auto; margin:0; padding:7px 12px; border-radius:10px; border:1px solid rgba(59,130,246,0.5); background:#3b82f6; color:#fff; font-size:0.85rem; cursor:pointer;" data-act="view" data-id="${escapeHtml(b.id || '')}">👁</button>
                        <button style="display:flex; align-items:center; justify-content:center; flex-shrink:0; width:auto; margin:0; padding:7px 12px; border-radius:10px; border:1px solid rgba(231,76,60,0.4); background:rgba(231,76,60,0.12); color:#e74c3c; font-size:0.85rem; cursor:pointer;" data-act="del" data-id="${escapeHtml(b.id || '')}"><span class="delete-symbol" aria-hidden="true">−</span></button>
                    </div>`;
            }).join('');
            const modal = document.createElement('div');
            modal.className = 'auth-overlay';
            modal.style.display = 'flex';
            modal.style.zIndex = '9999';
            modal.innerHTML = `
                <div class="auth-container" style="text-align:left; padding:20px; max-width:400px; width:94%; max-height:82vh; overflow-y:auto;">
                    <h2 style="font-size:1.1rem; margin-bottom:4px; color:var(--text); font-weight:800;">${window.t ? window.t('cloud_backups_title') : '📋 Bulut Yedekleri'}</h2>
                    <p style="color:var(--muted); font-size:0.75rem; margin:0 0 12px 0; line-height:1.5;">${window.t ? window.t('cloud_backups_hint', { n: DRIVE_BACKUP_KEEP }) : '👁 ile önce görüntüleyip sonra uygulayabilirsiniz. En yeni ' + DRIVE_BACKUP_KEEP + ' yedek otomatik korunur.'}</p>
                    ${rows}
                    <button class="auth-btn btn-guest" style="width:100%; padding:10px; margin-top:4px;" id="driveManageCloseBtn">${window.t ? window.t('btn_close') : 'Kapat'}</button>
                </div>`;
            document.body.appendChild(modal);
            modal.querySelector('#driveManageCloseBtn').addEventListener('click', () => modal.remove());
            modal.querySelectorAll('button[data-act]').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const id = btn.getAttribute('data-id') || '';
                    if (btn.getAttribute('data-act') === 'view') {
                        try {
                            showToast(window.t ? window.t('toast_reading_backup') : 'Yedek okunuyor…', 2500);
                            const raw = await driveDownloadFileById(id);
                            modal.remove();
                            drivePreviewBackup(raw);
                        } catch (e) {
                            const msg = window.t ? window.t('backup_read_failed', { err: (e && e.message ? e.message : '—') }) : ('Yedek okunamadı:\n\n' + (e && e.message ? e.message : 'bilinmeyen hata'));
                            try { alert(msg); } catch (_) { showToast(msg, 10000); }
                        }
                    } else {
                        if (!confirm(window.t ? window.t('confirm_delete_cloud_backup') : 'Bu bulut yedeği silinsin mi?')) return;
                        try {
                            await driveDeleteBackupById(id);
                            showToast(window.t ? window.t('toast_backup_deleted') : 'Yedek silindi −', 3000);
                            btn.closest('div[style*="border"]').remove();
                        } catch (e) {
                            const msg = window.t ? window.t('delete_failed', { err: (e && e.message ? e.message : '—') }) : ('Silinemedi:\n\n' + (e && e.message ? e.message : 'bilinmeyen hata'));
                            try { alert(msg); } catch (_) { showToast(msg, 8000); }
                        }
                    }
                });
            });
        }

        async function driveBackupNow() {
            try {
                if (!driveIsConnected()) return showToast(window.t ? window.t('connect_first_toast') : 'Önce Google hesabınızı bağlayın.', 4000);
                showToast(window.t ? window.t('toast_backing_up') : 'Drive\'a yedekleniyor…', 3000);
                const name = await driveUploadNewBackup(JSON.stringify(buildListBackup(true)));
                state.driveLastBackupDate = Date.now();
                save();
                const result = document.querySelector('#protectionCenter [data-status="backup"]');
                if (result) { result.textContent='Yeni yedek doğrulandı'; result.dataset.tone='good'; }
                showToast(window.t ? window.t('toast_cloud_backup_done', { n: name }) : ('Bulut yedeği alındı ✔ (' + name + ')'), 5000);
            } catch (e) {
                window.__debugWarn && window.__debugWarn('Drive yedek hatası', e);
                const msg = window.t ? window.t('backup_failed', { err: (e && e.message ? e.message : '—') }) : ('Drive yedeği alınamadı:\n\n' + (e && e.message ? e.message : 'bilinmeyen hata'));
                try { alert(msg); } catch (_) { showToast(msg, 10000); }
            }
        }

        // Buluttaki yedeği UYGULAMADAN gösterir: özet + istenirse ham içerik.
        // ("Drive'dan Yükle" artık driveManageBackups listesini açar; buradan
        //  istenen sürüm görüntülenip uygulanır.)
        function drivePreviewBackup(raw) {
            let data = null;
            try { data = JSON.parse(raw); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            if (!data || typeof data !== 'object' || !Array.isArray(data.lists)) {
                const msg = window.t ? window.t('preview_unrecognized') : 'Buluttaki yedek okundu ama biçimi tanınmadı.';
                try { alert(msg); } catch (_) { showToast(msg, 6000); }
                return;
            }
            const lists = data.lists;
            const summary = [
                (window.t ? window.t('preview_date_label') : 'Tarih: ') + (data.exportedAt ? new Date(data.exportedAt).toLocaleString(window.I18N ? window.I18N.currentLang : 'tr-TR') : '?'),
                window.t ? window.t('preview_list_count', { n: lists.length }) : ('Liste sayısı: ' + lists.length)
            ]
                .concat(lists.slice(0, 12).map(l => window.t ? window.t('preview_list_line', { name: (l.name || '?'), n: ((l.items && l.items.length) || 0) }) : ('• ' + (l.name || '?') + ' — ' + ((l.items && l.items.length) || 0) + ' dua')))
                .concat(lists.length > 12 ? [window.t ? window.t('preview_more_lists', { n: lists.length - 12 }) : ('• … ve ' + (lists.length - 12) + ' liste daha')] : [])
                .concat(data.timeStats ? [window.t ? window.t('preview_time_stats', { n: Object.keys(data.timeStats).length }) : ('Kronometre kayıtları: ' + Object.keys(data.timeStats).length)] : [])
                .concat([data.settings ? (window.t ? window.t('preview_settings_yes') : 'Ayar yedeği: var') : (window.t ? window.t('preview_settings_no') : 'Ayar yedeği: yok')])
                .concat(((data.settings && (data.settings.reminderSabah || data.settings.reminderAksam)) || data.reminderSabah || data.reminderAksam) ? [(window.t ? window.t('preview_reminder_yes') : 'Hatırlatıcı yedeği: var')] : [])
                .filter(Boolean).join('\n');
            const modal = document.createElement('div');
            modal.className = 'auth-overlay';
            modal.style.display = 'flex';
            modal.style.zIndex = '9999';
            modal.innerHTML = `
                <div class="auth-container" style="text-align:left; padding:20px; max-width:380px; width:92%; max-height:80vh; overflow-y:auto;">
                    <h2 style="font-size:1.1rem; margin-bottom:10px; color:var(--text); font-weight:800;">${window.t ? window.t('preview_title') : '☁️ Bulut Yedeği Önizleme'}</h2>
                    <pre style="white-space:pre-wrap; font-size:0.8rem; line-height:1.5; color:var(--text); opacity:0.92; margin:0 0 10px 0; font-family:inherit;">${escapeHtml(summary)}</pre>
                    <details style="margin-bottom:12px;">
                        <summary style="cursor:pointer; font-size:0.8rem; opacity:0.7;">${window.t ? window.t('preview_show_raw') : 'Ham yedek içeriğini göster'}</summary>
                        <pre style="white-space:pre-wrap; font-size:0.62rem; max-height:180px; overflow:auto; background:rgba(128,128,128,0.12); padding:8px; border-radius:8px; color:var(--text);">${escapeHtml(JSON.stringify(data, null, 2))}</pre>
                    </details>
                    <div style="display:flex; gap:10px; justify-content:center;">
                        <button class="auth-btn btn-guest" style="flex:1; padding:10px; margin:0;" data-on-click="removeAuthOverlay">${window.t ? window.t('btn_close') : 'Kapat'}</button>
                        <button class="auth-btn btn-google" style="flex:1; padding:10px; margin:0;" id="drivePreviewApplyBtn">${window.t ? window.t('btn_apply_backup') : '📥 Uygula'}</button>
                    </div>
                </div>`;
            document.body.appendChild(modal);
            modal.querySelector('#drivePreviewApplyBtn').addEventListener('click', () => {
                modal.remove();
                applyListBackupData(raw);
            });
        }

        async function driveDisconnect() {
            try {
                if (state.driveRefreshToken) {
                    await fetch(DRIVE_OAUTH.revokeUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: 'token=' + encodeURIComponent(state.driveRefreshToken === DRIVE_TV_ISARET ? await getDriveAccessToken() : state.driveRefreshToken)
                    });
                }
            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            _driveSyncReady = false; _driveSyncTracking = false;
            if (typeof stopDuaAudio === 'function') { try { stopDuaAudio(); } catch (_) {} }
            if (typeof clearUserAudioRamCache === 'function') { try { clearUserAudioRamCache(); } catch (_) {} }
            if (typeof updateUI === 'function') { try { updateUI(); } catch (_) {} }
            try { if (state.driveAccountEmail) localStorage.removeItem(driveSyncKey()); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            _driveLocalRecord = null; _driveLocalAccount = '';
            clearTimeout(_driveSyncTimer); _driveSyncTimer = null;
            state.driveRefreshToken = '';
            state.driveAccountEmail = '';
            state.driveLastSyncDate = state.driveLastBackupDate = 0;
            _driveAccessToken = '';
            _driveTokenExpiresAt = 0;
            currentUser = 'guest_user';
            currentEmail = '';
            localStorage.setItem('isGuestMode', 'true');
            _lastNativeSettingsSaveStr = '';
            saveAppSettingsToPhone();
            try { saveSettingsToNativeStorage(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            saveToLocal();
            renderDriveStatus();
            if (typeof updateTopMenuAccount === 'function') updateTopMenuAccount();
            showToast(window.t ? window.t('toast_drive_disconnected') : 'Drive bağlantısı kesildi.');
        }

        function updateDriveBackup() {
            const sel = document.getElementById('driveBackupSelect');
            if (!sel) return;
            if (sel.value !== 'off' && !driveIsConnected()) {
                // Mod seçildi ama hesap bağlı değil: izin ekranını hemen otomatik aç,
                // modu şimdiden kaydet (bağlanınca yedekleme devreye girsin).
                state.driveBackupMode = sel.value;
                save();
                showToast('Google Drive izni isteniyor… (bir kez onaylamanız yeterli)');
                driveStartConnect();
                return;
            }
            state.driveBackupMode = sel.value;
            save();
            showToast(sel.value === 'off' ? (window.t ? window.t('toast_cloud_backup_off') : 'Bulut yedekleme kapalı') : (window.t ? window.t('toast_cloud_backup_on') : 'Bulut yedekleme açık (kendi Drive hesabınız)'));
        }

        // Her cihaz kendi dosyasını yazar. Sayaç artışları cihaz bazında birleştirilir.
        const DRIVE_SYNC_FILE = 'zikirmatik_otomatik_esitleme_v3.json'; // eski yedekten geçiş
        const DRIVE_SYNC_PREFIX = 'zikirmatik_sync_v4_';
        let _driveSyncReady = false, _driveSyncApplying = false, _driveSyncTracking = false;
        let _driveSyncTimer = null, _driveSyncRunning = null;
        let _driveLocalRecord = null, _driveLocalAccount = '';
        function driveSyncKey() { return 'zikir_drive_sync_v4_' + state.driveAccountEmail; }
        function driveDeviceId() {
            let id = localStorage.getItem('zikir_device_id');
            if (!id) { id = crypto.randomUUID(); localStorage.setItem('zikir_device_id', id); }
            return id;
        }
        function driveLocalRecord() {
            if (!_driveLocalRecord || _driveLocalAccount !== state.driveAccountEmail) {
                _driveLocalAccount = state.driveAccountEmail;
                const raw = localStorage.getItem(driveSyncKey());
                _driveLocalRecord = raw ? JSON.parse(raw) : {model: ZikirSync.empty(), observed: null, uploaded: '', initial: true};
            }
            return _driveLocalRecord;
        }
        function captureDriveChanges() {
            const record = driveLocalRecord();
            const current = buildListBackup(true);
            if (state.pendingStatsReset && !record.resetPending) {
                // Sıfırlamanın zamanı korunur: sıfırlamadan SONRA kaydedilen
                // veri (ör. geri yüklenen yedek) eşitlemede silinmez.
                const at = state.pendingStatsResetAt || record.resetAt || new Date().toISOString();
                record.resetAt = at;
                record.model = ZikirSync.reset(record.model, driveDeviceId(), at);
                record.resetPending = true;
            }
            record.model = ZikirSync.capture(record.model, current, record.observed, driveDeviceId(), {absolute: !!state.pendingAbsoluteImport});
            // Geri yüklenen yedek bir kez mutlak olarak işlenir; sonraki
            // ölçümler normal artış kuralına döner.
            if (state.pendingAbsoluteImport) { state.pendingAbsoluteImport = false; }
            if (record.initial && !record.initialRegisters) record.initialRegisters = JSON.parse(JSON.stringify(record.model.registers));
            record.observed = JSON.parse(JSON.stringify(current));
            localStorage.setItem(driveSyncKey(), JSON.stringify(record));
            return record;
        }
        function resetDriveStatistics() {
            state.pendingStatsReset = true;
            state.pendingStatsResetAt = state.pendingStatsResetAt || new Date().toISOString();
            if (!driveIsConnected()) return;
            const record = driveLocalRecord();
            record.resetPending = true;
            record.resetAt = state.pendingStatsResetAt;
            record.model = ZikirSync.reset(record.model, driveDeviceId(), state.pendingStatsResetAt);
            record.observed = JSON.parse(JSON.stringify(buildListBackup(true)));
            localStorage.setItem(driveSyncKey(), JSON.stringify(record));
        }
        function queueDriveSync() {
            if (_driveSyncApplying || !driveIsConnected()) return;
            try { captureDriveChanges(); } catch (error) {
                window.__debugWarn && window.__debugWarn('Eşitleme kuyruğu kaydedilemedi', error); return;
            }
            driveSyncStatus('Telefona kaydedildi • Drive eşitlemesi bekliyor');
            if (!_driveSyncTimer) _driveSyncTimer = setTimeout(() => {
                _driveSyncTimer = null; startDriveSync();
            }, 5000);
        }
        async function driveListSyncFiles() {
            const token = await getDriveAccessToken();
            const files = []; let pageToken = '';
            do {
                const params = new URLSearchParams({spaces: 'appDataFolder', pageSize: '100',
                    fields: 'nextPageToken,files(id,name)', q: "trashed = false and name contains '" + DRIVE_SYNC_PREFIX + "'"});
                if (pageToken) params.set('pageToken', pageToken);
                const response = await _driveFetch('https://www.googleapis.com/drive/v3/files?' + params, {
                    headers: {'Authorization': 'Bearer ' + token}
                });
                if (!response.ok) throw new Error('Cihaz yedekleri okunamadı: ' + response.status);
                const data = await response.json();
                files.push(...(data.files || []).filter(file => file.name.startsWith(DRIVE_SYNC_PREFIX)));
                pageToken = data.nextPageToken || '';
            } while (pageToken);
            return files;
        }
        function driveSyncStatus(message) {
            const el = document.getElementById('driveBackupStatus');
            if (el) el.textContent = message;
            const pending = document.getElementById('protectionCenter')?.querySelector('[data-status="queue"]');
            if (pending) {pending.textContent='Bekliyor';pending.dataset.tone='';}
        }
        async function startDriveSync() {
            if (!driveIsConnected()) return;
            _driveSyncTracking = true;
            if (typeof _userAudioDriveLoaded !== 'undefined' && !_userAudioDriveLoaded && typeof refreshUserAudioDriveIndex === 'function') {
                refreshUserAudioDriveIndex().catch(() => {});
            }
            return runDriveSync();
        }
        async function runDriveSync() {
            if (!driveIsConnected() || _driveSyncApplying) return;
            if (_driveSyncRunning) return _driveSyncRunning;
            _driveSyncRunning = (async () => {
                const account = state.driveAccountEmail, credential = state.driveRefreshToken;
                const stillConnected = () => account === state.driveAccountEmail && credential === state.driveRefreshToken;
                let record = captureDriveChanges();
                const localResetBefore = JSON.stringify((record.model && record.model.reset) || [0, '']);
                let merged = ZikirSync.empty();
                let hasRemote = false;
                const files = await driveListSyncFiles();
                const remoteModels = [];
                for (const file of files) {
                    const raw = await driveDownloadFileById(file.id);
                    if (!stillConnected()) return;
                    const remote = JSON.parse(raw);
                    if (remote.app !== 'Zikirmatik' || !remote.model) throw new Error('Geçersiz cihaz yedeği');
                    remoteModels.push(remote.model);
                }
                // Sıfırlama kaydı taşıyan modelleri önce birleştir ki diğer cihazların
                // sıfırlamadan sonraki (capturedAt >= resetAt) verileri sıradan bağımsız korunsun.
                remoteModels.sort((a, b) => {
                    const ar = (a && a.reset) || [0, ''], br = (b && b.reset) || [0, ''];
                    return (br[0] - ar[0]) || String(br[1]).localeCompare(String(ar[1]));
                });
                for (const rm of remoteModels) {
                    merged = ZikirSync.merge(merged, rm);
                    hasRemote = true;
                }
                const mergedHasReset = Array.isArray(merged.reset) && ((Number(merged.reset[0]) || 0) > 0 || !!merged.reset[1]);
                const mergedHasUserData = Object.keys(merged.counters || {}).length > 0
                    || Object.keys(merged.registers || {}).some(k => k.startsWith('list:') && k !== 'list:list_sayac' && k !== 'list:list_default');
                if ((!files.length || (!mergedHasReset && !mergedHasUserData)) && !_driveSyncReady) {
                    let raw = !files.length ? await driveDownloadJson(DRIVE_SYNC_FILE) : null;
                    if (!raw) {
                        const backups = await _driveListBackups();
                        for (let i = 0; i < Math.min(backups.length, 3); i++) {
                            const candRaw = await driveDownloadFileById(backups[i].id);
                            if (!stillConnected()) return;
                            try {
                                const cand = JSON.parse(candRaw);
                                if (cand && cand.app === 'Zikirmatik' && Array.isArray(cand.lists)) {
                                    const hasContent = cand.lists.some(l => l && ((l.id !== 'list_sayac' && l.id !== 'list_default') || Object.keys(l.stats || {}).length > 0 || (l.items || []).some(it => Number(it.count) > 0)))
                                        || Object.keys(cand.timeStats || {}).length > 0
                                        || Object.keys(cand.listTimeStats || {}).length > 0
                                        || Object.keys(cand.listCompletionStats || {}).length > 0;
                                    raw = candRaw;
                                    if (hasContent) break;
                                }
                            } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                        }
                    }
                    if (!stillConnected()) return;
                    if (raw) {
                        const legacy = JSON.parse(raw);
                        if (legacy.app !== 'Zikirmatik' || !Array.isArray(legacy.lists)) throw new Error('Geçersiz eski yedek');
                        if (!legacy.savedAt && legacy.exportedAt) legacy.savedAt = legacy.exportedAt;
                        // Eski kayıtlar ortak başlangıçtır; boş sync_v4 dosyası varsa
                        // rastgele cihaz kimliği yedekteki ayarları/listeleri ezmemelidir.
                        const legacyModel = ZikirSync.capture(ZikirSync.empty(), legacy, null, 'legacy');
                        if (!mergedHasReset && !mergedHasUserData) {
                            merged = ZikirSync.merge(legacyModel, merged);
                            if (legacyModel.registers && legacyModel.registers.settings && Object.keys(legacyModel.registers.settings.value || {}).length > 0) {
                                merged.registers.settings = { value: JSON.parse(JSON.stringify(legacyModel.registers.settings.value)), stamp: [++merged.clock, 'legacy'] };
                            }
                            if (legacyModel.registers && legacyModel.registers.activeListId && legacyModel.registers.activeListId.value) {
                                merged.registers.activeListId = { value: legacyModel.registers.activeListId.value, stamp: [++merged.clock, 'legacy'] };
                            }
                        } else {
                            merged = ZikirSync.merge(merged, legacyModel);
                        }
                        hasRemote = true;
                    }
                }
                if (!stillConnected()) return;
                record = captureDriveChanges(); // Ağ beklenirken çekilen zikirleri de koru.
                if (record.initial && hasRemote) {
                    merged = ZikirSync.importInitial(merged, record.model, driveDeviceId());
                    Object.entries(record.model.registers).forEach(([key, entry]) => {
                        // İlk girişte bulutta zaten ayar veya aktif liste varsa, açılış
                        // varsayılanları ya da arka plan yenilemesi bunları ezmemelidir.
                        if ((key === 'settings' || key === 'activeListId') && merged.registers[key]) return;
                        if (JSON.stringify(entry) !== JSON.stringify((record.initialRegisters || {})[key])) {
                            merged.registers[key] = {value: entry.value, stamp: [++merged.clock, driveDeviceId()]};
                        }
                    });
                } else merged = ZikirSync.merge(merged, record.model);
                const persistResetDecision = !!record.resetPending;
                if (record.resetPending) {
                    const postResetCounters = record.model.counters;
                    merged = ZikirSync.reset(merged, driveDeviceId(), record.resetAt || record.model.resetAt || new Date().toISOString());
                    merged.counters = postResetCounters;
                    record.resetPending = false; state.pendingStatsReset = false; state.pendingStatsResetAt = '';
                } else if (hasRemote && JSON.stringify(merged.reset || [0, '']) !== localResetBefore) {
                    const mResetAt = Date.parse(merged.resetAt || '') || 0;
                    const mCapAt = Date.parse(merged.capturedAt || '') || 0;
                    if (!mResetAt || mCapAt < mResetAt) {
                        try { if (typeof statsVaultTemizle === 'function') statsVaultTemizle(); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
                    }
                }
                record.initial = false; delete record.initialRegisters;
                const data = ZikirSync.materialize(merged);
                const comparable = value => {
                    const stable = object => Array.isArray(object) ? object.map(stable) : object && typeof object === 'object'
                        ? Object.fromEntries(Object.keys(object).sort().map(key => [key, stable(object[key])])) : object;
                    return JSON.stringify(stable({activeListId: value.activeListId, settings: value.settings || {},
                        lists: [...value.lists].sort((a, b) => a.id.localeCompare(b.id)),
                        deletedListIds: [...(value.deletedListIds || [])].sort(), timeStats: value.timeStats || {},
                        listTimeStats: value.listTimeStats || {}, listCompletionStats: value.listCompletionStats || {},
                        kazaDebt: value.kazaDebt || null}));
                };
                const before = buildListBackup(true);
                record.model = merged;
                if (comparable(before) !== comparable(data)) {
                    _driveSyncApplying = true;
                    try {
                        // Dua metinleri RAM'de kalır; sadece kimlik/sayaç/ayar uygulanır.
                        applyListBackupData(JSON.stringify(data), {silent: true, snapshot: true});
                    } finally { _driveSyncApplying = false; }
                }
                record.observed = JSON.parse(JSON.stringify(buildListBackup(true)));
                localStorage.setItem(driveSyncKey(), JSON.stringify(record));
                if (persistResetDecision) {
                    _driveSyncApplying = true;
                    try { save(true); } finally { _driveSyncApplying = false; }
                }
                _driveSyncReady = true;
                const serialized = JSON.stringify(merged);
                if (record.uploaded !== serialized) {
                    if (!stillConnected()) return;
                    await driveUploadJson(DRIVE_SYNC_PREFIX + driveDeviceId() + '.json', JSON.stringify({app: 'Zikirmatik', model: merged}));
                    if (!stillConnected()) return;
                    record.uploaded = serialized;
                    // Yükleme sırasında yeni değişiklikler kuyrukta kalır.
                    localStorage.setItem(driveSyncKey(), JSON.stringify(record));
                }
                state.driveLastSyncDate = Date.now();
                saveAppSettingsToPhone();
                renderDriveStatus();
                if (typeof setDriveConnState === 'function') setDriveConnState('ok');
                if (typeof updateTopMenuAccount === 'function') updateTopMenuAccount();
                if (typeof updateUI === 'function') updateUI();
            })().catch(error => {
                window.__debugWarn && window.__debugWarn('Drive eşitlemesi bekliyor; yerel kayıtlar korundu.', error);
                driveSyncStatus('Drive eşitlemesi bekliyor: ' + error.message);
            }).finally(() => {
                _driveSyncRunning = null;
                if (typeof renderProtectionCenter === 'function' && document.getElementById('backupModal')?.style.display === 'flex') renderProtectionCenter();
            });
            return _driveSyncRunning;
        }
        window.addEventListener('online', () => {
            startDriveSync();
            // "İnternete bağlanınca kaydedilecek" sözü tutulsun: bekleyen kişisel dua yazmasını dene.
            if (typeof _drivePrivDirty !== 'undefined' && _drivePrivDirty) drivePushPrivatePrayers().catch(() => {});
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') startDriveSync();
        });
        setInterval(() => {
            if (driveIsConnected() && document.visibilityState !== 'hidden') startDriveSync();
        }, 60000);

        async function checkAndRunDriveBackup() {
            try {
                if (!state.driveBackupMode || state.driveBackupMode === 'off') return;
                if (!state.driveRefreshToken) return;
                const ms = { daily: 86400000, weekly: 604800000 }[state.driveBackupMode];
                if (!ms) return;
                const now = Date.now();
                if ((now - (Number(state.driveLastBackupDate) || 0)) < ms) return;
                await driveUploadNewBackup(JSON.stringify(buildListBackup(true)));
                state.driveLastBackupDate = now;
                save();
                window.__debugLog && window.__debugLog('Drive otomatik yedeği alındı.');
            } catch (e) {
                window.__debugWarn && window.__debugWarn('Drive otomatik yedek hatası', e);
            }
        }

        const initApp = async () => {
            const overlay = document.getElementById("authOverlay");
            if (overlay) {
                overlay.style.opacity = "0";
                overlay.style.display = "none";
            }
            clearLocalStateCache();
            await restoreProgressFromNativeStorage();
            await restoreSettingsFromNativeStorage();
            // Capture the previous installation's progress before startup rebuilds lists or synchronizes.
            const previousProgress = loadProgressFromPhone();
            const installedBuild = document.getElementById('appVersionDisplay')?.textContent.match(/\((\d+)\)/)?.[1];
            if (window.I18N) window.I18N.init(state.language);
            initDragReorder();
            await feedbackResimDosyalariniTemizle();
            await load();
            try {
                const versionKey = 'zikir_protected_build';
                if (installedBuild && localStorage.getItem(versionKey) !== installedBuild) {
                    if (!previousProgress || protectProgress('update', null, previousProgress)) localStorage.setItem(versionKey, installedBuild);
                }
            } catch (_) { showToast('Sürüm kaydı denetlenemedi.'); }
            await startDriveSync();
            protectProgress('daily');
            startNativeAutoSaveInterval();
            setTimeout(() => { checkAndRunAutoBackup(); checkAndRunDriveBackup(); }, 2000);
            // Zikir hatırlatıcıları: bugünün durumu yeniden değerlendirilir
            // (tamamlanan listelerin bildirimi iptal edilir, eksikler planlanır)
            hatirlaticilariGuncelle(true);
            // Drive bağlantı göstergesi: periyodik arka plan kontrolü
            scheduleDriveConnChecks();
            initAppVersion();
        };
        async function initAppVersion() {
            try {
                const { App } = (window.Capacitor && window.Capacitor.Plugins) || {};
                if (App && typeof App.getInfo === 'function') {
                    const info = await App.getInfo();
                    if (info && info.version) {
                        const el = document.getElementById('appVersionDisplay');
                        if (el) {
                            const buildTxt = info.build ? ` (${info.build})` : '';
                            el.textContent = `Zikirmatik Sürüm ${info.version}${buildTxt} — Güncel`;
                        }
                    }
                }
            } catch (e) {
                window.__debugWarn && window.__debugWarn('App.getInfo alınamadı:', e);
            }
        }
        // DOMContentLoaded beklemiyoruz: modül betikleri internet yavaşken
        // DOMContentLoaded olayını geciktirip uygulamayı kilitleyebiliyor.
        // Bu script body'nin en altında olduğu için DOM zaten hazır.
        initApp();

        // ─── EĞİM İLE OTOMATİK KAYDIRMA (Tilt-to-Scroll) ───────────────────
        (function initTiltScroll() {
            let tiltEnabled = false;
            let tiltAnimFrame = null;
            let currentBeta = null;
            let betaRef = null;          // telefon açık tutulduğundaki referans açı (kalibrasyon)
            const TILT_DEAD_ZONE = 3;    // ±3° serbest bölge
            const TILT_MAX_ANGLE = 20;   // bu açıda maksimum hız
            const SCROLL_SPEED_MAX = 10;
            const SCROLL_SPEED_MIN = 0.8;

            // Kaydırılacak aktif elementi bul
            function getScrollTarget() {
                const previewModal = document.getElementById('listPreviewModal');
                if (previewModal && previewModal.style.display === 'flex') {
                    return document.getElementById('listPreviewContent');
                }
                return document.querySelector('.dua-scroll-wrapper') || null;
            }

            // Eğim döngüsü (her frame)
            function tiltLoop() {
                if (!tiltEnabled) return;
                const target = getScrollTarget();
                if (target && currentBeta !== null && betaRef !== null) {
                    // Referans açıdan sapma: pozitif = öne eğildi = aşağı kaydır
                    const tiltAngle = currentBeta - betaRef;
                    if (Math.abs(tiltAngle) >= TILT_DEAD_ZONE) {
                        const clamped = Math.max(-TILT_MAX_ANGLE, Math.min(TILT_MAX_ANGLE, tiltAngle));
                        const ratio = (Math.abs(clamped) - TILT_DEAD_ZONE) / (TILT_MAX_ANGLE - TILT_DEAD_ZONE);
                        const speed = SCROLL_SPEED_MIN + ratio * (SCROLL_SPEED_MAX - SCROLL_SPEED_MIN);
                        target.scrollTop += (clamped > 0 ? 1 : -1) * speed;
                    }
                }
                tiltAnimFrame = requestAnimationFrame(tiltLoop);
            }

            function onOrientation(e) {
                currentBeta = e.beta;
                // İlk okumada referans açıyı kaydet (kalibrasyon)
                if (betaRef === null && e.beta !== null) {
                    betaRef = e.beta;
                    showToast('📱 Kalibrasyon tamam – eğin!', 1500);
                }
            }
            
            function updateTiltBtn(on) {
                const btn = document.getElementById('tiltScrollBtn');
                if (!btn) return;
                btn.style.color = on ? '#10b981' : '';
                btn.style.borderColor = on ? 'rgba(16,185,129,0.6)' : '';
                btn.style.background = on ? 'rgba(16,185,129,0.15)' : '';
            }

            function enableTilt() {
                if (tiltEnabled) return;
                tiltEnabled = true;
                betaRef = null; // her açılışta yeniden kalibre et
                currentBeta = null;
                window.addEventListener('deviceorientation', onOrientation, { passive: true });
                tiltAnimFrame = requestAnimationFrame(tiltLoop);
                showTiltIndicator(true);
                updateTiltBtn(true);
            }

            function disableTilt() {
                if (!tiltEnabled) return;
                tiltEnabled = false;
                window.removeEventListener('deviceorientation', onOrientation);
                if (tiltAnimFrame) { cancelAnimationFrame(tiltAnimFrame); tiltAnimFrame = null; }
                showTiltIndicator(false);
                updateTiltBtn(false);
            }

            // Yüzen badge göstergesi
            function showTiltIndicator(_on) { /* badge kaldırıldı – buton rengi yeterli */ }

            // iOS izin diyaloğu (Android'de doğrudan açılır)
            async function requestAndEnable() {
                if (typeof DeviceOrientationEvent !== 'undefined' &&
                    typeof DeviceOrientationEvent.requestPermission === 'function') {
                    try {
                        const perm = await DeviceOrientationEvent.requestPermission();
                        if (perm === 'granted') enableTilt();
                        else showToast('Hareket izni verilmedi');
                    } catch (_) { showToast('İzin alınamadı'); }
                } else {
                    enableTilt();
                }
            }

            // ── Buton ile aç/kapat ──
            window.toggleTiltScroll = function () {
                if (tiltEnabled) {
                    disableTilt();
                    showToast(window.t ? window.t('toast_tilt_scroll_off') : 'Eğim kaydırma kapatıldı');
                } else {
                    requestAndEnable();
                    showToast(window.t ? window.t('toast_tilt_scroll_on') : 'Eğim kaydırma açılıyor...');
                }
            };

            // Modal kapanınca durdur
            const origClose = window.closeListPreview;
            window.closeListPreview = function () {
                disableTilt();
                if (origClose) origClose.apply(this, arguments);
            };

            // Arka plana geçince durdur
            document.addEventListener('visibilitychange', () => {
                if (document.hidden && tiltEnabled) disableTilt();
            });

            window.__debugLog && window.__debugLog('[TiltScroll] Hazır – dua alanına çift dokun.');
        })();
        // ─────────────────────────────────────────────────────────────────────
        // ─────────────────────────────────────────────────────────────────────
        // İLK AÇILIŞ TANITIMI (INTRO) — slayt geçişleri, noktalar, swipe/klavye
        // ─────────────────────────────────────────────────────────────────────
        const INTRO_SEEN_KEY = 'zm_intro_seen_v4';
        let _introIdx = 0;

        function _introSlideEls() {
            return Array.prototype.slice.call(document.querySelectorAll('#introSlides .intro-slide'));
        }

        function renderIntroDots() {
            const wrap = document.getElementById('introDots');
            if (!wrap) return;
            const slides = _introSlideEls();
            wrap.innerHTML = '';
            slides.forEach(function (_, i) {
                const d = document.createElement('button');
                d.className = 'intro-dot' + (i === _introIdx ? ' active' : '');
                d.setAttribute('aria-label', (i + 1) + '. tanıtım sayfası');
                d.onclick = function () { goToIntroSlide(i); };
                wrap.appendChild(d);
            });
        }

        function goToIntroSlide(i) {
            const slides = _introSlideEls();
            if (!slides.length) return;
            _introIdx = Math.max(0, Math.min(i, slides.length - 1));
            const cur = slides[_introIdx];
            slides.forEach(function (s, k) { s.classList.toggle('active', k === _introIdx); });
            renderIntroDots();
            const counter = document.getElementById('introCounter');
            if (counter) counter.textContent = (_introIdx + 1) + ' / ' + slides.length;
            const prevBtn = document.getElementById('introPrevBtn');
            if (prevBtn) prevBtn.style.visibility = _introIdx === 0 ? 'hidden' : 'visible';
            const nextBtn = document.getElementById('introNextBtn');
            if (nextBtn) {
                const isLast = _introIdx === slides.length - 1;
                nextBtn.textContent = isLast ? (window.t ? window.t('intro_start') : '🕌 Başla') : (window.t ? window.t('intro_next') : 'Devam Et');
            }
            const fill = document.getElementById('introProgressFill');
            if (fill) {
                fill.style.width = ((_introIdx + 1) / slides.length * 100) + '%';
                const sa = cur && cur.style.getPropertyValue('--sa');
                if (sa) fill.style.background = sa;
            }
        }

        function introNext() {
            const slides = _introSlideEls();
            if (_introIdx >= slides.length - 1) { closeIntro(); return; }
            goToIntroSlide(_introIdx + 1);
        }

        function introPrev() { goToIntroSlide(_introIdx - 1); }

        function showIntroOverlay() {
            const ov = document.getElementById('introOverlay');
            if (!ov) return;
            if (window.I18N) window.I18N.updateIntroSlides();
            goToIntroSlide(0);
            ov.style.display = 'flex';
        }

        function closeIntro() {
            const ov = document.getElementById('introOverlay');
            if (ov) ov.style.display = 'none';
            try { localStorage.setItem(INTRO_SEEN_KEY, '1'); } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
        }

        function showIntroFromMenu() { showIntroOverlay(); }

        function maybeShowIntroFirstLaunch() {
            let seen = false;
            try { seen = localStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch (_) { if (typeof window !== 'undefined' && window.__debugCatch) window.__debugCatch(_); }
            // Tanıtım turu telefon özelliklerini anlatır; TV doğrudan sûre öğrenme ekranıyla açılır.
            if (!seen && !window.__ZIKIRMATIK_IS_TV__) setTimeout(showIntroOverlay, 350);
        }

        // Tanıtım açıkken yatay kaydırma (swipe) ve ok tuşları desteği
        (function () {
            const ov = document.getElementById('introOverlay');
            if (!ov) return;
            let sx = 0, sy = 0, tracking = false;
            ov.addEventListener('touchstart', function (e) {
                if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true; }
            }, { passive: true });
            ov.addEventListener('touchend', function (e) {
                if (!tracking) return;
                tracking = false;
                const t = e.changedTouches && e.changedTouches[0];
                if (!t) return;
                const dx = t.clientX - sx, dy = t.clientY - sy;
                if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                    if (dx < 0) introNext(); else introPrev();
                }
            }, { passive: true });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') {
                    const termsMod = document.getElementById('termsModal');
                    if (termsMod && termsMod.style.display === 'flex') { closeTermsModal(); return; }
                }
                if (!ov || ov.style.display !== 'flex') return;
                if (e.key === 'ArrowRight') introNext();
                else if (e.key === 'ArrowLeft') introPrev();
                else if (e.key === 'Escape') closeIntro();
            });
        })();

