/**
 * Kirish sahifasi: parolni ko'rsatish tugmasi va yuborilish holati.
 */
(function () {
  "use strict";

  /* ── Parolni ko'rsatish / yashirish ─────────────────────────────────────── */

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-password-toggle]");
    if (!button) return;

    var input = document.getElementById(button.getAttribute("data-password-toggle"));
    if (!input) return;

    var revealed = input.type === "password";
    input.type = revealed ? "text" : "password";

    button.setAttribute("aria-pressed", String(revealed));
    button.setAttribute("aria-label", revealed ? "Parolni yashirish" : "Parolni ko'rsatish");
    button.querySelector("iconsax-icon").setAttribute("name", revealed ? "eye-slash" : "eye");
  });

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
    if (icon) icon.setAttribute("name", busy ? "refresh-arrow-01" : "login-01");
    if (icon) icon.classList.toggle("animate-spin", busy);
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
