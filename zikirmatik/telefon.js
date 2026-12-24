/* Telefon sayfasının sade sayacı. Telefona yalnızca bir sayı yazılır. */
(function () {
    'use strict';
    var ANAHTAR = 'zikirmatik_web_sade_sayac';
    var KILIT_MS = 300; // Uygulamadaki dokunma kilidiyle aynı: yanlışlıkla hızlı ilerlemeyi önler.
    var sayiEl = document.getElementById('sayi');
    var sayi = 0;
    var sonDokunma = 0;
    try { sayi = Math.max(0, parseInt(localStorage.getItem(ANAHTAR), 10) || 0); } catch (_) { /* saklama kapalı */ }
    function yaz() {
        sayiEl.textContent = String(sayi);
        try { localStorage.setItem(ANAHTAR, String(sayi)); } catch (_) { /* saklama kapalı */ }
    }
    document.getElementById('say').addEventListener('click', function () {
        var simdi = Date.now();
        if (simdi - sonDokunma < KILIT_MS) return;
        sonDokunma = simdi;
        sayi++;
        if (navigator.vibrate) navigator.vibrate(20);
        yaz();
    });
    document.getElementById('sifirla').addEventListener('click', function () {
        if (sayi && !window.confirm('Sayaç sıfırlansın mı?')) return;
        sayi = 0;
        yaz();
    });
    sayiEl.textContent = String(sayi);
})();
