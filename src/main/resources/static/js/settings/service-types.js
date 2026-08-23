/**
 * Xizmat turlari sahifasi — /api/service/type uchun to'liq CRUD.
 *
 * Ishlatilgan endpointlar (ServiceTypeResource):
 *   GET    /api/service/type              ro'yxat (ServiceTypeResponse: id, title, active)
 *   POST   /api/service/type/save         { title }
 *   PUT    /api/service/type/update/{id}  { title }
 *   DELETE /api/service/type/delete/{id}  soft delete — active = false
 *
 * `GET /by/active?active=` ataylab ishlatilmadi: `GET /api/service/type` faol va
 * faol bo'lmaganlarini birdek qaytaradi, ya'ni holat bo'yicha saralash uchun
 * ikkinchi so'rov hech narsa bermaydi — filtr brauzerda bajariladi.
 *
 * Muhim: update faqat `title` ni o'zgartiradi, `active` ni emas. Ya'ni
 * faolsizlantirilgan turni interfeys orqali qayta yoqib bo'lmaydi — shuning
 * uchun tasdiqlash oynasida bu haqda ogohlantirish bor va faol bo'lmagan
 * qatorda «o'chirish» tugmasi ko'rsatilmaydi.
 *
 * Har bir o'zgarishdan keyin ro'yxat serverdan qayta o'qiladi — shuning uchun
 * save/update javobining tanasiga bog'liqlik yo'q.
 */
