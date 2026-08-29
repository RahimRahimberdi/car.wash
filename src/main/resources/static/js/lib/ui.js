/**
 * Shared interface behaviour: dialogs, sheets, scrollable regions, field errors.
 *
 * These live here rather than in each page script because the three settings
 * pages were already three copies of the same interactions, and every fix that
 * only lands in one of them is a consistency bug waiting to happen.
 *
 * Depends on /js/lib/motion.js.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;
  var root = document.documentElement;
  var PHONE = window.matchMedia ? window.matchMedia("(max-width: 39.9375rem)") : null;

  function phone() {
    return !!(PHONE && PHONE.matches);
  }

  /* ── Dialogs ──────────────────────────────────────────────────────────────
     Two things the native element does not do on its own: grow out of the
     control that opened it, and let the page behind it recede. */

  /** Marks <html> while anything is open, so the shell can be pushed back. */
  function syncModalState() {
    if (document.querySelector("dialog[open]")) root.setAttribute("data-modal", "");
    else root.removeAttribute("data-modal");
  }

  /**
   * Points the dialog's transform-origin at the element that opened it, as a
   * percentage of the dialog's own box, so the two are spatially connected.
   */
  function anchorTo(dialog, trigger) {
    if (!trigger || !trigger.getBoundingClientRect || phone()) {
      dialog.style.removeProperty("--origin");
      return;
    }
    var from = trigger.getBoundingClientRect();
    var x = from.left + from.width / 2;
    var y = from.top + from.height / 2;

    /* The dialog has no box until it is open, so measure against the viewport
       and convert once it is laid out. */
    dialog.style.setProperty("--origin", x + "px " + y + "px");
    requestAnimationFrame(function () {
      var box = dialog.getBoundingClientRect();
      if (!box.width || !box.height) return;
      var px = ((x - box.left) / box.width) * 100;
      var py = ((y - box.top) / box.height) * 100;
      dialog.style.setProperty(
        "--origin",
        Math.max(-50, Math.min(150, px)) + "% " + Math.max(-50, Math.min(150, py)) + "%"
      );
    });
  }

  var dialogApi = {
    open: function (dialog, trigger) {
      if (!dialog || dialog.open) return;
      dialog.style.removeProperty("translate");
      dialog.style.removeProperty("opacity");
      anchorTo(dialog, trigger || document.activeElement);
      dialog.showModal();
      syncModalState();
    },

    close: function (dialog) {
      if (!dialog || !dialog.open) return;
      dialog.close();
    }
  };

  /* `close` does not bubble, but it does propagate through the capture phase. */
  document.addEventListener(
    "close",
    function (event) {
      if (event.target && event.target.tagName === "DIALOG") {
        event.target.removeAttribute("data-dragging");
        /* Inline translate/opacity from a drag-dismiss are deliberately left in
           place: the sheet has already flown off-screen, and clearing them here
           would snap it back into view for the length of the exit transition.
           open() resets them before the next showModal(). */
        syncModalState();
      }
    },
    true
  );

  /* Clicking the area outside the card closes it — <dialog> does not do this
     itself. On a phone the sheet is bottom-anchored, so the empty space above
     it is still the dialog element, and tapping there dismisses too. */
  document.addEventListener("click", function (event) {
    var dialog = event.target;
    if (!dialog || dialog.tagName !== "DIALOG" || !dialog.open) return;
    if (dialog.hasAttribute("data-dragging")) return;
    dialog.close();
  });

  /* ── Sheet drag-to-dismiss ────────────────────────────────────────────────
     Phone only, and only from the header, so dragging never competes with the
     form fields or the scrolling body. The panel tracks the finger 1:1, resists
     upward past its resting position, and on release the decision is made from
     the projected landing point rather than from where the finger happened to
     stop. */

  var SHEET_DISMISS_RATIO = 0.35;
  var SHEET_DISMISS_VELOCITY = 550;

  function startSheetDrag(dialog, event) {
    var handle = event.target.closest("[data-sheet-handle]");
    if (!handle) return;
    /* Sarlavhadagi yopish tugmasi surish emas, bosish. */
    if (event.target.closest("button, a, input, select, textarea")) return;

    var height = dialog.getBoundingClientRect().height || window.innerHeight;
    var startY = event.clientY;
    var startX = event.clientX;
    var track = Fluid.tracker();
    var claimed = false;
    var grab = 0;
    var offset = 0;
    var dismissing = false;

    var spring = Fluid.spring({
      from: 0,
      damping: 0.85,
      response: 0.32,
      onUpdate: function (value) {
        dialog.style.translate = "0 " + value + "px";
        dialog.style.opacity = String(Math.max(0, 1 - (value / height) * 0.6));
      },
      onRest: function () {
        if (dismissing) {
          /* close() clears data-dragging and the inline styles for us. */
          dialog.close();
          return;
        }
        dialog.removeAttribute("data-dragging");
        dialog.style.removeProperty("translate");
        dialog.style.removeProperty("opacity");
      }
    });

    track.push(0, event.timeStamp);

    /* Capture up front so tracking survives the finger leaving the header —
       the handle is not scrollable, so nothing else needs these events. */
    try {
      handle.setPointerCapture(event.pointerId);
    } catch (e) {
      /* Capture is a nicety; tracking still works without it. */
    }

    function move(moveEvent) {
      var delta = moveEvent.clientY - startY;

      if (!claimed) {
        /* A sideways gesture is not ours. */
        if (Math.abs(delta) < 10 || Math.abs(delta) <= Math.abs(moveEvent.clientX - startX)) return;
        claimed = true;
        /* Absorb the threshold so the sheet does not jump to the finger. */
        grab = delta;
        dialog.setAttribute("data-dragging", "");
      }

      var travel = delta - grab;

      /* Downward follows the finger; upward resists, because there is nothing
         above the resting position to reveal. */
      offset = travel >= 0 ? travel : Fluid.rubberband(travel, height);
      track.push(offset, moveEvent.timeStamp);
      spring.set(offset);
      if (moveEvent.cancelable) moveEvent.preventDefault();
    }

    function end() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      if (!claimed) return;

      /* data-dragging stays on until the spring rests. Removing it here would
         re-arm the CSS transition on `translate`, which then fights the
         per-frame values the spring is writing. */
      var velocity = track.velocity();
      /* Where the flick is going, not where the finger stopped. */
      var projected = offset + Fluid.project(velocity);

      dismissing = projected > height * SHEET_DISMISS_RATIO || velocity > SHEET_DISMISS_VELOCITY;
      spring.to(dismissing ? height : 0, velocity);
    }

    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  }

  document.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse" || !phone()) return;
    var dialog = event.target.closest ? event.target.closest("dialog[open]") : null;
    if (dialog) startSheetDrag(dialog, event);
  });

  /* ── Scrollable regions ───────────────────────────────────────────────────
     A table that runs past the edge of a phone has to say so. data-overflow
     drives a mask in app.css that fades whichever edge still has content. */

  function syncOverflow(el) {
    var slack = el.scrollWidth - el.clientWidth;
    if (slack <= 1) {
      el.removeAttribute("data-overflow");
      return;
    }
    var atStart = el.scrollLeft <= 1;
    var atEnd = el.scrollLeft >= slack - 1;
    el.setAttribute("data-overflow", atStart ? "right" : atEnd ? "left" : "both");
  }

  function watchOverflow(el) {
    if (!el || el.dataset.overflowWatched) return;
    el.dataset.overflowWatched = "1";

    var pending = false;
    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        syncOverflow(el);
      });
    }

    el.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    if (window.ResizeObserver) new ResizeObserver(schedule).observe(el);
    if (window.MutationObserver) {
      new MutationObserver(schedule).observe(el, { childList: true, subtree: true });
    }
    schedule();
  }

  /* ── Header scroll edge ───────────────────────────────────────────────────
     A translucent bar earns an edge only once content is actually passing
     underneath it. Both layouts use #app-header, so this lives here rather
     than in either one. */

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

  window.addEventListener("scroll", queueScrollSync, { passive: true });
  syncScrolled();

  /* ── Password reveal ──────────────────────────────────────────────────────
     Any [data-password-toggle="<input id>"] button, anywhere. Delegated, so it
     works on inputs that only exist once a dialog opens. */

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-password-toggle]");
    if (!button) return;

    var input = document.getElementById(button.getAttribute("data-password-toggle"));
    if (!input) return;

    var revealed = input.type === "password";
    input.type = revealed ? "text" : "password";

    button.setAttribute("aria-pressed", String(revealed));
    button.setAttribute("aria-label", revealed ? "Parolni yashirish" : "Parolni ko'rsatish");
    var icon = button.querySelector("iconsax-icon");
    if (icon) icon.setAttribute("name", revealed ? "eye-slash" : "eye");
  });

  /* ── Field-level errors ───────────────────────────────────────────────────
     A message beside the control it belongs to, and the control itself marked
     invalid — a banner alone leaves a screen reader on a field that reports as
     perfectly fine. The message element is found by convention:
         <p data-error-for="vehicle-model"></p> */

  function messageFor(control) {
    return control && control.id ? document.querySelector('[data-error-for="' + control.id + '"]') : null;
  }

  var field = {
    mark: function (control, message) {
      if (!control) return;
      control.setAttribute("aria-invalid", "true");
      var slot = messageFor(control);
      if (!slot) return;
      slot.textContent = message || "";
      slot.hidden = !message;
      control.setAttribute("aria-describedby", slot.id || (slot.id = control.id + "-error"));
    },

    clear: function (control) {
      if (!control) return;
      control.removeAttribute("aria-invalid");
      control.removeAttribute("aria-describedby");
      var slot = messageFor(control);
      if (slot) {
        slot.hidden = true;
        slot.textContent = "";
      }
    },

    clearAll: function (scope) {
      var controls = (scope || document).querySelectorAll("[aria-invalid]");
      [].forEach.call(controls, function (control) {
        field.clear(control);
      });
    },

    /**
     * Clears a field's error as soon as the user starts fixing it, and
     * re-checks on blur. Nagging while someone is still typing is worse than
     * not checking at all, so validation only re-runs once they leave.
     */
    live: function (control, validate) {
      if (!control || control.dataset.liveValidated) return;
      control.dataset.liveValidated = "1";

      control.addEventListener("input", function () {
        if (control.hasAttribute("aria-invalid")) field.clear(control);
      });
      control.addEventListener("change", function () {
        if (control.hasAttribute("aria-invalid")) field.clear(control);
      });
      control.addEventListener("blur", function () {
        if (!validate) return;
        var message = validate(control.value);
        if (message) field.mark(control, message);
        else field.clear(control);
      });
    }
  };

  /* ── Public surface ───────────────────────────────────────────────────── */

  Fluid.dialog = dialogApi;
  Fluid.watchOverflow = watchOverflow;
  Fluid.field = field;
  Fluid.phone = phone;

  document.addEventListener("DOMContentLoaded", function () {
    [].forEach.call(document.querySelectorAll("[data-overflow-watch]"), watchOverflow);
  });
})();
