/**
 * Sozlamalar sahifalari uchun umumiy HTTP qatlami.
 *
 * Uchala CRUD sahifasida bir xil `request` / `describe` / seans tugashi mantig'i
 * nusxa-ko'chirma bo'lib turgan edi — bitta tuzatish uch joyga qo'l bilan
 * ko'chirilishi kerak edi va ular allaqachon bir-biridan uzoqlasha boshlagandi.
 * Endi u shu yerda.
 *
 *     var api = Fluid.apiClient({ "Vehicle not found": "Transport topilmadi" });
 *     var list = await api.request("/api/vehicle");
 *
 * Xato xabarlari: server javobidagi inglizcha matn tarjima jadvalidan
 * qidiriladi; topilmasa foydalanuvchiga texnik kod emas, nima qilish
 * kerakligi aytiladi.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid || (window.Fluid = {});

  /* Seans butun sahifa uchun bir marta tugaydi — takroriy xabar va takroriy
     yo'naltirish kerak emas. */
  var sessionExpired = false;

  var COMMON = {
    offline: "Internetga ulanish yo'q. Aloqani tekshirib, qayta urinib ko'ring.",
    server: "Serverda xatolik yuz berdi. Biroz kutib, qayta urinib ko'ring.",
    unknown: "So'rovni bajarib bo'lmadi. Qayta urinib ko'ring.",
    expired: "Seans muddati tugagan. Qaytadan kiring."
  };

  function loginUrl() {
    /* Qaytib kelish manzilini saqlaymiz — foydalanuvchi kirgandan keyin
       boshqaruv paneliga emas, o'zi turgan sahifaga qaytsin. */
    return "/login?redirect=" + encodeURIComponent(window.location.pathname + window.location.search);
  }

  Fluid.apiClient = function (messages) {
    messages = messages || {};

    function describe(payload, status) {
      if (payload && typeof payload.message === "string") {
        return messages[payload.message] || payload.message;
      }
      /* Bean Validation xatolari {maydon: "xabar"} ko'rinishida qaytadi. */
      if (payload && typeof payload === "object") {
        var keys = Object.keys(payload);
        if (keys.length && typeof payload[keys[0]] === "string") return payload[keys[0]];
      }
      if (status >= 500) return COMMON.server;
      return COMMON.unknown;
    }

    async function request(path, options) {
      var response;
      try {
        response = await fetch(
          path,
          Object.assign(
            {
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", Accept: "application/json" }
            },
            options
          )
        );
      } catch (e) {
        /* fetch faqat tarmoq darajasida yiqiladi — bu server xatosi emas. */
        var offline = new Error(COMMON.offline);
        offline.offline = true;
        throw offline;
      }

      var payload = null;
      try {
        payload = await response.json();
      } catch (e) {
        /* Bo'sh yoki JSON bo'lmagan javob. */
      }

      if (response.status === 401 || response.status === 403) {
        if (!sessionExpired) {
          sessionExpired = true;
          if (window.notify) window.notify("error", COMMON.expired);
          window.setTimeout(function () {
            window.location.href = loginUrl();
          }, 1800);
        }
        var expired = new Error(COMMON.expired);
        expired.expired = true;
        throw expired;
      }

      if (!response.ok) throw new Error(describe(payload, response.status));
      return payload ? payload.data : null;
    }

    return {
      request: request,
      describe: describe,
      expired: function () {
        return sessionExpired;
      }
    };
  };

  Fluid.apiMessages = COMMON;
})();
