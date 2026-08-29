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
 *
 * Ro'yxat va forma ma'lumotlari parallel yuklanadi: jadval turlar ro'yxatini
 * kutib turmaydi, chunki unga turlar kerak emas.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;
  var API = "/api/vehicle";

  /* VehicleType enum'ida ko'rsatiladigan nom yo'q, shuning uchun shu yerda. */
  var TYPES = {
    SEDAN: { label: "Sedan", badge: "border-brand-500/25 bg-brand-500/10 text-brand-400" },
    CROSSOVER: { label: "Krossover", badge: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400" },
    SUV: { label: "SUV", badge: "border-amber-500/25 bg-amber-500/10 text-amber-400" },
    MINIVAN: { label: "Miniven", badge: "border-violet-500/25 bg-violet-500/10 text-violet-400" }
  };
  var UNKNOWN_TYPE = { badge: "border-line bg-white/[0.04] text-slate-300" };

  /* Server xabarlari ingliz tilida qaytadi. */
  var api = Fluid.apiClient({
    "Vehicle already exists": "Bunday model allaqachon qo'shilgan",
    "Vehicle not found": "Transport topilmadi",
    "Model is required": "Model kiritilishi shart",
    "Type is required": "Transport turi tanlanishi shart",
    "User not found": "Foydalanuvchi topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  });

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
    noResults: document.getElementById("vehicle-no-results"),
    noResultsText: document.getElementById("vehicle-no-results-text"),
    error: document.getElementById("vehicle-error"),
    errorTitle: document.getElementById("vehicle-error-title"),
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

  function filtering() {
    return !!(search.trim() || typeFilter);
  }

  function buildRow(vehicle, index) {
    var name = vehicle.model || "Nomsiz";
    var tr = document.createElement("tr");
    tr.dataset.id = vehicle.id;
    tr.className = "transition hover:bg-white/[0.02]";
    tr.innerHTML =
      '<td class="px-5 py-4 text-sm tabular-nums text-subtle" data-cell="index"></td>' +
      '<td class="px-5 py-4 text-base font-medium text-white" data-cell="model"></td>' +
      '<td class="px-5 py-4">' +
        '<span data-cell="type" class="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ' +
          typeOf(vehicle.type).badge + '"></span>' +
      '</td>' +
      '<td class="px-5 py-4">' +
        /* gap-3 — `tap` bilan kengaytirilgan bosish maydonlari bir-birining
           ustiga tushmasligi uchun eng kichik masofa. */
        '<div class="flex items-center justify-end gap-3">' +
          '<button type="button" data-vehicle-edit ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-400">' +
            ICON_EDIT +
          '</button>' +
          '<button type="button" data-vehicle-remove ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400">' +
            ICON_TRASH +
          '</button>' +
        '</div>' +
      '</td>';

    /* Model nomi foydalanuvchi kiritgan matn — faqat textContent orqali.
       Yorliqqa nom ham qo'shiladi: ekran o'quvchida tugmalar bo'ylab yurgan
       foydalanuvchi qaysi qatorda turganini bilsin. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="model"]').textContent = name;
    tr.querySelector('[data-cell="type"]').textContent = labelOf(vehicle.type);
    tr.querySelector("[data-vehicle-edit]").setAttribute("aria-label", name + " — tahrirlash");
    tr.querySelector("[data-vehicle-remove]").setAttribute("aria-label", name + " — o'chirish");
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
        el.noResultsText.textContent = search.trim()
          ? "«" + search.trim() + "» so'roviga mos transport yo'q."
          : "Tanlangan turdagi transport yo'q.";
        show("no-results");
      } else {
        show("empty");
      }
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
    el.typeFilter.disabled = false;
  }

  async function loadTypes() {
    try {
      var types = await api.request(API + "/types");
      fillTypeOptions(Array.isArray(types) && types.length ? types : Object.keys(TYPES));
    } catch (error) {
      if (api.expired()) return;
      /* Ro'yxat yuklanmasa ham forma ishlashi kerak. */
      fillTypeOptions(Object.keys(TYPES));
    }
  }

  async function load() {
    show("loading");
    try {
      var data = await api.request(API);
      vehicles = Array.isArray(data) ? data : [];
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

  function checkModel(value) {
    if (!String(value || "").trim()) return "Model kiritilishi shart";
    return null;
  }

  function checkType(value) {
    if (!value) return "Transport turini tanlang";
    return null;
  }

  /* Yozayotganda to'xtatib turmaydi: xato faqat maydondan chiqqanda tekshiriladi
     va tuzatish boshlanishi bilan o'chadi. */
  Fluid.field.live(el.model, checkModel);
  Fluid.field.live(el.type, checkType);

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function openForm(vehicle, trigger) {
    editing = vehicle || null;

    el.modalTitle.textContent = editing ? "Transportni tahrirlash" : "Yangi transport";
    el.modalText.textContent = editing
      ? "Model nomi yoki turini o'zgartiring"
      : "Model nomi va turini kiriting";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";
    el.model.value = editing ? editing.model || "" : "";
    el.type.value = editing ? editing.type || "" : "";
    alertIn(el.formError, null);
    Fluid.field.clearAll(el.form);

    Fluid.dialog.open(el.modal, trigger);
    el.model.focus();
  }

  function setBusy(button, label, busy, text, busyText) {
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
    label.textContent = busy ? busyText : text;
  }

  async function submitForm(event) {
    event.preventDefault();

    var payload = { model: el.model.value.trim(), type: el.type.value };

    /* Xato o'z maydoni yonida chiqadi — pastdagi bitta banner foydalanuvchini
       qaysi maydon aybdorligini taxmin qilishga majburlaydi. */
    var problems = [
      { control: el.model, message: checkModel(payload.model) },
      { control: el.type, message: checkType(payload.type) }
    ].filter(function (item) {
      return item.message;
    });

    if (problems.length) {
      problems.forEach(function (item) {
        Fluid.field.mark(item.control, item.message);
      });
      problems[0].control.focus();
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
      notify("success", "«" + payload.model + "» " + (adding ? "qo'shildi" : "yangilandi"));
      await load();
    } catch (error) {
      if (!api.expired()) alertIn(el.formError, error.message);
    } finally {
      setBusy(el.submit, el.submitLabel, false, action, busyText);
    }
  }

  /* ── O'chirish ──────────────────────────────────────────────────────────── */

  function askDelete(vehicle, trigger) {
    removing = vehicle;
    el.deleteName.textContent = "«" + (vehicle.model || "—") + "»";
    alertIn(el.deleteError, null);
    Fluid.dialog.open(el.deleteModal, trigger);
  }

  async function confirmDelete() {
    if (!removing) return;

    var target = removing;
    alertIn(el.deleteError, null);
    setBusy(el.deleteConfirm, el.deleteLabel, true, "O'chirish", "O'chirilmoqda...");
    try {
      await api.request(API + "/delete/" + target.id, { method: "DELETE" });
      removing = null;
      Fluid.dialog.close(el.deleteModal);
      notify("success", "«" + (target.model || "") + "» o'chirildi");
      await load();
    } catch (error) {
      if (!api.expired()) alertIn(el.deleteError, error.message);
    } finally {
      setBusy(el.deleteConfirm, el.deleteLabel, false, "O'chirish", "O'chirilmoqda...");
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

    var edit = event.target.closest("[data-vehicle-edit]");
    var remove = event.target.closest("[data-vehicle-remove]");
    if (edit) openForm(vehicle, edit);
    else if (remove) askDelete(vehicle, remove);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var create = target.closest("[data-vehicle-create]");
    if (create) {
      openForm(null, create);
      return;
    }
    if (target.closest("[data-vehicle-cancel]")) Fluid.dialog.close(el.modal);
    else if (target.closest("[data-vehicle-delete-cancel]")) Fluid.dialog.close(el.deleteModal);
    else if (target.closest("[data-vehicle-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-vehicle-reload]")) load();
    else if (target.closest("[data-vehicle-clear-filters]")) {
      search = "";
      typeFilter = "";
      el.search.value = "";
      el.typeFilter.value = "";
      render();
      el.search.focus();
    }
  });

  /* Jadval turlar ro'yxatini kutmaydi — ikkalasi ham darrov yo'lga tushadi. */
  load();
  loadTypes();
})();