(function () {
  "use strict";

  var API = "/api/service/type";

  /* Server xabarlari ingliz tilida qaytadi. */
  var SERVER_MESSAGES = {
    "Service type with this title already exists": "Bunday nomli tur allaqachon mavjud",
    "Service type not found": "Xizmat turi topilmadi",
    "User not found": "Foydalanuvchi topilmadi",
    "Company not found": "Kompaniya topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  };

  var ICON_EDIT = '<iconsax-icon name="edit-2" type="linear" size="18"></iconsax-icon>';
  var ICON_TRASH = '<iconsax-icon name="trash" type="linear" size="18"></iconsax-icon>';

  var STATUS = {
    active: { label: "Faol", badge: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400" },
    inactive: { label: "Faol emas", badge: "border-white/[0.09] bg-white/[0.04] text-slate-400" }
  };

  var el = {
    search: document.getElementById("service-type-search"),
    statusFilter: document.getElementById("service-type-status-filter"),
    count: document.getElementById("service-type-count"),
    loading: document.getElementById("service-type-loading"),
    table: document.getElementById("service-type-table"),
    rows: document.getElementById("service-type-rows"),
    empty: document.getElementById("service-type-empty"),
    emptyTitle: document.getElementById("service-type-empty-title"),
    emptyText: document.getElementById("service-type-empty-text"),
    error: document.getElementById("service-type-error"),
    errorText: document.getElementById("service-type-error-text"),
    modal: document.getElementById("service-type-modal"),
    form: document.getElementById("service-type-form"),
    modalTitle: document.getElementById("service-type-modal-title"),
    modalText: document.getElementById("service-type-modal-text"),
    title: document.getElementById("service-type-title"),
    submit: document.querySelector("[data-service-type-submit]"),
    submitLabel: document.querySelector("[data-service-type-submit-label]"),
    formError: document.getElementById("service-type-form-error"),
    deleteModal: document.getElementById("service-type-delete-modal"),
    deleteName: document.getElementById("service-type-delete-name"),
    deleteConfirm: document.querySelector("[data-service-type-delete-confirm]"),
    deleteLabel: document.querySelector("[data-service-type-delete-label]"),
    deleteError: document.getElementById("service-type-delete-error")
  };

  var types = [];
  var search = "";
  var statusFilter = "";
  var editing = null;
  var removing = null;
  var expired = false;

  /* ── Server bilan aloqa ─────────────────────────────────────────────────── */

  function describe(payload, status) {
    if (payload && typeof payload.message === "string") {
      return SERVER_MESSAGES[payload.message] || payload.message;
    }
    /* Bean Validation xatolari {maydon: "xabar"} ko'rinishida qaytadi. */
    if (payload && typeof payload === "object") {
      var keys = Object.keys(payload);
      if (keys.length && typeof payload[keys[0]] === "string") return payload[keys[0]];
    }
    return "Server xatosi (" + status + ")";
  }

  async function request(path, options) {
    var response = await fetch(path, Object.assign({
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" }
    }, options));

    var payload = null;
    try {
      payload = await response.json();
    } catch (e) {
      /* Bo'sh yoki JSON bo'lmagan javob. */
    }

    if (response.status === 401 || response.status === 403) {
      if (!expired) {
        expired = true;
        notify("error", "Seans muddati tugagan. Qaytadan kiring.");
        setTimeout(function () {
          window.location.href = "/login";
        }, 1500);
      }
      throw new Error("Seans muddati tugagan");
    }

    if (!response.ok) throw new Error(describe(payload, response.status));
    return payload ? payload.data : null;
  }

  /* ── Ko'rinish ──────────────────────────────────────────────────────────── */

  function show(view) {
    el.loading.hidden = view !== "loading";
    el.table.hidden = view !== "table";
    el.empty.hidden = view !== "empty";
    el.error.hidden = view !== "error";
  }

  /* Modal top-layer'da chiziladi — toast uning ortida qolib ketadi, shuning uchun
     oyna ichidagi xatolar shu banner orqali ko'rsatiladi. */
  function alertIn(banner, message) {
    if (!message) {
      banner.hidden = true;
      return;
    }
    banner.querySelector("[data-text]").textContent = message;
    banner.hidden = false;
  }

  function statusOf(type) {
    return type.active ? STATUS.active : STATUS.inactive;
  }

  function filtered() {
    var query = search.trim().toLowerCase();
    return types.filter(function (type) {
      if (statusFilter === "active" && !type.active) return false;
      if (statusFilter === "inactive" && type.active) return false;
      if (query && String(type.title || "").toLowerCase().indexOf(query) === -1) return false;
      return true;
    });
  }

  function buildRow(type, index) {
    var state = statusOf(type);
    var tr = document.createElement("tr");
    tr.dataset.id = type.id;
    tr.className = "transition hover:bg-white/[0.02]";
    tr.innerHTML =
      '<td class="px-5 py-4 text-sm text-slate-500" data-cell="index"></td>' +
      '<td class="px-5 py-4 text-[15px] font-medium ' + (type.active ? "text-white" : "text-slate-500") + '" data-cell="title"></td>' +
      '<td class="px-5 py-4">' +
        '<span data-cell="status" class="inline-flex items-center rounded-lg border px-2.5 py-1 text-[13px] font-medium ' +
          state.badge + '"></span>' +
      '</td>' +
      '<td class="px-5 py-4">' +
        '<div class="flex items-center justify-end gap-2">' +
          '<button type="button" data-service-type-edit aria-label="Tahrirlash" ' +
            'class="flex size-9 items-center justify-center rounded-xl border border-white/[0.07] text-slate-400 transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-400">' +
            ICON_EDIT +
          '</button>' +
          /* Faol bo'lmagan turni yana faolsizlantirishning ma'nosi yo'q. */
          (type.active
            ? '<button type="button" data-service-type-remove aria-label="Faolsizlantirish" ' +
                'class="flex size-9 items-center justify-center rounded-xl border border-white/[0.07] text-slate-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400">' +
                ICON_TRASH +
              '</button>'
            : '<span class="size-9"></span>') +
        '</div>' +
      '</td>';

    /* Tur nomi foydalanuvchi kiritgan matn — faqat textContent orqali. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="title"]').textContent = type.title || "—";
    tr.querySelector('[data-cell="status"]').textContent = state.label;
    return tr;
  }

  function render() {
    var list = filtered();
    var narrowed = list.length !== types.length;

    el.count.textContent = narrowed
      ? list.length + " / " + types.length + " ta"
      : types.length + " ta";

    if (!list.length) {
      if (types.length) {
        el.emptyTitle.textContent = "Natija topilmadi";
        el.emptyText.textContent = "Qidiruv yoki holat bo'yicha saralashni o'zgartirib ko'ring.";
      } else {
        el.emptyTitle.textContent = "Hozircha xizmat turi qo'shilmagan";
        el.emptyText.textContent =
          "Birinchi turni qo'shing — har bir xizmat aynan shu turlardan biriga biriktiriladi.";
      }
      show("empty");
      return;
    }

    var rows = document.createDocumentFragment();
    list.forEach(function (type, index) {
      rows.appendChild(buildRow(type, index));
    });
    el.rows.replaceChildren(rows);
    show("table");
  }

  /* ── Yuklash ────────────────────────────────────────────────────────────── */

  async function load() {
    show("loading");
    try {
      var data = await request(API);
      types = Array.isArray(data) ? data : [];
      render();
    } catch (error) {
      if (expired) return;
      el.errorText.textContent = error.message;
      el.count.textContent = "—";
      show("error");
    }
  }

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function openForm(type) {
    editing = type || null;

    el.modalTitle.textContent = editing ? "Turni tahrirlash" : "Yangi xizmat turi";
    el.modalText.textContent = editing ? "Tur nomini o'zgartiring" : "Tur nomini kiriting";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";
    el.title.value = editing ? editing.title || "" : "";
    alertIn(el.formError, null);

    el.modal.showModal();
    el.title.focus();
  }

  function setBusy(button, label, busy, text) {
    button.disabled = busy;
    label.textContent = busy ? "Saqlanmoqda..." : text;
  }

  async function submitForm(event) {
    event.preventDefault();

    var payload = { title: el.title.value.trim() };
    if (!payload.title) {
      alertIn(el.formError, "Tur nomi kiritilishi shart");
      el.title.focus();
      return;
    }

    /* Serverga bormasdan ham aniq bo'ladigan takrorlanish. */
    var duplicate = types.some(function (type) {
      return (!editing || type.id !== editing.id) &&
        String(type.title || "").toLowerCase() === payload.title.toLowerCase();
    });
    if (duplicate) {
      alertIn(el.formError, "Bunday nomli tur allaqachon mavjud");
      el.title.focus();
      return;
    }

    var action = editing ? "Saqlash" : "Qo'shish";
    alertIn(el.formError, null);
    setBusy(el.submit, el.submitLabel, true, action);
    try {
      if (editing) {
        await request(API + "/update/" + editing.id, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await request(API + "/save", { method: "POST", body: JSON.stringify(payload) });
      }
      el.modal.close();
      notify("success", "«" + payload.title + "» " + (editing ? "yangilandi" : "qo'shildi"));
      await load();
    } catch (error) {
      if (!expired) alertIn(el.formError, error.message);
    } finally {
      setBusy(el.submit, el.submitLabel, false, action);
    }
  }

  /* ── Faolsizlantirish ───────────────────────────────────────────────────── */

  function askDelete(type) {
    removing = type;
    el.deleteName.textContent = "«" + (type.title || "—") + "»";
    alertIn(el.deleteError, null);
    el.deleteModal.showModal();
  }

  async function confirmDelete() {
    if (!removing) return;

    var target = removing;
    alertIn(el.deleteError, null);
    el.deleteConfirm.disabled = true;
    el.deleteLabel.textContent = "Bajarilmoqda...";
    try {
      await request(API + "/delete/" + target.id, { method: "DELETE" });
      removing = null;
      el.deleteModal.close();
      notify("success", "«" + (target.title || "") + "» faolsizlantirildi");
      await load();
    } catch (error) {
      if (!expired) alertIn(el.deleteError, error.message);
    } finally {
      el.deleteConfirm.disabled = false;
      el.deleteLabel.textContent = "Faolsizlantirish";
    }
  }

  /* ── Hodisalar ──────────────────────────────────────────────────────────── */

  el.search.addEventListener("input", function () {
    search = el.search.value;
    if (!el.error.hidden) return;
    render();
  });

  el.statusFilter.addEventListener("change", function () {
    statusFilter = el.statusFilter.value;
    if (!el.error.hidden) return;
    render();
  });

  el.form.addEventListener("submit", submitForm);

  el.rows.addEventListener("click", function (event) {
    var row = event.target.closest("tr[data-id]");
    if (!row) return;

    var type = types.find(function (item) {
      return String(item.id) === row.dataset.id;
    });
    if (!type) return;

    if (event.target.closest("[data-service-type-edit]")) openForm(type);
    else if (event.target.closest("[data-service-type-remove]")) askDelete(type);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    if (target.closest("[data-service-type-create]")) openForm(null);
    else if (target.closest("[data-service-type-cancel]")) el.modal.close();
    else if (target.closest("[data-service-type-delete-cancel]")) el.deleteModal.close();
    else if (target.closest("[data-service-type-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-service-type-reload]")) load();
  });

  /* Fon bosilganda oyna yopiladi (<dialog> o'zi buni qilmaydi). */
  [el.modal, el.deleteModal].forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
  });

  load();
})();
