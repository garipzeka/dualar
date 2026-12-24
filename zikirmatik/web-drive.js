/* Bilgisayardaki web sayfasında Google ile giriş ve Drive (APK'da yoktur; son betiktir).
 *
 * Android uygulaması yenileme anahtarı alır; sunucusu olmayan bir web sayfasında bu
 * mümkün değildir. Google'ın bu durum için önerdiği "token" modeli kullanılır: açılan
 * Google penceresi yaklaşık 1 saat geçerli bir erişim anahtarı verir, süre dolunca
 * kullanıcı tek tıkla yeniler. Anahtar yalnızca bu sekmenin sessionStorage'ında durur.
 *
 * ANA YASA: Drive'dan gelen metin uygulamanın kendi yolundan geçer (no-store, yalnızca
 * RAM). Bu dosya hiçbir içerik yazmaz; telefonda ise uygulama hiç başlamaz (web-ek.js). */
(function () {
    'use strict';
    var CLIENT_ID = window.WEB_GOOGLE_CLIENT_ID;
    if (!CLIENT_ID) return;

    var DRIVE_IZNI = 'https://www.googleapis.com/auth/drive.appdata';
    var KIMLIK_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
    var UYARI_MS = 5 * 60000; // Süre dolmadan bu kadar önce yenileme düğmesi çıkar.
    var bekleyen = null;      // Süre dolduğunda Drive istekleri yenilemeyi burada bekler.
    var cubuk = null;

    function kalanMs() { return _driveTokenExpiresAt - Date.now(); }

    function anahtariKoy(anahtar, bitis) {
        // driveIsConnected() ve oturum denetimleri bu alana bakar.
        state.driveRefreshToken = anahtar;
        _driveAccessToken = anahtar;
        _driveTokenExpiresAt = bitis;
        saveDriveRefreshTokenSecurely(anahtar);
        try { sessionStorage.setItem(window.WEB_DRIVE_BITIS_KEY, String(bitis)); } catch (_) { /* saklama kapalı */ }
        cubuguGizle();
        if (bekleyen) { bekleyen.coz(anahtar); bekleyen = null; }
    }

    function googlePenceresi(yenileme) {
        return new Promise(function (coz, reddet) {
            if (!(window.google && google.accounts && google.accounts.oauth2)) {
                return reddet(new Error('Google bileşeni yüklenemedi. Reklam engelleyici varsa bu sayfa için kapatıp sayfayı yenileyin.'));
            }
            google.accounts.oauth2.initTokenClient({
                client_id: CLIENT_ID,
                scope: DRIVE_OAUTH.scope,
                callback: function (yanit) {
                    if (yanit.error) return reddet(new Error('Google girişi tamamlanmadı (' + yanit.error + ').'));
                    if (!google.accounts.oauth2.hasGrantedAllScopes(yanit, DRIVE_IZNI)) {
                        return reddet(new Error('Google Drive izni verilmedi. Yeniden deneyip Drive kutucuğunu işaretleyin.'));
                    }
                    coz(yanit);
                },
                error_callback: function (hata) {
                    reddet(new Error(hata && hata.type === 'popup_failed_to_open'
                        ? 'Tarayıcı Google penceresini engelledi. Bu sayfa için açılır pencerelere izin verin.'
                        : 'Google girişi iptal edildi.'));
                }
            }).requestAccessToken(yenileme || state.driveAccountEmail
                ? { prompt: '', login_hint: state.driveAccountEmail }
                : { prompt: 'select_account' });
        });
    }

    async function kimlikAl(anahtar) {
        var res = await _driveFetch(KIMLIK_URL, { headers: { 'Authorization': 'Bearer ' + anahtar } });
        var kimlik = res.ok ? await res.json() : {};
        if (!kimlik.email) throw new Error('Google hesabı okunamadı (' + res.status + ').');
        return kimlik;
    }

    // Android'deki handleDriveRedirect ile aynı sonuç: hesabı aç, eşitlemeyi başlat.
    async function oturumuAc(anahtar, bitis, kimlik) {
        state.driveAccountEmail = kimlik.email;
        currentUser = kimlik.sub || kimlik.email;
        currentEmail = kimlik.email;
        try { localStorage.removeItem('isGuestMode'); } catch (_) { /* saklama kapalı */ }
        _driveSyncReady = false;
        anahtariKoy(anahtar, bitis);
        saveAppSettingsToPhone();
        saveToLocal();
        renderDriveStatus();
        setDriveConnState('ok');
        updateTopMenuAccount();
        startAppWithFullscreen();
        fetchPrivatePrayersFromDrive().catch(function () { });
        await startDriveSync();
        if (_driveSyncReady) {
            if (!state.driveBackupMode) state.driveBackupMode = 'daily';
            await checkAndRunDriveBackup();
        }
    }

    window.driveStartConnect = async function () {
        try {
            var yanit = await googlePenceresi(false);
            var bitis = Date.now() + (Number(yanit.expires_in) || 3600) * 1000;
            var kimlik = await kimlikAl(yanit.access_token);
            showToast('Google ile Giriş Yapıldı ve Drive Bağlandı ✔');
            await oturumuAc(yanit.access_token, bitis, kimlik);
        } catch (e) { showToast(e.message, 6000); }
    };
    window.loginWithGoogle = window.driveStartConnect;

    async function yenile() {
        try {
            var yanit = await googlePenceresi(true);
            var bitis = Date.now() + (Number(yanit.expires_in) || 3600) * 1000;
            var kimlik = await kimlikAl(yanit.access_token);
            if (!driveIsConnected()) return; // Pencere açıkken çıkış yapıldı.
            if (kimlik.email !== state.driveAccountEmail) throw new Error('Yenilemek için aynı hesabı seçin: ' + state.driveAccountEmail);
            anahtariKoy(yanit.access_token, bitis);
            showToast('Google oturumu yenilendi ✔');
            startDriveSync();
        } catch (e) { showToast(e.message, 6000); }
    }

    window.getDriveAccessToken = function () {
        if (!driveIsConnected()) return Promise.reject(new Error('Drive bağlı değil'));
        if (_driveAccessToken && kalanMs() > 60000) return Promise.resolve(_driveAccessToken);
        if (!bekleyen) {
            bekleyen = {};
            bekleyen.soz = new Promise(function (coz, reddet) { bekleyen.coz = coz; bekleyen.reddet = reddet; });
        }
        cubuguGoster();
        return bekleyen.soz;
    };

    var asilCikis = window.driveDisconnect;
    window.driveDisconnect = function () {
        // Google'da izin iptal edilmez: iptal aynı projedeki Android uygulamasının
        // Drive bağlantısını da kesebilir. Anahtar silinir, en geç 1 saatte kendiliğinden biter.
        state.driveRefreshToken = '';
        try { sessionStorage.removeItem(window.WEB_DRIVE_BITIS_KEY); } catch (_) { /* saklama kapalı */ }
        cubuguGizle();
        if (bekleyen) { bekleyen.reddet(new Error('Drive bağlı değil')); bekleyen = null; }
        // Aynı sayfada başka hesapla girilirse bu hesabın duaları onun Drive'ına yazılmasın.
        clearTimeout(_drivePrivPushTimer);
        _drivePrivPushTimer = null;
        _drivePrivDirty = false;
        window._privLocalOps.clear();
        window._privCacheLoaded = false;
        window.cachedPrivatePrayers = [];
        return asilCikis();
    };

    function cubuguGoster() {
        if (cubuk) return;
        cubuk = document.createElement('div');
        cubuk.id = 'webOturumCubugu';
        cubuk.setAttribute('role', 'status');
        cubuk.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;display:flex;flex-direction:column;gap:10px;width:250px;padding:14px;border-radius:14px;background:#1e293b;color:#f1f5f9;border:1px solid #475569;box-shadow:0 8px 24px rgba(0,0,0,.4);font-size:.9rem;';
        cubuk.appendChild(document.createTextNode('Drive eşitlemesi için Google oturumunu yenileyin.'));
        var dugme = document.createElement('button');
        dugme.type = 'button';
        dugme.textContent = 'Yenile';
        dugme.style.cssText = 'min-height:36px;padding:0 16px;border:0;border-radius:10px;background:#10b981;color:#06281d;font:inherit;font-weight:700;cursor:pointer;';
        dugme.addEventListener('click', yenile);
        cubuk.appendChild(dugme);
        document.body.appendChild(cubuk);
    }
    function cubuguGizle() { if (cubuk) { cubuk.remove(); cubuk = null; } }

    setInterval(function () {
        if (driveIsConnected() && kalanMs() < UYARI_MS) cubuguGoster();
    }, 15000);

    // Google bileşeni düğmeye basılmadan önce hazır olmalı; yoksa tarayıcı pencereyi engelleyebilir.
    var betik = document.createElement('script');
    betik.src = 'https://accounts.google.com/gsi/client';
    betik.async = true;
    document.head.appendChild(betik);

    // Sayfa yenilendiyse süresi dolmamış oturumu sürdür.
    var onceki = window.__webDriveOturum;
    delete window.__webDriveOturum;
    if (onceki) {
        kimlikAl(onceki.anahtar)
            .then(function (kimlik) { return oturumuAc(onceki.anahtar, onceki.bitis, kimlik); })
            .catch(function (e) { window.__debugWarn && window.__debugWarn('Web oturumu sürdürülemedi', e); });
    }
})();
