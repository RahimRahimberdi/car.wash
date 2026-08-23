/**
 * Toast bildirishnomalar.
 *
 *   notify("success", "Buyurtma saqlandi");
 *   notify("error",   "Xatolik yuz berdi");
 *   notify("warning", "Balans tugayapti", { title: "Diqqat", duration: 8000 });
 *   notify("info",    "Yangi versiya mavjud");
 *
 *   notify.success("Saqlandi");          // qisqa ko'rinishi
 *   notify("info", "Jim xabar", { sound: false });   // ovozsiz
 *   notify.sound = false;                 // barcha bildirishnomalarni jimlantirish
 *   notify.clear();                      // ochiq bildirishnomalarni yopish
 *
 * Status: success | error | warning | info
 * (ok/done -> success, danger/fail -> error, warn/alert -> warning)
 *
 * Uchinchi argument — qo'shimcha sozlamalar:
 *   title    — sarlavha; berilmasa statusga mos matn ishlatiladi
 *   duration — necha ms turadi; 0 bo'lsa o'zi yopilmaydi
 *   sound    — false bo'lsa shu bildirishnoma ovozsiz chiqadi
 *
 * Serverdan chiqarish uchun kontrollerda:
 *   redirectAttributes.addFlashAttribute("notifyStatus", "success");
 *   redirectAttributes.addFlashAttribute("notifyText", "Saqlandi");
 * layout.html ularni sahifa yuklanganda o'zi ko'rsatadi.
 */
