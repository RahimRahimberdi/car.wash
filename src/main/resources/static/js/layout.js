/**
 * Yon panel boshqaruvi.
 *
 * Holat <html> elementida saqlanadi, ko'rinish esa app.css da shu holatlarga bog'langan:
 *   data-sidebar="collapsed"      — desktopda panel yig'ilgan (faqat ikonkalar)
 *   data-sidebar-drawer="open"    — mobil qurilmada panel chapdan chiqib turibdi
 *
 * Tugmalar (istalgan sahifada ishlatsa bo'ladi):
 *   [data-sidebar-toggle]  — yig'ish / yoyish
 *   [data-sidebar-open]    — mobil panelni ochish
 *   [data-sidebar-close]   — mobil panelni yopish
 *
 * Yig'ilgan holatda [data-tooltip] bo'lgan qatorlar yonida bo'lim nomi chiqadi.
 */
(function () {
  var root = document.documentElement;
  var DESKTOP = 1024;

  /* ── Holat ──────────────────────────────────────────────────────────────── */

  function collapsed() {
    return root.getAttribute("data-sidebar") === "collapsed";
  }

  function setCollapsed(value) {
    if (value) root.setAttribute("data-sidebar", "collapsed");
    else root.removeAttribute("data-sidebar");
    try {
      localStorage.setItem("sidebar", value ? "collapsed" : "expanded");
    } catch (e) {
      /* localStorage yopiq bo'lsa ham panel ishlayveradi. */
    }
  }

  function setDrawer(open) {
    if (open) root.setAttribute("data-sidebar-drawer", "open");
    else root.removeAttribute("data-sidebar-drawer");
  }

  /* ── Izoh (tooltip) ─────────────────────────────────────────────────────── */

  var tooltip = null;

  function showTooltip(target) {
    if (!collapsed() || window.innerWidth < DESKTOP) return;

    if (!tooltip) {
      tooltip = document.createElement("div");
      tooltip.id = "sidebar-tooltip";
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
    if (collapsed() && window.innerWidth >= DESKTOP) {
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

  /* ── Hodisalar ──────────────────────────────────────────────────────────── */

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
    if (target.closest("#sidebar a[href]")) setDrawer(false);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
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

  window.addEventListener("scroll", hideTooltip, true);

  window.addEventListener("resize", function () {
    hideTooltip();
    if (window.innerWidth >= DESKTOP) setDrawer(false);
  });
})();
