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
    // Google girişi yalnızca Android uygulamasında çalışır; web'de düğmesi gösterilmez.
    var stil = document.createElement('style');
    stil.textContent = '.btn-google, #driveConnectBtn { display: none !important; }';
    document.head.appendChild(stil);
})();
