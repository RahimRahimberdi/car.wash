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

  var Fluid = window.Fluid;
  var API = "/api/service/type";

  /* Server xabarlari ingliz tilida qaytadi. */
  var api = Fluid.apiClient({
    "Service type with this title already exists": "Bunday nomli tur allaqachon mavjud",
    "Service type not found": "Xizmat turi topilmadi",
    "User not found": "Foydalanuvchi topilmadi",
    "Company not found": "Kompaniya topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  });

  var ICON_EDIT = '<iconsax-icon name="edit-2" type="linear" size="18"></iconsax-icon>';
  var ICON_TRASH = '<iconsax-icon name="trash" type="linear" size="18"></iconsax-icon>';

  var STATUS = {
    active: { label: "Faol", badge: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400" },
    inactive: { label: "Faol emas", badge: "border-line bg-white/[0.04] text-muted" }
  };

  var el = {
    search: document.getElementById("service-type-search"),
    statusFilter: document.getElementById("service-type-status-filter"),
    count: document.getElementById("service-type-count"),
    loading: document.getElementById("service-type-loading"),
    table: document.getElementById("service-type-table"),
    rows: document.getElementById("service-type-rows"),
    empty: document.getElementById("service-type-empty"),
    noResults: document.getElementById("service-type-no-results"),
    noResultsText: document.getElementById("service-type-no-results-text"),
    error: document.getElementById("service-type-error"),
    errorTitle: document.getElementById("service-type-error-title"),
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

  /* ── Ko'rinish ──────────────────────────────────────────────────────────── */

  function show(view) {
    el.loading.hidden = view !== "loading";
    el.table.hidden = view !== "table";
    el.empty.hidden = view !== "empty";
    el.noResults.hidden = view !== "no-results";
    el.error.hidden = view !== "error";
  }

  /* Modal top-layer'da chiziladi — toast uning ortida qolib ketadi, shuning uchun
     oyna ichidagi (maydonga tegishli bo'lmagan) xatolar shu banner orqali chiqadi. */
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
    var name = type.title || "Nomsiz";
    var tr = document.createElement("tr");
    tr.dataset.id = type.id;
    tr.className = "transition hover:bg-white/[0.02]";
    tr.innerHTML =
      '<td class="px-5 py-4 text-sm tabular-nums text-subtle" data-cell="index"></td>' +
      '<td class="px-5 py-4 text-base font-medium ' + (type.active ? "text-white" : "text-muted") + '" data-cell="title"></td>' +
      '<td class="px-5 py-4">' +
        '<span data-cell="status" class="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ' +
          state.badge + '"></span>' +
      '</td>' +
      '<td class="px-5 py-4">' +
        '<div class="flex items-center justify-end gap-3">' +
          '<button type="button" data-service-type-edit ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-400">' +
            ICON_EDIT +
          '</button>' +
          /* Faol bo'lmagan turni yana faolsizlantirishning ma'nosi yo'q. */
          (type.active
            ? '<button type="button" data-service-type-remove ' +
                'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400">' +
                ICON_TRASH +
              '</button>'
            : '<span class="size-9"></span>') +
        '</div>' +
      '</td>';

    /* Tur nomi foydalanuvchi kiritgan matn — faqat textContent orqali.
       Tugma yorlig'i qatorni ham nomlaydi, va u tugmaning haqiqiy amalini
       aytadi: bu yerda o'chirish emas, faolsizlantirish. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="title"]').textContent = name;
    tr.querySelector('[data-cell="status"]').textContent = state.label;
    tr.querySelector("[data-service-type-edit]").setAttribute("aria-label", name + " — tahrirlash");
    var remove = tr.querySelector("[data-service-type-remove]");
    if (remove) remove.setAttribute("aria-label", name + " — faolsizlantirish");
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
        el.noResultsText.textContent = search.trim()
          ? "«" + search.trim() + "» so'roviga mos tur yo'q."
          : "Tanlangan holatdagi tur yo'q.";
        show("no-results");
      } else {
        show("empty");
      }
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
      var data = await api.request(API);
      types = Array.isArray(data) ? data : [];
      render();
    } catch (error) {
      if (api.expired()) return;
      el.errorTitle.textContent = error.offline ? "Aloqa yo'q" : "Ro'yxatni yuklab bo'lmadi";
      el.errorText.textContent = error.message;
      el.count.textContent = "—";
      show("error");
    }
  }

  /* ── Tekshirish ─────────────────────────────────────────────────────────── */

  function checkTitle(value) {
    var title = String(value || "").trim();
    if (!title) return "Tur nomi kiritilishi shart";

    /* Serverga bormasdan ham aniq bo'ladigan takrorlanish. */
    var duplicate = types.some(function (type) {
      return (!editing || type.id !== editing.id) &&
        String(type.title || "").toLowerCase() === title.toLowerCase();
    });
    if (duplicate) return "Bunday nomli tur allaqachon mavjud";
    return null;
  }

  Fluid.field.live(el.title, checkTitle);

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function openForm(type, trigger) {
    editing = type || null;

    el.modalTitle.textContent = editing ? "Turni tahrirlash" : "Yangi xizmat turi";
    el.modalText.textContent = editing ? "Tur nomini o'zgartiring" : "Tur nomini kiriting";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";
    el.title.value = editing ? editing.title || "" : "";
    alertIn(el.formError, null);
    Fluid.field.clearAll(el.form);

    Fluid.dialog.open(el.modal, trigger);
    el.title.focus();
  }

  function setBusy(button, label, busy, text, busyText) {
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
    label.textContent = busy ? busyText : text;
  }

  async function submitForm(event) {
    event.preventDefault();

    var payload = { title: el.title.value.trim() };
    var problem = checkTitle(payload.title);
    if (problem) {
      Fluid.field.mark(el.title, problem);
      el.title.focus();
      return;
    }

    var adding = !editing;
    var action = adding ? "Qo'shish" : "Saqlash";
    var busyText = adding ? "Qo'shilmoqda..." : "Saqlanmoqda...";
    alertIn(el.formError, null);
    setBusy(el.submit, el.submitLabel, true, action, busyText);
    try {
      if (editing) {
        await api.request(API + "/update/" + editing.id, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await api.request(API + "/save", { method: "POST", body: JSON.stringify(payload) });
      }
      Fluid.dialog.close(el.modal);
      notify("success", "«" + payload.title + "» " + (adding ? "qo'shildi" : "yangilandi"));
      await load();
    } catch (error) {
      if (!api.expired()) alertIn(el.formError, error.message);
    } finally {
      setBusy(el.submit, el.submitLabel, false, action, busyText);
    }
  }

  /* ── Faolsizlantirish ───────────────────────────────────────────────────── */

  function askDelete(type, trigger) {
    removing = type;
    el.deleteName.textContent = "«" + (type.title || "—") + "»";
    alertIn(el.deleteError, null);
    Fluid.dialog.open(el.deleteModal, trigger);
  }

  async function confirmDelete() {
    if (!removing) return;

    var target = removing;
    alertIn(el.deleteError, null);
    setBusy(el.deleteConfirm, el.deleteLabel, true, "Faolsizlantirish", "Bajarilmoqda...");
    try {
      await api.request(API + "/delete/" + target.id, { method: "DELETE" });
      removing = null;
      Fluid.dialog.close(el.deleteModal);
      notify("success", "«" + (target.title || "") + "» faolsizlantirildi");
      await load();
    } catch (error) {
      if (!api.expired()) alertIn(el.deleteError, error.message);
    } finally {
      setBusy(el.deleteConfirm, el.deleteLabel, false, "Faolsizlantirish", "Bajarilmoqda...");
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

    var edit = event.target.closest("[data-service-type-edit]");
    var remove = event.target.closest("[data-service-type-remove]");
    if (edit) openForm(type, edit);
    else if (remove) askDelete(type, remove);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var create = target.closest("[data-service-type-create]");
    if (create) {
      openForm(null, create);
      return;
    }
    if (target.closest("[data-service-type-cancel]")) Fluid.dialog.close(el.modal);
    else if (target.closest("[data-service-type-delete-cancel]")) Fluid.dialog.close(el.deleteModal);
    else if (target.closest("[data-service-type-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-service-type-reload]")) load();
    else if (target.closest("[data-service-type-clear-filters]")) {
      search = "";
      statusFilter = "";
      el.search.value = "";
      el.statusFilter.value = "";
      render();
      el.search.focus();
    }
  });

  load();
})();
