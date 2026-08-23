/**
 * Kirish sahifasi: yuborilish holati.
 *
 * Parolni ko'rsatish tugmasi /js/lib/ui.js da — u [data-password-toggle] ni
 * butun ilova bo'ylab bir xil boshqaradi.
 */
(function () {
  "use strict";

  /* ── Yuborilish holati ──────────────────────────────────────────────────────
     Bosish bilan sahifa almashishi orasida hech qanday javob bo'lmasa, sekin
     ulanishda tugma bosilmagandek ko'rinadi — va forma ikki marta yuboriladi. */

  var form = document.querySelector("[data-login-form]");
  var submit = document.querySelector("[data-login-submit]");
  var label = document.querySelector("[data-login-label]");
  var icon = document.querySelector("[data-login-icon]");

  function setBusy(busy) {
    if (!submit) return;
    submit.disabled = busy;
    submit.setAttribute("aria-busy", String(busy));
    if (label) label.textContent = busy ? "Kirilmoqda..." : "Kirish";
    if (icon) {
      icon.setAttribute("name", busy ? "refresh-arrow-01" : "login-01");
      icon.classList.toggle("animate-spin", busy);
    }
  }

  if (form) {
    form.addEventListener("submit", function () {
      setBusy(true);
    });
  }

  /* Orqaga qaytilganda sahifa keshdan tiklanishi mumkin — tugma o'chgan holicha
     qolib ketmasin. */
  window.addEventListener("pageshow", function () {
    setBusy(false);
  });
})();
