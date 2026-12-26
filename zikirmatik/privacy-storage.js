/* Content-free phone storage. Cloud content belongs only in memory. */
(function (root) {
    'use strict';
    const contentFields = new Set(['name', 'names', 'title', 'text', 'texts', 'meaning', 'meanings', 'arabic', 'arapca', 'source', 'kaynak', 'description', 'list_name', 'prayerName', 'listName', 'copiedFromSharedListName', 'sureAd', 'congratsText', 'legacyMap']);
    // List entries have their own IDs: the same prayer can appear twice.
    const validId = id => (typeof id === 'string' || typeof id === 'number') &&
        /^[A-Za-z0-9_.:-]{1,120}$/.test(String(id)) && !['__proto__','prototype','constructor'].includes(id);
    const validNumber = n => (typeof n === 'number' || (typeof n === 'string' && n.trim() !== '')) &&
        Number.isFinite(Number(n)) && Number(n) >= 0;
    function phoneItems(items) {
        const result = [];
        for (const item of Array.isArray(items) ? items : []) {
            if (!item || typeof item !== 'object') continue;
            const entry = {};
            for (const field of ['id', 'prayerId']) if (validId(item[field])) entry[field] = item[field];
            if (!('id' in entry || 'prayerId' in entry)) continue;
            for (const field of ['count', 'goal']) if (validNumber(item[field])) entry[field] = Number(item[field]);
            result.push(entry);
        }
        return result;
    }
    function numericMap(value, nested) {
        const result = {};
        if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
        for (const [key, n] of Object.entries(value)) {
            if (!validId(key)) continue;
            if (nested) {
                if (n && typeof n === 'object' && !Array.isArray(n)) result[key] = numericMap(n, false);
            } else if (validNumber(n)) result[key] = Number(n);
        }
        return result;
    }
    function sanitize(value) {
        if (Array.isArray(value)) return value.map(sanitize);
        if (!value || typeof value !== 'object') return value;
        const out = {};
        for (const [key, item] of Object.entries(value)) {
            if (contentFields.has(key) || ['__proto__', 'constructor', 'prototype'].includes(key)) continue;
            if (key === 'items') { out[key] = phoneItems(item); continue; }
            if (key === 'stats' || key === 'timeStats') { out[key] = numericMap(item, false); continue; }
            if (key === 'itemStats' || key === 'listCompletionStats' || key === 'listTimeStats') {
                out[key] = numericMap(item, true);
                continue;
            }
            // Sync stores a serialized model as well as the model itself.
            if (key === 'uploaded' && typeof item === 'string') {
                try { out[key] = JSON.stringify(sanitize(JSON.parse(item))); }
                catch (_) { out[key] = ''; }
            } else out[key] = sanitize(item);
        }
        return out;
    }
    function cleanRaw(raw) { return JSON.stringify(sanitize(JSON.parse(raw))); }
    function owns(key) { return key === 'zikir_app_data' || key === 'zikir_app_ui_settings' || key === 'zikir_progress_v2' || key === 'zikir_stats_vault_v1' || key === 'kuran_hatim_konum' || key === 'zikir_kible_konum' || key === 'zikir_namaz_tertip_v1' || key === 'zikir_tv_v1' || key.startsWith('zikir_recovery_v1_') || key.startsWith('zikir_drive_sync_'); }
    function install(storage, prototype) {
        const write = prototype.setItem;
        prototype.setItem = function (key, value) {
            key = String(key);
            if (this === storage && owns(key)) value = cleanRaw(String(value));
            if (this === storage && key === 'GITHUB_CACHE') return;
            return write.call(this, key, value);
        };
        // Migrate before application startup can read or copy an old snapshot.
        for (const key of Object.keys(storage)) {
            if (key === 'GITHUB_CACHE') storage.removeItem(key);
            else if (owns(key)) {
                try { storage.setItem(key, storage.getItem(key)); }
                catch (_) { storage.removeItem(key); }
            }
        }
    }
    function documentsAccessible() {
        const device = root.AndroidDevice;
        try { return !(device && typeof device.canUseSharedDocuments === 'function' && !device.canUseSharedDocuments()); }
        catch (_) { return true; }
    }
    async function migrateFiles(filesystem) {
        if (!filesystem) return 0;
        let incomplete = 0;
        const targets = [
            ['DATA', 'zikir_state_v1.json'],
            ['DATA', 'zikir_ui_settings_v1.json'],
            ['DATA', 'zikir_progress_v2_auto.json'],
            ['DATA', 'zikir_settings_v2_auto.json'],
            ['DATA', 'hatim_konum.json'],
            ['DOCUMENTS', 'zikirmatik_otomatik_yedek.json']
        ];
        // Belgeler klasörüne izinsiz erişilemeyen cihazda (Android 10 ve altı) deneme yapma:
        // her deneme izin penceresi açar, uygulamayı duraklatır.
        const documents = documentsAccessible();
        if (!documents) targets.pop();
        for (const directory of documents ? ['DOCUMENTS', 'CACHE'] : ['CACHE']) {
            try {
                const result = await filesystem.readdir({directory, path: ''});
                for (const file of result.files || []) {
                    const name = typeof file === 'string' ? file : file.name;
                    if (/^zikirmatik_yedek_[\d-]+\.json$/.test(name)) targets.push([directory, name]);
                }
            } catch (_) { /* Directory may not exist yet. */ }
        }
        try {
            const sharedResult = await filesystem.readdir({directory: 'CACHE', path: 'shared'});
            for (const file of sharedResult.files || []) {
                const name = typeof file === 'string' ? file : file.name;
                if (/^zikirmatik_yedek_[\d-]+\.json$/.test(name)) targets.push(['CACHE', 'shared/' + name]);
            }
        } catch (_) { /* shared/ directory may not exist yet. */ }
        for (const [directory, path] of targets) {
            let result;
            try { result = await filesystem.readFile({directory, path, encoding: 'utf8'}); }
            catch (_) { continue; }
            // Tek bir yarım kalmış dosya, diğerlerinin temizlenmesini ve açılışı engellemesin.
            let data;
            try { data = cleanRaw(result.data.replace(/^\uFEFF/, '')); }
            catch (_) { incomplete++; continue; }
            if (data === result.data) continue;
            try {
                await filesystem.writeFile({directory, path, encoding: 'utf8', data});
            } catch (_) {
                // Retry on the next startup without blocking other files.
                incomplete++;
            }
        }
        return incomplete;
    }
    let notificationsMigrated = false;
    async function migrateNotifications(plugin) {
        if (!plugin || notificationsMigrated) return;
        const notifications = [20260831, 20260832, 20260833, 20260834].map(id => ({id}));
        // cancel() preserves delivered records. Remove those before cancelling
        // again so neither scheduled alarms nor plugin preferences retain text.
        await plugin.cancel({notifications});
        await plugin.removeDeliveredNotifications({notifications});
        await plugin.cancel({notifications});
        notificationsMigrated = true;
    }
    root.PhonePrivacy = {sanitize, cleanRaw, documentsAccessible, migrateFiles, migrateNotifications, owns};
    if (typeof module !== 'undefined' && module.exports) module.exports = {sanitize, cleanRaw, install, migrateFiles, migrateNotifications};
    else install(root.localStorage, root.Storage.prototype);
})(typeof globalThis !== 'undefined' ? globalThis : this);
