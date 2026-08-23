/**
 * Yon panel boshqaruvi.
 *
 * Holat <html> elementida saqlanadi, ko'rinish esa app.css da shu holatlarga bog'langan:
 *   data-sidebar="collapsed"      — desktopda panel yig'ilgan (faqat ikonkalar)
 *   data-sidebar-drawer="open"    — mobil qurilmada panel chapdan chiqib turibdi
 *   data-drawer-dragging          — panelni JS boshqaryapti, CSS o'tishlari o'chirilgan
 *   data-scrolled                 — sahifa pastga surilgan (yuqori panel chekkasi uchun)
 *
 * Tugmalar (istalgan sahifada ishlatsa bo'ladi):
 *   [data-sidebar-toggle]  — yig'ish / yoyish
 *   [data-sidebar-open]    — mobil panelni ochish
 *   [data-sidebar-close]   — mobil panelni yopish
 *
 * Yig'ilgan holatda [data-tooltip] bo'lgan qatorlar yonida bo'lim nomi chiqadi.
 *
 * Mobil panelni barmoq bilan chapga surib yopish mumkin: harakat 1:1 kuzatiladi,
 * chegaradan tashqarida qarshilik ortadi, qo'yib yuborilganda esa tezlik
 * prujinaga uzatiladi. /js/lib/motion.js ga qarang.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;
  var root = document.documentElement;

  /* Aynan app.css dagi chegara. Piksel bilan taqqoslash matn o'lchami
     kattalashtirilganda CSS bilan ikkiga ayrilib ketardi. */
  var DESKTOP = window.matchMedia ? window.matchMedia("(min-width: 64rem)") : null;

  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("sidebar-backdrop");
  var opener = document.querySelector("[data-sidebar-open]");
  var collapser = document.querySelector("[data-sidebar-toggle]");

  var FOCUSABLE =
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

  /* ── Holat ──────────────────────────────────────────────────────────────── */

  function mobile() {
    return DESKTOP ? !DESKTOP.matches : window.innerWidth < 1024;
  }

  function collapsed() {
    return root.getAttribute("data-sidebar") === "collapsed";
  }

  function drawerOpen() {
    return root.getAttribute("data-sidebar-drawer") === "open";
  }

  /** Yopiq panel mobil qurilmada tab tartibida ham, ekran o'quvchida ham bo'lmasligi kerak. */
  function syncInert() {
    if (!sidebar) return;
    if (mobile() && !drawerOpen()) sidebar.setAttribute("inert", "");
    else sidebar.removeAttribute("inert");
  }

  function syncCollapseLabel() {
    if (!collapser) return;
    var isCollapsed = collapsed();
    collapser.setAttribute("aria-expanded", String(!isCollapsed));
    collapser.setAttribute("aria-label", isCollapsed ? "Panelni yoyish" : "Panelni yig'ish");
  }

  function setCollapsed(value) {
    if (value) root.setAttribute("data-sidebar", "collapsed");
    else root.removeAttribute("data-sidebar");
    syncCollapseLabel();
    try {
      localStorage.setItem("sidebar", value ? "collapsed" : "expanded");
    } catch (e) {
      /* localStorage yopiq bo'lsa ham panel ishlayveradi. */
    }
  }

  /* ── Mobil panel: fokus ─────────────────────────────────────────────────── */

  var returnFocusTo = null;

  function firstFocusable() {
    if (!sidebar) return null;
    return sidebar.querySelector(FOCUSABLE);
  }

  function setDrawer(open, options) {
    options = options || {};
    if (open === drawerOpen()) return;

    if (open) {
      returnFocusTo = document.activeElement;
      root.setAttribute("data-sidebar-drawer", "open");
      syncInert();
      if (!options.silent) {
        var first = firstFocusable();
        if (first) first.focus();
      }
    } else {
      root.removeAttribute("data-sidebar-drawer");
      syncInert();
      /* Fokusni ochgan tugmaga qaytaramiz — aks holda foydalanuvchi sahifa
         boshiga tushib qoladi. */
      if (!options.silent && returnFocusTo && document.contains(returnFocusTo)) {
        returnFocusTo.focus();
      }
      returnFocusTo = null;
    }

    if (opener) opener.setAttribute("aria-expanded", String(open));
  }

  /** Panel modal — Tab undan chiqib ketmasligi kerak. */
  function trapFocus(event) {
    if (event.key !== "Tab" || !drawerOpen() || !mobile() || !sidebar) return;

    var items = [].filter.call(sidebar.querySelectorAll(FOCUSABLE), function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });
    if (!items.length) return;

    var first = items[0];
    var last = items[items.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!sidebar.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ── Mobil panel: surish ────────────────────────────────────────────────── */

  var CLOSE_RATIO = 0.4;
  var CLOSE_VELOCITY = 320;

  var drag = null;
  var swallowClick = false;

  function panelWidth() {
    return sidebar ? sidebar.getBoundingClientRect().width || 280 : 280;
  }

  /**
   * Prujina tugagach: avval holat o'zgaradi, keyin inline uslublar olib
   * tashlanadi. Tartib muhim — teskarisida CSS panelni bir kadrga ochiq holatga
   * qaytarib, sakrash hosil qiladi.
   */
  function finishDrag(state) {
    if (state.settleTo === "closed") setDrawer(false);
    root.removeAttribute("data-drawer-dragging");
    sidebar.style.removeProperty("translate");
    if (backdrop) backdrop.style.removeProperty("opacity");
    if (drag === state) drag = null;
  }

  function beginTracking(state, event) {
    state.claimed = true;
    root.setAttribute("data-drawer-dragging", "");

    state.spring = Fluid.spring({
      from: state.offset,
      damping: 0.85,
      response: 0.3,
      onUpdate: function (value) {
        sidebar.style.translate = value + "px 0";
        if (backdrop) {
          backdrop.style.opacity = String(Math.max(0, Math.min(1, 1 + value / state.width)));
        }
      },
      onRest: function () {
        finishDrag(state);
      }
    });

    try {
      sidebar.setPointerCapture(event.pointerId);
    } catch (e) {
      /* Ushlab turish qulaylik — usiz ham kuzatuv ishlaydi. */
    }
  }

  function onPointerDown(event) {
    if (!sidebar || !mobile() || !drawerOpen()) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target.closest && event.target.closest("dialog")) return;

    var inPanel = sidebar.contains(event.target);
    var onBackdrop = backdrop && event.target === backdrop;
    if (!inPanel && !onBackdrop) return;

    drag = {
      startX: event.clientX,
      startY: event.clientY,
      width: panelWidth(),
      offset: 0,
      grabDx: 0,
      claimed: false,
      settleTo: "open",
      pointerId: event.pointerId,
      track: Fluid.tracker(),
      spring: null
    };
    drag.track.push(0, event.timeStamp);
  }

  function onPointerMove(event) {
    var state = drag;
    if (!state || event.pointerId !== state.pointerId) return;

    var dx = event.clientX - state.startX;
    var dy = event.clientY - state.startY;

    if (!state.claimed) {
      /* Vertikal harakat menyuni aylantirish uchun — uni o'zimizga olmaymiz. */
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy)) {
        if (Math.abs(dy) > 12) drag = null;
        return;
      }
      /* Chegara paneldan ayriladi: aks holda panel harakat boshlanishi bilan
         barmoq ostiga 10px sakrab kelardi. */
      state.grabDx = dx;
      beginTracking(state, event);
    }

    var travel = dx - state.grabDx;

    /* Chapga — barmoq ortidan 1:1. O'ngga — ochiq holatdan narida hech narsa
       yo'q, shuning uchun qarshilik ortib boradi. */
    state.offset = travel <= 0 ? Math.max(-state.width, travel) : Fluid.rubberband(travel, state.width);
    state.track.push(state.offset, event.timeStamp);
    state.spring.set(state.offset);
    if (event.cancelable) event.preventDefault();
  }

  function onPointerUp(event) {
    var state = drag;
    if (!state || event.pointerId !== state.pointerId) return;
    if (!state.claimed) {
      drag = null;
      return;
    }

    /* Surishdan keyin keladigan click havolani ochib yubormasligi kerak. */
    swallowClick = true;

    var velocity = state.track.velocity();
    /* Qayerda to'xtagani emas, qayerga ketayotgani muhim. */
    var projected = state.offset + Fluid.project(velocity);
    var closing = projected < -state.width * CLOSE_RATIO || velocity < -CLOSE_VELOCITY;

    state.settleTo = closing ? "closed" : "open";
    state.spring.to(closing ? -state.width : 0, velocity);
  }

  /* ── Izoh (tooltip) ─────────────────────────────────────────────────────── */

  var tooltip = null;

  function showTooltip(target) {
    if (!collapsed() || mobile()) return;

    if (!tooltip) {
      tooltip = document.createElement("div");
      tooltip.id = "sidebar-tooltip";
      tooltip.setAttribute("role", "presentation");
      document.body.appendChild(tooltip);
    }
    tooltip.textContent = target.getAttribute("data-tooltip");
    tooltip.setAttribute("data-visible", "");

    var box = target.getBoundingClientRect();
    tooltip.style.left = box.right + 14 + "px";
    tooltip.style.top = box.top + box.height / 2 - tooltip.offsetHeight / 2 + "px";
  }

  function hideTooltip() {
    if (tooltip) tooltip.removeAttribute("data-visible");
  }

  /* ── Ichki menyu ────────────────────────────────────────────────────────── */

  function toggleSubmenu(button) {
    var group = button.closest("[data-submenu-group]");
    if (!group) return;

    /* Yig'ilgan panelda ichki menyuga joy yo'q — avval panelni yoyamiz. */
    if (collapsed() && !mobile()) {
      setCollapsed(false);
      hideTooltip();
      group.setAttribute("data-open", "open");
    } else if (group.hasAttribute("data-open")) {
      group.removeAttribute("data-open");
    } else {
      group.setAttribute("data-open", "open");
    }

    button.setAttribute("aria-expanded", String(group.hasAttribute("data-open")));
  }

  /* ── Yuqori panel chekkasi ──────────────────────────────────────────────── */

  var scrollQueued = false;

  function syncScrolled() {
    scrollQueued = false;
    if (window.scrollY > 4) root.setAttribute("data-scrolled", "");
    else root.removeAttribute("data-scrolled");
  }

  function queueScrollSync() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(syncScrolled);
  }

  /* ── Hodisalar ──────────────────────────────────────────────────────────── */

  document.addEventListener(
    "click",
    function (event) {
      if (!swallowClick) return;
      swallowClick = false;
      event.stopPropagation();
      event.preventDefault();
    },
    true
  );

  /* Surish click hosil qilmasa ham bayroq osilib qolmasligi kerak. */
  document.addEventListener("pointerdown", function () {
    swallowClick = false;
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    if (target.closest("[data-sidebar-toggle]")) {
      setCollapsed(!collapsed());
      hideTooltip();
      return;
    }
    var toggle = target.closest("[data-submenu-toggle]");
    if (toggle) {
      toggleSubmenu(toggle);
      return;
    }
    if (target.closest("[data-sidebar-open]")) {
      setDrawer(true);
      return;
    }
    if (target.closest("[data-sidebar-close]")) {
      setDrawer(false);
      return;
    }
    /* Mobil panelda havola bosilsa panel o'zi yopiladi. */
    if (target.closest("#sidebar a[href]")) setDrawer(false, { silent: true });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Tab") {
      trapFocus(event);
      return;
    }
    if (event.key !== "Escape") return;
    if (document.querySelector("dialog[open]")) return;
    setDrawer(false);
    hideTooltip();
  });

  document.addEventListener("mouseover", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    target = target.closest("#sidebar [data-tooltip]");
    if (target) showTooltip(target);
    else hideTooltip();
  });

  document.addEventListener("focusin", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    target = target.closest("#sidebar [data-tooltip]");
    if (target) showTooltip(target);
    else hideTooltip();
  });

  if (sidebar) {
    sidebar.addEventListener("pointerdown", onPointerDown);
    sidebar.addEventListener("pointermove", onPointerMove);
    sidebar.addEventListener("pointerup", onPointerUp);
    sidebar.addEventListener("pointercancel", onPointerUp);
  }
  if (backdrop) {
    backdrop.addEventListener("pointerdown", onPointerDown);
    backdrop.addEventListener("pointermove", onPointerMove);
    backdrop.addEventListener("pointerup", onPointerUp);
    backdrop.addEventListener("pointercancel", onPointerUp);
  }

  window.addEventListener("scroll", queueScrollSync, { passive: true });
  window.addEventListener("scroll", hideTooltip, true);

  window.addEventListener("resize", function () {
    hideTooltip();
    if (!mobile()) setDrawer(false, { silent: true });
    syncInert();
  });

  syncInert();
  syncCollapseLabel();
  syncScrolled();
  if (opener) opener.setAttribute("aria-expanded", "false");
})();