(function () {
  var DEFAULT_DURATION = 5000;
  var SOUND_SRC = "/sounds/sound2.mp3";
  var SOUND_VOLUME = 0.6;
  var MAX_VISIBLE = 5;

  var ALIASES = {
    ok: "success", done: "success", saved: "success",
    danger: "error", fail: "error", failed: "error",
    warn: "warning", alert: "warning"
  };

  /* Tailwind sinflari bu yerda to'liq matn bo'lib turibdi — skaner ularni shundan topadi
     (app.css dagi `@source "../resources/static/js/notification.js"` ga qarang). */
  var VARIANTS = {
    success: {
      title: "Muvaffaqiyatli",
      icon: "tick-circle",
      frame: "border-emerald-500/25",
      badge: "bg-emerald-500/15 text-emerald-400",
      bar: "bg-emerald-500"
    },
    error: {
      title: "Xatolik",
      icon: "close-circle",
      frame: "border-red-500/25",
      badge: "bg-red-500/15 text-red-400",
      bar: "bg-red-500"
    },
    warning: {
      title: "Ogohlantirish",
      icon: "warning-2",
      frame: "border-amber-500/25",
      badge: "bg-amber-500/15 text-amber-400",
      bar: "bg-amber-500"
    },
    info: {
      title: "Ma'lumot",
      icon: "info-circle",
      frame: "border-brand-500/25",
      badge: "bg-brand-500/15 text-brand-400",
      bar: "bg-brand-500"
    }
  };

  /* Bitta <audio> qayta ishlatiladi: ketma-ket bildirishnomalarda ovoz ustma-ust
     tushmaydi, boshidan qayta chalinadi. Fayl birinchi chaqiruvda yuklanadi. */
  var audio = null;

  function playSound() {
    try {
      if (!audio) {
        audio = new Audio(SOUND_SRC);
        audio.preload = "auto";
        audio.volume = SOUND_VOLUME;
      }
      audio.currentTime = 0;
      /* Foydalanuvchi sahifa bilan hali ishlamagan bo'lsa brauzer avtomatik ijroni
         bloklaydi (masalan serverdan kelgan flash xabar). Bu kutilgan holat —
         konsolni to'ldirmasligi uchun jim o'tkazamiz. */
      var started = audio.play();
      if (started && started.catch) started.catch(function () {});
    } catch (e) {
      /* Ovoz chalinmasa ham bildirishnoma ko'rinaveradi. */
    }
  }

  function reducedMotion() {
    return !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function resolveStatus(value) {
    var key = String(value == null ? "" : value).toLowerCase().trim();
    key = ALIASES[key] || key;
    return VARIANTS[key] ? key : null;
  }

  function stack() {
    var el = document.getElementById("toast-stack");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast-stack";
      el.className = "pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col items-end sm:inset-x-auto sm:right-6 sm:top-6";
      document.body.appendChild(el);
    }
    return el;
  }

  function build(variant, title, text) {
    var toast = document.createElement("div");
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.className =
      "pointer-events-auto mb-3 w-full overflow-hidden rounded-2xl border bg-ink-850/95 shadow-2xl shadow-black/60 backdrop-blur-xl sm:w-[380px] " +
      variant.frame;

    toast.innerHTML =
      '<div class="flex items-start gap-3.5 p-4">' +
        '<span class="flex size-10 shrink-0 items-center justify-center rounded-xl ' + variant.badge + '">' +
          '<iconsax-icon name="' + variant.icon + '" type="bold" size="22"></iconsax-icon>' +
        '</span>' +
        '<div class="min-w-0 flex-1 pt-0.5">' +
          '<p class="text-[15px] font-semibold leading-tight text-white"></p>' +
          '<p class="mt-1 text-sm leading-snug text-slate-400"></p>' +
        '</div>' +
        '<button type="button" data-toast-close aria-label="Yopish" ' +
          'class="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/[0.06] hover:text-white">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="size-4">' +
            '<path d="M6 6l12 12M18 6L6 18"></path>' +
          '</svg>' +
        '</button>' +
      '</div>' +
      '<div data-toast-bar class="h-0.5 w-full origin-left ' + variant.bar + '"></div>';

    /* Matn textContent orqali qo'yiladi — kelgan matn HTML sifatida talqin qilinmasin. */
    var lines = toast.querySelectorAll("p");
    lines[0].textContent = title;
    if (text) lines[1].textContent = text;
    else lines[1].remove();

    return toast;
  }

  function dismiss(toast) {
    if (!toast || toast.dataset.leaving) return;
    toast.dataset.leaving = "1";

    if (reducedMotion() || !toast.animate) {
      toast.remove();
      return;
    }

    var height = toast.offsetHeight;
    toast.animate(
      [
        { height: height + "px", marginBottom: "12px", opacity: 1, transform: "translateX(0)" },
        { height: "0px", marginBottom: "0px", opacity: 0, transform: "translateX(28px)" }
      ],
      { duration: 220, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
    ).onfinish = function () {
      toast.remove();
    };
  }

  function notify(status, text, options) {
    /* notify({ status: "success", text: "..." }) ko'rinishi ham qo'llab-quvvatlanadi. */
    if (status && typeof status === "object") {
      options = status;
      text = options.text;
      status = options.status;
    }
    options = options || {};

    var key = resolveStatus(status);
    if (!key) {
      /* Status berilmasa, birinchi argument matn deb qaraladi: notify("Saqlandi") */
      if (text === undefined || text === null) text = status;
      key = "info";
    }

    var variant = VARIANTS[key];
    var duration = options.duration === undefined ? DEFAULT_DURATION : Number(options.duration);
    var container = stack();

    var live = [].filter.call(container.children, function (el) {
      return !el.dataset.leaving;
    });
    while (live.length >= MAX_VISIBLE) dismiss(live.shift());

    var toast = build(variant, options.title || variant.title, text == null ? "" : String(text));
    container.appendChild(toast);

    if (options.sound !== false && notify.sound !== false) playSound();

    var close = function () {
      dismiss(toast);
    };
    toast.querySelector("[data-toast-close]").addEventListener("click", close);

    if (!reducedMotion() && toast.animate) {
      toast.animate(
        [
          { opacity: 0, transform: "translateY(-10px) scale(0.96)" },
          { opacity: 1, transform: "translateY(0) scale(1)" }
        ],
        { duration: 220, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
      );
    }

    var bar = toast.querySelector("[data-toast-bar]");
    if (duration <= 0 || !isFinite(duration)) {
      bar.remove();
    } else if (bar.animate) {
      var countdown = bar.animate(
        [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }],
        { duration: duration, easing: "linear", fill: "forwards" }
      );
      countdown.onfinish = close;
      /* Sichqoncha ustida turganda hisob to'xtab turadi. */
      toast.addEventListener("mouseenter", function () { countdown.pause(); });
      toast.addEventListener("mouseleave", function () { countdown.play(); });
    } else {
      bar.remove();
      setTimeout(close, duration);
    }

    return { element: toast, close: close };
  }

  Object.keys(VARIANTS).forEach(function (key) {
    notify[key] = function (text, options) {
      return notify(key, text, options);
    };
  });

  /* Butun sahifa uchun ovozni o'chirish: notify.sound = false */
  notify.sound = true;

  notify.clear = function () {
    var container = document.getElementById("toast-stack");
    if (container) [].slice.call(container.children).forEach(dismiss);
  };

  /* Serverdan kelgan bildirishnoma — layout.html dagi [data-notify] elementi. */
  function flushServerMessages() {
    [].slice.call(document.querySelectorAll("[data-notify]")).forEach(function (el) {
      notify(el.getAttribute("data-status"), el.getAttribute("data-text"), {
        title: el.getAttribute("data-title") || undefined
      });
      el.remove();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", flushServerMessages);
  } else {
    flushServerMessages();
  }

  window.notify = notify;
})();
