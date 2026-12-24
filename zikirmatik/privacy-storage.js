/* Content-free phone storage. Cloud content belongs only in memory. */
(function (root) {
    'use strict';
    const contentFields = new Set(['name', 'names', 'title', 'text', 'texts', 'meaning', 'meanings', 'arabic', 'source', 'description', 'list_name', 'prayerName', 'listName', 'copiedFromSharedListName', 'sureAd', 'congratsText', 'legacyMap']);
    function sanitize(value) {
        if (Array.isArray(value)) return value.map(sanitize);
        if (!value || typeof value !== 'object') return value;
        const out = {};
        for (const [key, item] of Object.entries(value)) {
            if (contentFields.has(key) || ['__proto__', 'constructor', 'prototype'].includes(key)) continue;
            // Sync stores a serialized model as well as the model itself.
            if (key === 'uploaded' && typeof item === 'string') {
                try { out[key] = JSON.stringify(sanitize(JSON.parse(item))); }
                catch (_) { out[key] = ''; }
            } else out[key] = sanitize(item);
        }
        return out;
    }
    function cleanRaw(raw) { return JSON.stringify(sanitize(JSON.parse(raw))); }
    function owns(key) { return key === 'zikir_app_data' || key === 'zikir_progress_v2' || key === 'zikir_stats_vault_v1' || key === 'kuran_hatim_konum' || key === 'zikir_kible_konum' || key === 'zikir_namaz_tertip_v1' || key.startsWith('zikir_drive_sync_'); }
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
    async function migrateFiles(filesystem) {
        if (!filesystem) return;
        const targets = [
            ['DATA', 'zikir_progress_v2_auto.json'],
            ['DATA', 'hatim_konum.json'],
            ['DOCUMENTS', 'zikirmatik_otomatik_yedek.json']
        ];
        for (const directory of ['DOCUMENTS', 'CACHE']) {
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
            const data = cleanRaw(result.data);
            if (data !== result.data) await filesystem.writeFile({directory, path, encoding: 'utf8', data});
        }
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
    root.PhonePrivacy = {sanitize, cleanRaw, migrateFiles, migrateNotifications};
    if (typeof module !== 'undefined' && module.exports) module.exports = {sanitize, cleanRaw, install, migrateFiles, migrateNotifications};
    else install(root.localStorage, root.Storage.prototype);
})(typeof globalThis !== 'undefined' ? globalThis : this);
