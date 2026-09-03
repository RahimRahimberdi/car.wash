/**
 * Boshqaruv paneli.
 *
 * Ikkita narsa: bildirishnoma ovozi sozlamasi va API namunasi tugmalari.
 * Inline `onclick` o'rniga delegatsiya — qolgan sahifalar bilan bir xil usul,
 * va kelajakda qat'iy CSP qo'yishga to'sqinlik qilmaydi.
 */
(function () {
  "use strict";

  var DEMO = {
    success: "Buyurtma muvaffaqiyatli saqlandi",
    error: "Ma'lumotlarni saqlashda xatolik yuz berdi",
    warning: "Bu amalni ortga qaytarib bo'lmaydi",
    info: "Hisobot tayyorlanmoqda, biroz kuting"
  };

  var soundToggle = document.querySelector("[data-notify-sound-toggle]");
  if (soundToggle) {
    soundToggle.checked = window.notify ? window.notify.sound !== false : true;
    soundToggle.addEventListener("change", function () {
      if (!window.notify) return;
      window.notify.sound = soundToggle.checked;
      /* Yoqilganda bir marta eshittiramiz — nima o'zgargani darrov ma'lum bo'ladi. */
      window.notify("info", soundToggle.checked ? "Ovoz yoqildi" : "Ovoz o'chirildi", {
        sound: soundToggle.checked
      });
    });
  }

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-notify-demo]");
    if (!button || !window.notify) return;
    var status = button.getAttribute("data-notify-demo");
    window.notify(status, DEMO[status] || "Namuna xabar");
  });
})();
