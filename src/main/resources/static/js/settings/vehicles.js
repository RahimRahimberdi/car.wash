/**
 * Transportlar sahifasi — /api/vehicle uchun to'liq CRUD.
 *
 * Ishlatilgan endpointlar:
 *   GET    /api/vehicle              ro'yxat (VehicleResponse: id, model, type)
 *   GET    /api/vehicle/types        VehicleType enum qiymatlari
 *   POST   /api/vehicle/save         { model, type }
 *   PUT    /api/vehicle/update/{id}  { model, type }
 *   DELETE /api/vehicle/delete/{id}  (soft delete — isActive = false)
 *
 * Qidiruv va tur bo'yicha saralash brauzerda bajariladi: /api/vehicle/by/type
 * kompaniya va isActive bo'yicha filtrlamaydi, ya'ni begona yozuvlarni ham qaytaradi.
 *
 * Har bir o'zgarishdan keyin ro'yxat serverdan qayta o'qiladi — shuning uchun
 * save/update javobining tanasiga bog'liqlik yo'q.
 */
(function () {
  "use strict";

  var API = "/api/vehicle";

  /* VehicleType enum'ida ko'rsatiladigan nom yo'q, shuning uchun shu yerda. */
  var TYPES = {
    SEDAN: { label: "Sedan", badge: "border-brand-500/25 bg-brand-500/10 text-brand-400" },
    CROSSOVER: { label: "Krossover", badge: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400" },
    SUV: { label: "SUV", badge: "border-amber-500/25 bg-amber-500/10 text-amber-400" },
    MINIVAN: { label: "Miniven", badge: "border-violet-500/25 bg-violet-500/10 text-violet-400" }
  };
  var UNKNOWN_TYPE = { badge: "border-white/[0.09] bg-white/[0.04] text-slate-300" };

  /* Server xabarlari ingliz tilida qaytadi. */
  var SERVER_MESSAGES = {
    "Vehicle already exists": "Bunday model allaqachon qo'shilgan",
    "Vehicle not found": "Transport topilmadi",
    "Model is required": "Model kiritilishi shart",
    "Type is required": "Transport turi tanlanishi shart",
    "User not found": "Foydalanuvchi topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  };

  var ICON_EDIT = '<iconsax-icon name="edit-2" type="linear" size="18"></iconsax-icon>';
  var ICON_TRASH = '<iconsax-icon name="trash" type="linear" size="18"></iconsax-icon>';

  var el = {
    search: document.getElementById("vehicle-search"),
    typeFilter: document.getElementById("vehicle-type-filter"),
    count: document.getElementById("vehicle-count"),
    loading: document.getElementById("vehicle-loading"),
    table: document.getElementById("vehicle-table"),
    rows: document.getElementById("vehicle-rows"),
    empty: document.getElementById("vehicle-empty"),
    emptyTitle: document.getElementById("vehicle-empty-title"),
    emptyText: document.getElementById("vehicle-empty-text"),
    error: document.getElementById("vehicle-error"),
    errorText: document.getElementById("vehicle-error-text"),
    modal: document.getElementById("vehicle-modal"),
    form: document.getElementById("vehicle-form"),
    modalTitle: document.getElementById("vehicle-modal-title"),
    modalText: document.getElementById("vehicle-modal-text"),
    model: document.getElementById("vehicle-model"),
    type: document.getElementById("vehicle-type"),
    submit: document.querySelector("[data-vehicle-submit]"),
    submitLabel: document.querySelector("[data-vehicle-submit-label]"),
    formError: document.getElementById("vehicle-form-error"),
    deleteModal: document.getElementById("vehicle-delete-modal"),
    deleteName: document.getElementById("vehicle-delete-name"),
    deleteConfirm: document.querySelector("[data-vehicle-delete-confirm]"),
    deleteLabel: document.querySelector("[data-vehicle-delete-label]"),
    deleteError: document.getElementById("vehicle-delete-error")
  };

  var vehicles = [];
  var search = "";
  var typeFilter = "";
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

  function typeOf(name) {
    return TYPES[name] || UNKNOWN_TYPE;
  }

  function labelOf(name) {
    if (!name) return "—";
    var known = TYPES[name];
    if (known) return known.label;
    /* Enum'ga yangi qiymat qo'shilsa ham chiroyli ko'rinsin. */
    return name.charAt(0) + name.slice(1).toLowerCase().replace(/_/g, " ");
  }

  function filtered() {
    var query = search.trim().toLowerCase();
    return vehicles.filter(function (vehicle) {
      if (typeFilter && vehicle.type !== typeFilter) return false;
      if (query && String(vehicle.model || "").toLowerCase().indexOf(query) === -1) return false;
      return true;
    });
  }

  function buildRow(vehicle, index) {
    var tr = document.createElement("tr");
    tr.dataset.id = vehicle.id;
    tr.className = "transition hover:bg-white/[0.02]";
    tr.innerHTML =
      '<td class="px-5 py-4 text-sm text-slate-500" data-cell="index"></td>' +
      '<td class="px-5 py-4 text-[15px] font-medium text-white" data-cell="model"></td>' +
      '<td class="px-5 py-4">' +
        '<span data-cell="type" class="inline-flex items-center rounded-lg border px-2.5 py-1 text-[13px] font-medium ' +
          typeOf(vehicle.type).badge + '"></span>' +
      '</td>' +
      '<td class="px-5 py-4">' +
        '<div class="flex items-center justify-end gap-2">' +
          '<button type="button" data-vehicle-edit aria-label="Tahrirlash" ' +
            'class="flex size-9 items-center justify-center rounded-xl border border-white/[0.07] text-slate-400 transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-400">' +
            ICON_EDIT +
          '</button>' +
          '<button type="button" data-vehicle-remove aria-label="Ochirish" ' +
            'class="flex size-9 items-center justify-center rounded-xl border border-white/[0.07] text-slate-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400">' +
            ICON_TRASH +
          '</button>' +
        '</div>' +
      '</td>';

    /* Model nomi foydalanuvchi kiritgan matn — faqat textContent orqali. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="model"]').textContent = vehicle.model || "—";
    tr.querySelector('[data-cell="type"]').textContent = labelOf(vehicle.type);
    return tr;
  }

  function render() {
    var list = filtered();
    var narrowed = list.length !== vehicles.length;

    el.count.textContent = narrowed
      ? list.length + " / " + vehicles.length + " ta"
      : vehicles.length + " ta";

    if (!list.length) {
      if (vehicles.length) {
        el.emptyTitle.textContent = "Natija topilmadi";
        el.emptyText.textContent = "Qidiruv yoki tur bo'yicha saralashni o'zgartirib ko'ring.";
      } else {
        el.emptyTitle.textContent = "Hozircha transport qo'shilmagan";
        el.emptyText.textContent =
          "Birinchi transport modelini qo'shing — u buyurtma va narx ro'yxatlarida ishlatiladi.";
      }
      show("empty");
      return;
    }

    var rows = document.createDocumentFragment();
    list.forEach(function (vehicle, index) {
      rows.appendChild(buildRow(vehicle, index));
    });
    el.rows.replaceChildren(rows);
    show("table");
  }

  /* ── Yuklash ────────────────────────────────────────────────────────────── */

  function fillTypeOptions(types) {
    el.typeFilter.replaceChildren(new Option("Barcha turlar", ""));
    el.type.replaceChildren(new Option("Turini tanlang", ""));
    types.forEach(function (name) {
      el.typeFilter.appendChild(new Option(labelOf(name), name));
      el.type.appendChild(new Option(labelOf(name), name));
    });
    el.typeFilter.value = typeFilter;
  }

  async function loadTypes() {
    try {
      var types = await request(API + "/types");
      fillTypeOptions(Array.isArray(types) && types.length ? types : Object.keys(TYPES));
    } catch (error) {
      if (expired) return;
      /* Ro'yxat yuklanmasa ham forma ishlashi kerak. */
      fillTypeOptions(Object.keys(TYPES));
    }
  }

  async function load() {
    show("loading");
    try {
      var data = await request(API);
      vehicles = Array.isArray(data) ? data : [];
      render();
    } catch (error) {
      if (expired) return;
      el.errorText.textContent = error.message;
      el.count.textContent = "—";
      show("error");
    }
  }

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function openForm(vehicle) {
    editing = vehicle || null;

    el.modalTitle.textContent = editing ? "Transportni tahrirlash" : "Yangi transport";
    el.modalText.textContent = editing
      ? "Model nomi yoki turini o'zgartiring"
      : "Model nomi va turini kiriting";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";
    el.model.value = editing ? editing.model || "" : "";
    el.type.value = editing ? editing.type || "" : "";
    alertIn(el.formError, null);

    el.modal.showModal();
    el.model.focus();
  }

  function setBusy(button, label, busy, text) {
    button.disabled = busy;
    label.textContent = busy ? "Saqlanmoqda..." : text;
  }

  async function submitForm(event) {
    event.preventDefault();

    var payload = { model: el.model.value.trim(), type: el.type.value };
    if (!payload.model) {
      alertIn(el.formError, "Model kiritilishi shart");
      el.model.focus();
      return;
    }
    if (!payload.type) {
      alertIn(el.formError, "Transport turini tanlang");
      el.type.focus();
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
      notify("success", "«" + payload.model + "» " + (editing ? "yangilandi" : "qo'shildi"));
      await load();
    } catch (error) {
      if (!expired) alertIn(el.formError, error.message);
    } finally {
      setBusy(el.submit, el.submitLabel, false, action);
    }
  }

  /* ── O'chirish ──────────────────────────────────────────────────────────── */

  function askDelete(vehicle) {
    removing = vehicle;
    el.deleteName.textContent = "«" + (vehicle.model || "—") + "»";
    alertIn(el.deleteError, null);
    el.deleteModal.showModal();
  }

  async function confirmDelete() {
    if (!removing) return;

    var target = removing;
    alertIn(el.deleteError, null);
    el.deleteConfirm.disabled = true;
    el.deleteLabel.textContent = "O'chirilmoqda...";
    try {
      await request(API + "/delete/" + target.id, { method: "DELETE" });
      removing = null;
      el.deleteModal.close();
      notify("success", "«" + (target.model || "") + "» o'chirildi");
      await load();
    } catch (error) {
      if (!expired) alertIn(el.deleteError, error.message);
    } finally {
      el.deleteConfirm.disabled = false;
      el.deleteLabel.textContent = "O'chirish";
    }
  }

  /* ── Hodisalar ──────────────────────────────────────────────────────────── */

  el.search.addEventListener("input", function () {
    search = el.search.value;
    if (!el.error.hidden) return;
    render();
  });

  el.typeFilter.addEventListener("change", function () {
    typeFilter = el.typeFilter.value;
    if (!el.error.hidden) return;
    render();
  });

  el.form.addEventListener("submit", submitForm);

  el.rows.addEventListener("click", function (event) {
    var row = event.target.closest("tr[data-id]");
    if (!row) return;

    var vehicle = vehicles.find(function (item) {
      return String(item.id) === row.dataset.id;
    });
    if (!vehicle) return;

    if (event.target.closest("[data-vehicle-edit]")) openForm(vehicle);
    else if (event.target.closest("[data-vehicle-remove]")) askDelete(vehicle);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    if (target.closest("[data-vehicle-create]")) openForm(null);
    else if (target.closest("[data-vehicle-cancel]")) el.modal.close();
    else if (target.closest("[data-vehicle-delete-cancel]")) el.deleteModal.close();
    else if (target.closest("[data-vehicle-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-vehicle-reload]")) load();
  });

  /* Fon bosilganda oyna yopiladi (<dialog> o'zi buni qilmaydi). */
  [el.modal, el.deleteModal].forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
  });

  loadTypes().then(load);
})();
