/* Offline statistics merge. Each installation writes its own Drive document. */
(function (root) {
    'use strict';
    const copy = value => JSON.parse(JSON.stringify(value));
    const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const stampCompare = (a = [0, ''], b = [0, '']) => a[0] - b[0] || String(a[1]).localeCompare(String(b[1]));
    const safe = key => !['__proto__', 'prototype', 'constructor'].includes(key);
    function empty() { return {version: 1, clock: 0, reset: [0, ''], resetAt: '', capturedAt: '', counters: {}, registers: {}, deleted: []}; }
    function numbers(data) {
        const out = {};
        function walk(value, path) {
            if (!value || typeof value !== 'object') return;
            Object.keys(value).filter(safe).forEach(key => {
                const next = path.concat(key), v = value[key];
                if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[JSON.stringify(next)] = v;
                else if (v && typeof v === 'object') walk(v, next);
            });
        }
        (data.lists || []).forEach(list => {
            walk(list.stats, ['lists', list.id, 'stats']);
            walk(list.itemStats, ['lists', list.id, 'itemStats']);
        });
        ['timeStats', 'listTimeStats', 'listCompletionStats'].forEach(key => walk(data[key], [key]));
        // Kaza namazı takibi: yalnızca artırmalı sayaçlar sayılır. Sayaçlar
        // nesil (gen) bazlıdır: "sıfırla" işlemi registerdaki gen'i artırır,
        // eski nesil sayaçları geçersiz kılar; borç (debt) ve kurulum (setup)
        // register olarak taşınır.
        if (data.kazaDebt) {
            walk(data.kazaDebt.donePlus, ['kazaDebt', 'donePlus']);
            walk(data.kazaDebt.doneMinus, ['kazaDebt', 'doneMinus']);
        }
        return out;
    }
    function safeGen(value) {
        const n = Math.floor(Number(value) || 0);
        return Number.isFinite(n) && n > 0 ? n : 0;
    }
    function validStamp(stamp) {
        return Array.isArray(stamp) && stamp.length >= 2 ? [Number(stamp[0]) || 0, String(stamp[1] || '')] : [0, ''];
    }
    function maxStamp(a, b) {
        const sa = validStamp(a), sb = validStamp(b);
        return stampCompare(sa, sb) >= 0 ? sa : sb;
    }
    function listResetInfo(entry, resetReg) {
        const val = (entry && entry.value) || {};
        const regVal = (resetReg && resetReg.value) || {};
        return {
            gen: Math.max(safeGen(val.progressGen), safeGen(regVal.gen)),
            resetStamp: maxStamp(val.progressResetStamp, regVal.resetStamp)
        };
    }
    function listCountsValid(entry, resetGen, resetStamp) {
        if (resetGen <= 0) return true;
        const val = (entry && entry.value) || {};
        if (safeGen(val.progressGen) < resetGen) return false;
        if (stampCompare(validStamp(entry && entry.stamp), validStamp(resetStamp)) <= 0) return false;
        return true;
    }
    function registers(data) {
        const out = {settings: data.settings || {}, activeListId: data.activeListId || ''};
        if (data.kazaDebt) {
            const gen = Math.max(1, Math.floor(Number(data.kazaDebt.gen) || 1));
            out.kazaDebt = {setup: copy(data.kazaDebt.setup || null), debt: copy(data.kazaDebt.debt || {}), gen};
        }
        (data.lists || []).forEach(list => {
            const value = copy(list); delete value.stats; delete value.itemStats;
            const gen = safeGen(value.progressGen);
            if (gen > 0) value.progressGen = gen; else delete value.progressGen;
            delete value.progressResetStamp;
            out['list:' + list.id] = value;
        });
        return out;
    }
    // ─── SAYAÇ KAYDI ──────────────────────────────────────────────────────
    // Kayıt biçimi: {base, adds:{cihaz:n}, totals:{cihaz:mutlak}}
    //  · base + adds  → paylaşılan geçmiş ve cihaz başına artışlar (eski biçim)
    //  · totals       → cihazın gördüğü en yüksek MUTLAK değer (taban)
    // Geri yüklenen yedek bir toplamdır: bulutun eski değerinin altına düşmez
    // ama üstüne de eklenmez. Mutlak taban bu yüzden "en yüksek değer" kuralıyla
    // birleştirilir → çift sayım olmaz, veri de kaybolmaz.
    function counterTotals(entry) {
        const out = {};
        Object.entries((entry && entry.totals) || {}).forEach(([device, n]) => {
            const v = Number(n);
            if (safe(device) && Number.isFinite(v) && v > 0) out[device] = v;
        });
        return out;
    }
    function legacyTotal(entry) {
        let sum = (Number(entry && entry.base) || 0);
        Object.values((entry && entry.adds) || {}).forEach(n => { sum += (Number(n) || 0); });
        return sum;
    }
    function counterTotal(entry) {
        const sum = legacyTotal(entry);
        const totals = Object.values(counterTotals(entry));
        return totals.length ? Math.max(sum, ...totals) : sum;
    }
    // Kayıt (liste) birleşimi: yeni damgalı kaydın öğe kümesi korunur, ancak
    // dua sayaçları (yalnızca artan değerler) en yüksek değerden gelir.
    // Eşleştirme madde kimliği (id) üzerinden yapılır: aynı dua listede
    // birden fazla kez bulunabilir (prayerId tekil değildir).
    function itemKey(item) {
        if (!item || typeof item !== 'object') return '';
        return String(item.id || item.prayerId || '');
    }
    function mergeRegisters(a, b, resetReg) {
        const aNewer = stampCompare((a && a.stamp) || [0, ''], (b && b.stamp) || [0, '']) >= 0;
        const ana = aNewer ? a : b, diger = aNewer ? b : a;
        const value = copy((ana && ana.value) || {});
        const items = Array.isArray(value.items) ? value.items : [];
        const infoA = listResetInfo(a, resetReg);
        const infoB = listResetInfo(b, resetReg);
        const resetGen = Math.max(infoA.gen, infoB.gen);
        const resetStamp = maxStamp(infoA.resetStamp, infoB.resetStamp);
        if (resetGen > 0) {
            value.progressGen = resetGen;
            if (stampCompare(resetStamp, [0, '']) > 0) value.progressResetStamp = copy(resetStamp);
        }
        const anaValid = listCountsValid(ana, resetGen, resetStamp);
        const digerValid = listCountsValid(diger, resetGen, resetStamp);
        const map = new Map(items.map(it => [itemKey(it), it]));
        const digerItems = (diger && diger.value && Array.isArray(diger.value.items)) ? diger.value.items : [];
        if (!anaValid && !digerValid) {
            items.forEach(it => { it.count = 0; });
            value.active = 0;
        } else if (!anaValid && digerValid) {
            const dMap = new Map(digerItems.map(it => [itemKey(it), it]));
            items.forEach(it => {
                const match = dMap.get(itemKey(it));
                it.count = match ? Math.max(0, Number(match.count) || 0) : 0;
            });
            value.active = Math.max(0, Math.min(Number(diger && diger.value && diger.value.active) || 0, Math.max(0, items.length - 1)));
        } else if (anaValid && digerValid) {
            digerItems.forEach(it => {
                const key = itemKey(it);
                if (!key) return;
                const me = map.get(key);
                if (me) me.count = Math.max(Number(me.count) || 0, Number(it.count) || 0);
            });
        }
        value.items = items;
        return {stamp: copy((ana && ana.stamp) || [0, '']), value};
    }
    function capture(model, current, previous, device, options = {}) {
        const out = copy(model || empty()), before = previous ? numbers(previous) : null;
        const values = numbers(current);
        // absolute: gözlenen değerler bir geri yüklemenin TOPLAMIDIR. Artış
        // değildir; bulutun üzerine eklenmez, mutlak taban olarak yazılır.
        const absolute = !!(options && options.absolute);
        let veriDegisti = false;
        Object.keys(values).forEach(path => {
            const n = values[path], old = before ? before[path] || 0 : n;
            const entry = out.counters[path] ||= {base: 0, adds: {}};
            // Cihazın KENDİ katkısı olarak gördüğü en yüksek mutlak değer.
            // Buluttan gelen birleşik değer (snapshot uygulaması) sayılmaz:
            // aksi hâlde model her eşitlemede değişir ve gereksiz yükleme olur.
            const mutlak = n > ((entry.totals || {})[device] || 0);
            if (absolute) {
                // Geri yüklenen yedek bir TOPLAMDIR: artış değildir.
                if (mutlak) { (entry.totals ||= {})[device] = n; veriDegisti = true; }
                return;
            }
            if (!before) {
                if (entry.base < n) { entry.base = n; veriDegisti = true; }
                if (mutlak) { (entry.totals ||= {})[device] = n; veriDegisti = true; }
            } else if (n > old) {
                entry.adds[device] = (entry.adds[device] || 0) + n - old;
                if (mutlak) (entry.totals ||= {})[device] = n;
                veriDegisti = true;
            }
        });
        const previousRegisters = previous ? registers(previous) : {};
        Object.entries(registers(current)).forEach(([key, value]) => {
            let comparable = value;
            // Names are absent from phone snapshots. Rehydrating a cloud name
            // must not create a newer edit which overwrites cloud metadata.
            if (key.startsWith('list:') && previousRegisters[key] && !Object.hasOwn(previousRegisters[key], 'name')) {
                comparable = {...value}; delete comparable.name;
            }
            if (!out.registers[key] || !equal(comparable, previousRegisters[key])) {
                const newStamp = [++out.clock, device];
                const nextValue = copy(value);
                if (key.startsWith('list:')) {
                    const listId = key.slice(5);
                    const resetKey = 'listReset:' + listId;
                    const prevInfo = listResetInfo(out.registers[key], out.registers[resetKey]);
                    const curGen = safeGen(nextValue.progressGen);
                    if (curGen > prevInfo.gen) {
                        nextValue.progressGen = curGen;
                        nextValue.progressResetStamp = copy(newStamp);
                        out.registers[resetKey] = {stamp: copy(newStamp), value: {gen: curGen, resetStamp: copy(newStamp)}};
                    } else if (prevInfo.gen > 0) {
                        nextValue.progressGen = prevInfo.gen;
                        if (stampCompare(prevInfo.resetStamp, [0, '']) > 0) {
                            nextValue.progressResetStamp = copy(prevInfo.resetStamp);
                        }
                    }
                }
                out.registers[key] = {stamp: newStamp, value: nextValue};
                veriDegisti = true;
            }
        });
        const silinenler = [...new Set([...out.deleted, ...(current.deletedListIds || [])])].sort();
        if (JSON.stringify(silinenler) !== JSON.stringify(out.deleted)) veriDegisti = true;
        out.deleted = silinenler;
        // Zaman damgası yalnızca veri değiştiğinde ilerler: boş bir eşitleme
        // cihaz dosyasını değiştmez (gereksiz yükleme olmaz). Sıfırlama
        // kapsamı bu damga ile belirlenir. Damga verinin KAYDEDİLDİĞİ zamanı
        // taşır; bilinmiyorsa boş bırakılır (sıfırlama lehine sayılır).
        if (veriDegisti) {
            if (current.savedAt) out.capturedAt = current.savedAt;
            else {
                // Kayıt zamanı bilinmiyorsa, bu cihaz sıfırlamayı biliyorsa
                // yeni kayıt sıfırlamadan sonradır.
                const resetZamani = resetAtTime(out);
                out.capturedAt = (resetZamani && Date.now() >= resetZamani) ? new Date().toISOString() : '';
            }
        } else if (!out.capturedAt) {
            out.capturedAt = current.savedAt || '';
        }
        return out;
    }
    // Sıfırlama zamanı: damgasından ÖNCE kaydedilmiş sayaçlar geçersizdir,
    // sonrası kaydedilen veri korunur. Zaman damgası olmayan eski kayıtlar
    // sıfırlamadan önce sayılır.
    function resetAtTime(model) {
        const t = model && model.resetAt ? Date.parse(model.resetAt) : 0;
        return Number.isFinite(t) ? t : 0;
    }
    function capturedAtTime(model) {
        const t = model && model.capturedAt ? Date.parse(model.capturedAt) : 0;
        return Number.isFinite(t) ? t : 0;
    }
    function mergeCounters(out, counters) {
        Object.entries(counters || {}).forEach(([key, value]) => {
            const target = out.counters[key] ||= {base: 0, adds: {}};
            target.base = Math.max(target.base, value.base || 0);
            Object.entries(value.adds || {}).forEach(([device, n]) => {
                if (safe(device)) target.adds[device] = Math.max(target.adds[device] || 0, n);
            });
            const totals = counterTotals(value);
            if (!Object.keys(totals).length) return;
            const hedef = target.totals ||= {};
            Object.entries(totals).forEach(([device, n]) => {
                hedef[device] = Math.max(hedef[device] || 0, n);
            });
        });
    }
    function merge(a, b) {
        if (!b || b.version !== 1 || !b.counters || !b.registers || !Array.isArray(b.reset)) throw new Error('Geçersiz eşitleme kaydı');
        const out = copy(a || empty());
        out.clock = Math.max(out.clock, b.clock || 0);
        const resetOrder = stampCompare(out.reset, b.reset);
        if (resetOrder < 0) {
            // Daha yeni bir sıfırlama: b'nin sıfırlama zamanı varsa ve out
            // ondan SONRA kaydedildiyse (ör. geri yüklenen yedek) sayaçları koru;
            // aksi halde sıfırlamadan önceki veya damgasız eski sayaçlar silinir.
            const bResetAt = resetAtTime(b);
            const outAt = capturedAtTime(out);
            out.reset = copy(b.reset);
            out.resetAt = b.resetAt || out.resetAt || '';
            if (!(bResetAt > 0 && outAt >= bResetAt)) {
                out.counters = {};
            }
        }
        const resetAt = Math.max(resetAtTime(out), resetAtTime(b));
        const bAt = capturedAtTime(b);
        const bGecerli = resetAt === 0 || (bAt > 0 && bAt >= resetAt);
        if (bGecerli) mergeCounters(out, b.counters);
        const listEntries = [];
        Object.entries(b.registers).forEach(([key, value]) => {
            if (!safe(key)) return;
            if (key.startsWith('list:')) { listEntries.push([key, value]); return; }
            if (!out.registers[key]) { out.registers[key] = copy(value); return; }
            if (key.startsWith('listReset:')) {
                const cur = out.registers[key], inc = value;
                const bestGen = Math.max(safeGen(cur && cur.value && cur.value.gen), safeGen(inc && inc.value && inc.value.gen));
                const bestRS = maxStamp(cur && cur.value && cur.value.resetStamp, inc && inc.value && inc.value.resetStamp);
                const bestStamp = maxStamp(cur && cur.stamp, inc && inc.stamp);
                out.registers[key] = {stamp: bestStamp, value: {gen: bestGen, resetStamp: bestRS}};
            } else if (stampCompare(out.registers[key].stamp, value.stamp) < 0) {
                out.registers[key] = copy(value);
            }
        });
        listEntries.forEach(([key, value]) => {
            const resetReg = out.registers['listReset:' + key.slice(5)];
            if (!out.registers[key]) {
                out.registers[key] = mergeRegisters(value, value, resetReg);
                return;
            }
            // Liste tamamlanınca/sıfırlanınca progressGen artar; eski neslin
            // sayaçları yeni sıfırlamanın üzerine geri yazılmaz.
            out.registers[key] = mergeRegisters(out.registers[key], value, resetReg);
        });
        out.deleted = [...new Set([...out.deleted, ...(b.deleted || [])])].sort();
        if (bAt > capturedAtTime(out)) out.capturedAt = b.capturedAt;
        return out;
    }
    function reset(model, device, at) {
        const out = copy(model || empty());
        out.reset = [++out.clock, device];
        out.resetAt = at || new Date().toISOString();
        out.counters = {};
        return out;
    }
    function importInitial(remote, local, device) {
        const out = copy(remote);
        out.clock = Math.max(out.clock, local.clock);
        Object.entries(local.registers).forEach(([key, entry]) => {
            if (!safe(key) || !key.startsWith('listReset:')) return;
            if (!out.registers[key]) { out.registers[key] = copy(entry); return; }
            const cur = out.registers[key];
            const bestGen = Math.max(safeGen(cur && cur.value && cur.value.gen), safeGen(entry && entry.value && entry.value.gen));
            const bestRS = maxStamp(cur && cur.value && cur.value.resetStamp, entry && entry.value && entry.value.resetStamp);
            const bestStamp = maxStamp(cur && cur.stamp, entry && entry.stamp);
            out.registers[key] = {stamp: bestStamp, value: {gen: bestGen, resetStamp: bestRS}};
        });
        Object.entries(local.registers).forEach(([key, entry]) => {
            if (!safe(key) || key.startsWith('listReset:')) return;
            if (!out.registers[key]) { out.registers[key] = copy(entry); return; }
            if (!key.startsWith('list:')) return;
            // Buluttaki liste zaten varsa: yeni kurulumdaki boş/varsayılan sistem
            // listesi (Sade Sayaç veya boş Genel Liste) buluttaki hedefi ve
            // öğeleri ezmemelidir; yalnızca sayaçlar en yüksek değerden alınır.
            const resetReg = out.registers['listReset:' + key.slice(5)];
            const infoRemote = listResetInfo(out.registers[key], resetReg);
            const infoLocal = listResetInfo(entry, local.registers['listReset:' + key.slice(5)]);
            const resetGen = Math.max(infoRemote.gen, infoLocal.gen);
            const resetStamp = maxStamp(infoRemote.resetStamp, infoLocal.resetStamp);
            const remoteValid = listCountsValid(out.registers[key], resetGen, resetStamp);
            const localValid = listCountsValid(entry, resetGen, resetStamp);

            const bulutVal = (out.registers[key] && out.registers[key].value) ? copy(out.registers[key].value) : {};
            const yerelVal = copy(entry.value || {});
            const bulutItems = Array.isArray(bulutVal.items) ? bulutVal.items : [];
            const yerelItems = Array.isArray(yerelVal.items) ? yerelVal.items : [];
            const yerelCountSum = yerelItems.reduce((s, it) => s + (Number(it && it.count) || 0), 0);
            const isSystemDefault = (key === 'list:list_sayac' || key === 'list:list_default') && yerelCountSum === 0 && infoLocal.gen <= infoRemote.gen;
            if (isSystemDefault || (yerelItems.length === 0 && bulutItems.length > 0)) {
                if (!remoteValid && !localValid) {
                    bulutItems.forEach(it => { it.count = 0; });
                    bulutVal.active = 0;
                } else if (localValid) {
                    const lMap = new Map(yerelItems.map(it => [itemKey(it), it]));
                    bulutItems.forEach(it => {
                        const k = itemKey(it);
                        const match = k ? lMap.get(k) : null;
                        if (match) it.count = remoteValid ? Math.max(Number(it.count) || 0, Number(match.count) || 0) : Math.max(0, Number(match.count) || 0);
                        else if (!remoteValid) it.count = 0;
                    });
                }
                if (resetGen > 0) {
                    bulutVal.progressGen = resetGen;
                    if (stampCompare(resetStamp, [0, '']) > 0) bulutVal.progressResetStamp = copy(resetStamp);
                }
                bulutVal.items = bulutItems;
                out.registers[key] = {stamp: copy(out.registers[key].stamp || [++out.clock, device]), value: bulutVal};
                return;
            }
            // Geri yüklenen liste: öğe kümesi yerelden gelir, aynı nesildeki
            // dua sayaçları en yüksek değerden alınır; sıfırlanan nesil korunur.
            if (!localValid && !remoteValid) {
                yerelItems.forEach(it => { it.count = 0; });
                yerelVal.active = 0;
            } else if (!localValid && remoteValid) {
                const rMap = new Map(bulutItems.map(it => [itemKey(it), it]));
                yerelItems.forEach(it => {
                    const match = rMap.get(itemKey(it));
                    it.count = match ? Math.max(0, Number(match.count) || 0) : 0;
                });
                yerelVal.active = Math.max(0, Math.min(Number(bulutVal.active) || 0, Math.max(0, yerelItems.length - 1)));
            } else if (localValid && remoteValid) {
                const map = new Map(yerelItems.map(it => [itemKey(it), it]));
                bulutItems.forEach(it => {
                    const k = itemKey(it);
                    if (!k) return;
                    const me = map.get(k);
                    if (me) me.count = Math.max(Number(me.count) || 0, Number(it.count) || 0);
                });
            }
            if (resetGen > 0) {
                yerelVal.progressGen = resetGen;
                if (stampCompare(resetStamp, [0, '']) > 0) yerelVal.progressResetStamp = copy(resetStamp);
            }
            yerelVal.items = yerelItems;
            const nextStamp = (!localValid && !remoteValid && stampCompare(resetStamp, [0, '']) > 0)
                ? copy(resetStamp)
                : [++out.clock, device];
            out.registers[key] = {stamp: nextStamp, value: yerelVal};
        });
        out.deleted = [...new Set([...out.deleted, ...local.deleted])].sort();
        // Sıfırlama, kendisinden SONRA kaydedilen yerel veriyi silmemelidir:
        // geri yüklenen yedek bu sayede eşitlemede hayatta kalır.
        const resetAt = Math.max(resetAtTime(remote), resetAtTime(local));
        const localAt = capturedAtTime(local);
        const yerelGecerli = resetAt === 0 || (localAt > 0 && localAt >= resetAt);
        if (stampCompare(remote.reset, [0, '']) > 0 && !yerelGecerli) return out;
        Object.entries(local.counters).forEach(([key, entry]) => {
            const target = out.counters[key] ||= {base: 0, adds: {}};
            // Eski biçimdeki yerel kayıt: taban bulutun toplamının üzerindeyse
            // fark eklenir (geriye uyum).
            const excess = (entry.base || 0) - legacyTotal(target);
            const localTotals = counterTotals(entry);
            if (Object.keys(localTotals).length) {
                const totals = target.totals ||= {};
                Object.entries(localTotals).forEach(([writer, n]) => {
                    totals[writer] = Math.max(totals[writer] || 0, n);
                });
            }
            Object.entries(entry.adds || {}).forEach(([writer, n]) => {
                if (safe(writer)) target.adds[writer] = Math.max(target.adds[writer] || 0, n);
            });
            // Mutlak taban varsa onu kullan: fark hesabı çift sayım yapar.
            if (Object.keys(localTotals).length) return;
            if (excess > 0) target.adds[device] = (target.adds[device] || 0) + excess;
        });
        return out;
    }
    function materialize(model) {
        const data = {app: 'Zikirmatik', version: 4, fullSync: true, lists: [], timeStats: {}, listTimeStats: {}, listCompletionStats: {}, deletedListIds: model.deleted.slice()};
        const lists = new Map();
        Object.entries(model.registers).forEach(([key, entry]) => {
            if (key === 'settings' || key === 'activeListId') data[key] = copy(entry.value);
            else if (key === 'kazaDebt' && entry.value) data.kazaDebt = {...copy(entry.value), donePlus: {}, doneMinus: {}};
            else if (key.startsWith('list:') && !model.deleted.includes(entry.value.id)) {
                const list = {...copy(entry.value), stats: {}, itemStats: {}};
                const resetReg = model.registers['listReset:' + key.slice(5)];
                const info = listResetInfo(entry, resetReg);
                if (info.gen > 0) {
                    list.progressGen = info.gen;
                    if (!listCountsValid(entry, info.gen, info.resetStamp)) {
                        (list.items || []).forEach(it => { it.count = 0; });
                        list.active = 0;
                    }
                } else {
                    delete list.progressGen;
                }
                delete list.progressResetStamp;
                lists.set(String(list.id), list); data.lists.push(list);
            }
        });
        Object.entries(model.counters).forEach(([key, entry]) => {
            const path = JSON.parse(key);
            if (!Array.isArray(path) || path.some(part => !safe(String(part)))) return;
            let target;
                if (path[0] === 'lists') { target = lists.get(String(path[1])); path.splice(0, 2); }
                else if (path[0] === 'kazaDebt') {
                    if (!data.kazaDebt) data.kazaDebt = {setup: null, debt: {}, donePlus: {}, doneMinus: {}};
                    target = data.kazaDebt;
                    path.splice(0, 1);
                }
                else if (['timeStats', 'listTimeStats', 'listCompletionStats'].includes(path[0])) target = data;
            if (!target || !path.length) return;
            const last = path.pop();
            path.forEach(part => { target = target[part] ||= {}; });
            target[last] = counterTotal(entry);
        });
        return data;
    }
    const api = {empty, capture, merge, reset, materialize, importInitial};
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.ZikirSync = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
