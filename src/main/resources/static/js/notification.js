/**
 * Toast bildirishnomalar.
 *
 *   notify("success", "Buyurtma saqlandi");
 *   notify("error",   "Xatolik yuz berdi");
 *   notify("warning", "Balans tugayapti", { title: "Diqqat", duration: 8000 });
 *   notify("info",    "Yangi versiya mavjud");
 *
 *   notify.success("Saqlandi");          // qisqa ko'rinishi
 *   notify("error", "Jim xabar", { sound: false });   // ovozsiz
 *   notify.sound = false;                 // ovozni butunlay o'chirish (saqlanadi)
 *   notify.clear();                      // ochiq bildirishnomalarni yopish
 *
 * Status: success | error | warning | info
 * (ok/done -> success, danger/fail -> error, warn/alert -> warning)
 *
 * Uchinchi argument — qo'shimcha sozlamalar:
 *   title    — sarlavha; berilmasa statusga mos matn ishlatiladi
 *   duration — necha ms turadi; 0 bo'lsa o'zi yopilmaydi
 *   sound    — true bo'lsa shu bildirishnoma majburan ovoz chiqaradi,
 *              false bo'lsa jim; berilmasa quyidagi qoida ishlaydi
 *
 * Ovoz faqat `error` va `warning` uchun chalinadi. Har bir muvaffaqiyatli
 * saqlashda ovoz chiqarish — bir smenada yigirma marta — signalni shovqinga
 * aylantiradi va aynan muhim xabarni farqlab bo'lmay qoladi.
 *
 * Serverdan chiqarish uchun kontrollerda:
 *   redirectAttributes.addFlashAttribute("notifyStatus", "success");
 *   redirectAttributes.addFlashAttribute("notifyText", "Saqlandi");
 * layout.html ularni sahifa yuklanganda o'zi ko'rsatadi.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;

  var DEFAULT_DURATION = 5000;
  var SOUND_SRC = "/sounds/sound2.mp3";
  var SOUND_VOLUME = 0.6;
  var MAX_VISIBLE = 5;
  var SOUND_KEY = "notify-sound";

  /* Surib yuborish chegaralari. */
  var SWIPE_DISMISS_RATIO = 0.4;
  var SWIPE_DISMISS_VELOCITY = 450;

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
      bar: "bg-emerald-500",
      urgent: false
    },
    error: {
      title: "Xatolik",
      icon: "close-circle",
      frame: "border-red-500/25",
      badge: "bg-red-500/15 text-red-400",
      bar: "bg-red-500",
      urgent: true
    },
    warning: {
      title: "Ogohlantirish",
      icon: "warning-2",
      frame: "border-amber-500/25",
      badge: "bg-amber-500/15 text-amber-400",
      bar: "bg-amber-500",
      urgent: true
    },
    info: {
      title: "Ma'lumot",
      icon: "info-circle",
      frame: "border-brand-500/25",
      badge: "bg-brand-500/15 text-brand-400",
      bar: "bg-brand-500",
      urgent: false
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
    return Fluid ? Fluid.reduced() : false;
  }

  function resolveStatus(value) {
    var key = String(value == null ? "" : value).toLowerCase().trim();
    key = ALIASES[key] || key;
    return VARIANTS[key] ? key : null;
  }

  /* Pastki o'ng burchak: yuqori paneldagi foydalanuvchi kartasini to'smaydi va
     telefonda barmoqqa yaqin turadi. */
  function stack() {
    var el = document.getElementById("toast-stack");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast-stack";
      el.className =
        "pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-end " +
        "sm:inset-x-auto sm:right-6 sm:bottom-6";
      document.body.appendChild(el);
    }
    return el;
  }

  function build(variant, title, text) {
    var toast = document.createElement("div");
    /* Xato va ogohlantirish navbatda kutib qolmasligi kerak — ular bilan
       birga muddat keladi. Qolganlari muloyim e'lon qilinadi. */
    toast.setAttribute("role", variant.urgent ? "alert" : "status");
    toast.setAttribute("aria-live", variant.urgent ? "assertive" : "polite");
    toast.setAttribute("data-toast", "");
    toast.className =
      "pointer-events-auto mt-3 w-full touch-pan-y overflow-hidden rounded-2xl border bg-ink-850/95 " +
      "shadow-2xl shadow-black/60 backdrop-blur-xl sm:w-95 " +
      variant.frame;

    toast.innerHTML =
      '<div class="flex items-start gap-3.5 p-4">' +
        '<span class="flex size-10 shrink-0 items-center justify-center rounded-xl ' + variant.badge + '">' +
          '<iconsax-icon name="' + variant.icon + '" type="bold" size="22"></iconsax-icon>' +
        '</span>' +
        '<div class="min-w-0 flex-1 pt-0.5">' +
          '<p class="text-base font-semibold leading-tight text-white"></p>' +
          '<p class="mt-1 text-sm leading-snug text-muted"></p>' +
        '</div>' +
        '<button type="button" data-toast-close aria-label="Yopish" ' +
          'class="tap -mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-subtle transition hover:bg-white/[0.06] hover:text-white">' +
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

    /* Kelgan yo'lining aynan o'zi bilan ketadi: o'ngdan kelib, o'ngga chiqadi.
       Balandlikning yig'ilishi esa ostidagilarni sakratmaydi. */
    var height = toast.offsetHeight;
    var offset = Number(toast.dataset.offset || 0);
    toast.animate(
      [
        { height: height + "px", marginTop: "12px", opacity: Number(toast.style.opacity || 1), transform: "translateX(" + offset + "px)" },
        { height: "0px", marginTop: "0px", opacity: 0, transform: "translateX(120%)" }
      ],
      { duration: 220, easing: "cubic-bezier(1, 0, 0.68, 0.28)", fill: "forwards" }
    ).onfinish = function () {
      toast.remove();
    };
  }

  /* ── Surib yuborish ─────────────────────────────────────────────────────────
     Chiqish yo'nalishi bilan bir o'qda: o'ngga surilsa ketadi. */

  function enableSwipe(toast, close) {
    if (!Fluid) return;

    var state = null;

    toast.addEventListener("pointerdown", function (event) {
      if (event.target.closest("button, a")) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      state = {
        startX: event.clientX,
        startY: event.clientY,
        offset: 0,
        grabDx: 0,
        claimed: false,
        pointerId: event.pointerId,
        track: Fluid.tracker()
      };
      state.track.push(0, event.timeStamp);
    });

    toast.addEventListener("pointermove", function (event) {
      if (!state || event.pointerId !== state.pointerId) return;
      var dx = event.clientX - state.startX;
      var dy = event.clientY - state.startY;

      if (!state.claimed) {
        if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy)) return;
        state.claimed = true;
        /* Chegara ayriladi — toast barmoq ostiga sakramaydi. */
        state.grabDx = dx;
        try {
          toast.setPointerCapture(event.pointerId);
        } catch (e) {
          /* Ushlab turish qulaylik. */
        }
      }

      var travel = dx - state.grabDx;

      /* O'ngga — barmoq ortidan. Chapga — ketadigan joy yo'q, qarshilik. */
      state.offset = travel >= 0 ? travel : Fluid.rubberband(travel, toast.offsetWidth || 320);
      state.track.push(state.offset, event.timeStamp);
      toast.dataset.offset = String(state.offset);
      toast.style.transform = "translateX(" + state.offset + "px)";
      toast.style.opacity = String(Math.max(0, 1 - Math.abs(state.offset) / (toast.offsetWidth || 320)));
    });

    function release(event) {
      if (!state || event.pointerId !== state.pointerId) return;
      var settled = state;
      state = null;
      if (!settled.claimed) return;

      var velocity = settled.track.velocity();
      var width = toast.offsetWidth || 320;
      var projected = settled.offset + Fluid.project(velocity);

      if (projected > width * SWIPE_DISMISS_RATIO || velocity > SWIPE_DISMISS_VELOCITY) {
        close();
        return;
      }

      Fluid.spring({
        from: settled.offset,
        damping: 0.9,
        response: 0.28,
        onUpdate: function (value) {
          toast.dataset.offset = String(value);
          toast.style.transform = "translateX(" + value + "px)";
          toast.style.opacity = String(Math.max(0, 1 - Math.abs(value) / width));
        },
        onRest: function () {
          toast.dataset.offset = "0";
          toast.style.removeProperty("transform");
          toast.style.removeProperty("opacity");
        }
      }).to(0, velocity);
    }

    toast.addEventListener("pointerup", release);
    toast.addEventListener("pointercancel", release);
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

    var wantsSound = options.sound === undefined ? variant.urgent : options.sound !== false;
    if (wantsSound && notify.sound !== false) playSound();

    var close = function () {
      dismiss(toast);
    };
    toast.querySelector("[data-toast-close]").addEventListener("click", close);
    enableSwipe(toast, close);

    if (!reducedMotion() && toast.animate) {
      toast.animate(
        [
          { opacity: 0, transform: "translateX(28px)" },
          { opacity: 1, transform: "translateX(0)" }
        ],
        { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
      );
    }

    var bar = toast.querySelector("[data-toast-bar]");
    if (duration <= 0 || !isFinite(duration)) {
      bar.remove();
    } else if (reducedMotion() || !bar.animate) {
      /* Muddat bor, lekin uzluksiz harakat yo'q. */
      bar.classList.add("opacity-40");
      window.setTimeout(close, duration);
    } else {
      var countdown = bar.animate(
        [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }],
        { duration: duration, easing: "linear", fill: "forwards" }
      );
      countdown.onfinish = close;

      /* Hisob sichqoncha ustida turganda ham, klaviatura fokusi kelganda ham,
         barmoq bilan ushlaganda ham, hatto sahifa ko'rinmay qolganda ham
         to'xtaydi — hech kim qaramayotgan bildirishnoma o'chib ketmasin.

         Sabablar to'plam ko'rinishida saqlanadi, sanoqchi emas: teginishda
         brauzer `mouseenter` ni sintez qilib, `mouseleave` ni hech qachon
         yubormasligi mumkin — sanoqchi bo'lsa toast abadiy to'xtab qolardi. */
      var holds = {};
      var hold = function (reason) {
        holds[reason] = true;
        countdown.pause();
      };
      var resume = function (reason) {
        delete holds[reason];
        if (Object.keys(holds).length) return;
        if (document.visibilityState === "visible") countdown.play();
      };

      toast.addEventListener("mouseenter", function () { hold("hover"); });
      toast.addEventListener("mouseleave", function () { resume("hover"); });
      toast.addEventListener("focusin", function () { hold("focus"); });
      toast.addEventListener("focusout", function () { resume("focus"); });
      toast.addEventListener("pointerdown", function () { hold("touch"); });
      var letGo = function (event) {
        resume("touch");
        /* Teginishdan keyin qoladigan "hover" ni ham shu yerda tozalaymiz. */
        if (event.pointerType !== "mouse") resume("hover");
      };
      toast.addEventListener("pointerup", letGo);
      toast.addEventListener("pointercancel", letGo);

      var onVisibility = function () {
        if (document.visibilityState === "visible") resume("hidden");
        else hold("hidden");
      };
      document.addEventListener("visibilitychange", onVisibility);
      countdown.finished
        .catch(function () {})
        .then(function () {
          document.removeEventListener("visibilitychange", onVisibility);
        });
    }

    return { element: toast, close: close };
  }

  Object.keys(VARIANTS).forEach(function (key) {
    notify[key] = function (text, options) {
      return notify(key, text, options);
    };
  });

  /* Butun sahifa uchun ovozni o'chirish: notify.sound = false — tanlov saqlanadi. */
  var soundEnabled = true;
  try {
    soundEnabled = localStorage.getItem(SOUND_KEY) !== "off";
  } catch (e) {
    /* localStorage yopiq bo'lsa ovoz yoqilgan holicha qoladi. */
  }

  Object.defineProperty(notify, "sound", {
    get: function () {
      return soundEnabled;
    },
    set: function (value) {
      soundEnabled = value !== false;
      try {
        localStorage.setItem(SOUND_KEY, soundEnabled ? "on" : "off");
      } catch (e) {
        /* Saqlab bo'lmasa ham joriy sahifada ishlaydi. */
      }
      document.documentElement.setAttribute("data-notify-sound", soundEnabled ? "on" : "off");
    }
  });
  document.documentElement.setAttribute("data-notify-sound", soundEnabled ? "on" : "off");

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
