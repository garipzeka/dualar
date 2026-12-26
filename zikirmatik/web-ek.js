/* Yalnızca web sayfası sürümünde yüklenir (APK'da yoktur) ve index.html'deki ilk betiktir.
 *
 * ANA YASA: Android uygulamasında FLAG_SECURE, ekranın küçük resminin telefona
 * yazılmasını engeller. Tarayıcıda bunun karşılığı yoktur: telefon tarayıcısı açık
 * sekmenin küçük resmini diske yazabilir. Bu yüzden telefon ve tablette içerikli
 * uygulama hiç başlatılmaz; içeriksiz telefon.html sayfası açılır. */
(function () {
    'use strict';
    function telefonMu() {
        var ua = navigator.userAgent || '';
        if (/Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|HarmonyOS|webOS/i.test(ua)) return true;
        // iPadOS kendini Mac olarak tanıtır.
        if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true;
        // Telefonda "Masaüstü sitesi" seçiliyken kullanıcı aracısı bilgisayar gibi görünür.
        return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    }
    if (telefonMu()) {
        window.stop(); // Uygulama betikleri ve içerik istekleri hiç başlamasın.
        location.replace('telefon.html');
        return;
    }
    window.desktopFeedbackImages = true;
    // Google Cloud'daki "Web application" istemcisinin kimliği (gizli değildir; gizli
    // anahtar "client secret" buraya YAZILMAZ). Boşken web'de Google girişi kapalıdır.
    window.WEB_GOOGLE_CLIENT_ID = '284416304977-5mb36jotmisrhgb0p54iedk14h0rcvh7.apps.googleusercontent.com';
    window.WEB_DRIVE_BITIS_KEY = 'zikir_web_drive_bitis';
    if (!window.WEB_GOOGLE_CLIENT_ID) {
        var stil = document.createElement('style');
        stil.textContent = '#authOptions .btn-google, #driveConnectBtn, #topMenuAccountBtn { display: none !important; }';
        document.head.appendChild(stil);
    }
    // Uygulama durumunu localStorage'a yazarken Google anahtarını da ekliyor. Tarayıcıda
    // anahtar kalıcı olmasın: yalnızca bu sekmenin sessionStorage'ında dursun.
    var asilYaz = Storage.prototype.setItem;
    function anahtarsiz(deger) { return String(deger).replace(/"driveRefreshToken":"[^"]*"/g, '"driveRefreshToken":""'); }
    Storage.prototype.setItem = function (ad, deger) {
        return asilYaz.call(this, ad, this === window.localStorage ? anahtarsiz(deger) : deger);
    };
    // Uygulama, bulduğu anahtarı Android'deki yenileme anahtarı sanıp Google'a gönderir ve
    // oturumu düşürür. Bu yüzden anahtar burada alınır; oturumu web-drive.js sürdürür.
    try {
        var anahtar = sessionStorage.getItem('zikir_drive_rt_session');
        var bitis = Number(sessionStorage.getItem(window.WEB_DRIVE_BITIS_KEY)) || 0;
        sessionStorage.removeItem('zikir_drive_rt_session');
        sessionStorage.removeItem(window.WEB_DRIVE_BITIS_KEY);
        if (anahtar && bitis - Date.now() > 60000) window.__webDriveOturum = { anahtar: anahtar, bitis: bitis };
    } catch (_) { /* saklama kapalı */ }
})();
