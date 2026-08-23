/**
 * Xizmatlar sahifasi — /api/service uchun to'liq CRUD.
 *
 * Ishlatilgan endpointlar:
 *   GET    /api/service                      ro'yxat (ServiceResponse)
 *   POST   /api/service/save                 { title, serviceTypeId, servicePrice: [...] }
 *   PUT    /api/service/update/{id}          o'sha tana — narxlar to'liq almashtiriladi
 *   DELETE /api/service/delete/{id}          xizmat + uning narxlari o'chadi
 *   GET    /api/service/type/by/active?active=true   forma uchun turlar ro'yxati
 *   GET    /api/vehicle                      forma uchun modellar ro'yxati (faqat faollari)
 *   GET    /api/vehicle/types                VehicleType enum qiymatlari
 *
 * DTO nomlaridagi farqga e'tibor bering: so'rov `servicePrice`, javob esa
 * `servicePrices` deb ataladi (ServiceRequest / ServiceResponse).
 *
 * Serverdagi qoida (ServiceServiceImpl.createServicePrice): har bir narxda yo
 * `vehicleType`, yo `vehicleId` bo'ladi — ikkalasi birga ham, ikkalasi bo'sh ham
 * bo'lmaydi. Forma shu qoidani "kind" ro'yxati orqali majburlaydi.
 *
 * update() eski narxlarni o'chirib, so'rovdagilarini qaytadan yozadi — shuning
 * uchun tahrirlashda forma mavjud narxlarni to'liq ko'rsatishi shart, aks holda
 * ko'rsatilmagani yo'qoladi.
 *
 * Har bir o'zgarishdan keyin ro'yxat serverdan qayta o'qiladi.
 */
(function () {
  "use strict";

  var API = "/api/service";
  var TYPE_API = "/api/service/type";
  var VEHICLE_API = "/api/vehicle";

  /* VehicleType enum'ida ko'rsatiladigan nom yo'q, shuning uchun shu yerda
     (/js/settings/vehicles.js dagi ro'yxat bilan bir xil). */
  var VEHICLE_TYPES = {
    SEDAN: { label: "Sedan", badge: "border-brand-500/25 bg-brand-500/10 text-brand-400" },
    CROSSOVER: { label: "Krossover", badge: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400" },
    SUV: { label: "SUV", badge: "border-amber-500/25 bg-amber-500/10 text-amber-400" },
    MINIVAN: { label: "Miniven", badge: "border-violet-500/25 bg-violet-500/10 text-violet-400" }
  };
  var UNKNOWN_TYPE = { badge: "border-white/[0.09] bg-white/[0.04] text-slate-300" };
  var VEHICLE_BADGE = "border-sky-500/25 bg-sky-500/10 text-sky-300";

  /* Server xabarlari ingliz tilida qaytadi. */
  var SERVER_MESSAGES = {
    "Service with this title already exists": "Bunday nomli xizmat allaqachon mavjud",
    "Service not found": "Xizmat topilmadi",
    "Service type not found": "Xizmat turi topilmadi",
    "Vehicle not found": "Transport topilmadi",
    "Specify either vehicleId or vehicleType, not both": "Narx uchun yo transport turi, yo aniq model tanlanadi",
    "Either vehicleId or vehicleType must be specified": "Har bir narx uchun transport turi yoki model tanlanishi shart",
    "User not found": "Foydalanuvchi topilmadi",
    "Company not found": "Kompaniya topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  };

  var ICON_EDIT = '<iconsax-icon name="edit-2" type="linear" size="18"></iconsax-icon>';
  var ICON_TRASH = '<iconsax-icon name="trash" type="linear" size="18"></iconsax-icon>';
  var ICON_CHEVRON = '<iconsax-icon name="arrow-down-01" type="linear" size="16"></iconsax-icon>';

  var el = {
    search: document.getElementById("service-search"),
    typeFilter: document.getElementById("service-type-filter"),
    count: document.getElementById("service-count"),
    loading: document.getElementById("service-loading"),
    table: document.getElementById("service-table"),
    rows: document.getElementById("service-rows"),
    empty: document.getElementById("service-empty"),
    emptyTitle: document.getElementById("service-empty-title"),
    emptyText: document.getElementById("service-empty-text"),
    error: document.getElementById("service-error"),
    errorText: document.getElementById("service-error-text"),
    modal: document.getElementById("service-modal"),
    form: document.getElementById("service-form"),
    modalTitle: document.getElementById("service-modal-title"),
    modalText: document.getElementById("service-modal-text"),
    title: document.getElementById("service-title"),
    type: document.getElementById("service-type"),
    priceRows: document.getElementById("service-price-rows"),
    priceEmpty: document.getElementById("service-price-empty"),
    priceTemplate: document.getElementById("service-price-template"),
    submit: document.querySelector("[data-service-submit]"),
    submitLabel: document.querySelector("[data-service-submit-label]"),
    formError: document.getElementById("service-form-error"),
    deleteModal: document.getElementById("service-delete-modal"),
    deleteName: document.getElementById("service-delete-name"),
    deletePrices: document.getElementById("service-delete-prices"),
    deleteConfirm: document.querySelector("[data-service-delete-confirm]"),
    deleteLabel: document.querySelector("[data-service-delete-label]"),
    deleteError: document.getElementById("service-delete-error")
  };

  var services = [];
  var serviceTypes = [];              /* faol xizmat turlari — forma uchun */
  var vehicles = [];                  /* faol transportlar — forma uchun */
  var vehicleTypeNames = Object.keys(VEHICLE_TYPES);
  var search = "";
  var typeFilter = "";
  var expanded = {};                  /* ochilgan narx ro'yxatlari: { id: true } */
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

  /* ── Yordamchilar ───────────────────────────────────────────────────────── */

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

  function vehicleTypeLabel(name) {
    if (!name) return "—";
    var known = VEHICLE_TYPES[name];
    if (known) return known.label;
    /* Enum'ga yangi qiymat qo'shilsa ham chiroyli ko'rinsin. */
    return name.charAt(0) + name.slice(1).toLowerCase().replace(/_/g, " ");
  }

  /* BigDecimal JSON'da son bo'lib ham, satr bo'lib ham kelishi mumkin. */
  function money(value) {
    var number = Number(value);
    if (!isFinite(number)) return "—";
    var parts = String(Math.abs(number)).split(".");
    var whole = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    var fraction = parts[1] ? "," + parts[1] : "";
    return (number < 0 ? "-" : "") + whole + fraction + " so'm";
  }

  /* Narx qatorining "nimaga biriktirilgani": tur yoki aniq model. */
  function priceTarget(price) {
    if (price.vehicleId) {
      return {
        kind: "VEHICLE",
        label: price.vehicleModel || "Model #" + price.vehicleId,
        note: "Model",
        badge: VEHICLE_BADGE
      };
    }
    return {
      kind: "TYPE",
      label: vehicleTypeLabel(price.vehicleType),
      note: "Turi",
      badge: (VEHICLE_TYPES[price.vehicleType] || UNKNOWN_TYPE).badge
    };
  }

  function pricesOf(service) {
    return Array.isArray(service.servicePrices) ? service.servicePrices : [];
  }

  /* ── Jadval ─────────────────────────────────────────────────────────────── */

  function filtered() {
    var query = search.trim().toLowerCase();
    return services.filter(function (service) {
      if (typeFilter && String(service.serviceTypeId) !== typeFilter) return false;
      if (query && String(service.title || "").toLowerCase().indexOf(query) === -1) return false;
      return true;
    });
  }

  function badge(text, classes) {
    var span = document.createElement("span");
    span.className = "inline-flex items-center rounded-lg border px-2.5 py-1 text-[13px] font-medium " + classes;
    span.textContent = text;
    return span;
  }

  function buildRow(service, index) {
    var prices = pricesOf(service);
    var open = !!expanded[service.id];

    var tr = document.createElement("tr");
    tr.dataset.id = service.id;
    tr.className = "transition hover:bg-white/[0.02]";
    tr.innerHTML =
      '<td class="px-5 py-4 align-middle text-sm text-slate-500" data-cell="index"></td>' +
      '<td class="px-5 py-4 align-middle text-[15px] font-medium text-white" data-cell="title"></td>' +
      '<td class="px-5 py-4 align-middle" data-cell="type"></td>' +
      '<td class="px-5 py-4 align-middle">' +
        (prices.length
          ? '<button type="button" data-service-toggle aria-expanded="' + (open ? "true" : "false") + '" ' +
              'class="flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-ink-800 px-2.5 py-1 text-[13px] text-slate-300 transition hover:border-brand-500/40 hover:text-brand-400">' +
              '<span data-cell="price-count"></span>' +
              '<span class="transition ' + (open ? "rotate-180" : "") + '" data-price-chevron>' + ICON_CHEVRON + '</span>' +
            '</button>'
          : '<span class="text-[13px] text-slate-600">Narx yo\'q</span>') +
      '</td>' +
      '<td class="px-5 py-4 align-middle">' +
        '<div class="flex items-center justify-end gap-2">' +
          '<button type="button" data-service-edit aria-label="Tahrirlash" ' +
            'class="flex size-9 items-center justify-center rounded-xl border border-white/[0.07] text-slate-400 transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-400">' +
            ICON_EDIT +
          '</button>' +
          '<button type="button" data-service-remove aria-label="Ochirish" ' +
            'class="flex size-9 items-center justify-center rounded-xl border border-white/[0.07] text-slate-400 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400">' +
            ICON_TRASH +
          '</button>' +
        '</div>' +
      '</td>';

    /* Nom va tur foydalanuvchi kiritgan matn — faqat textContent orqali. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="title"]').textContent = service.title || "—";
    tr.querySelector('[data-cell="type"]').appendChild(
      badge(service.serviceTypeTitle || "—", "border-white/[0.09] bg-white/[0.04] text-slate-300")
    );
    if (prices.length) {
      tr.querySelector('[data-cell="price-count"]').textContent = prices.length + " ta narx";
    }
    return tr;
  }

  function buildDetailRow(service) {
    var prices = pricesOf(service);
    var tr = document.createElement("tr");
    tr.dataset.detailFor = service.id;
    tr.hidden = !expanded[service.id];
    tr.className = "bg-ink-900/40";

    var td = document.createElement("td");
    td.colSpan = 5;
    td.className = "px-5 py-4";

    var grid = document.createElement("div");
    grid.className = "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3";

    prices.forEach(function (price) {
      var target = priceTarget(price);

      var card = document.createElement("div");
      card.className =
        "flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-ink-850/80 px-3.5 py-3";

      var left = document.createElement("div");
      left.className = "min-w-0";
      left.appendChild(badge(target.label, target.badge));

      var note = document.createElement("p");
      note.className = "mt-1.5 text-[12px] uppercase tracking-[0.12em] text-slate-600";
      note.textContent = target.note;
      left.appendChild(note);

      var amount = document.createElement("span");
      amount.className = "shrink-0 text-[15px] font-semibold text-white";
      amount.textContent = money(price.price);

      card.appendChild(left);
      card.appendChild(amount);
      grid.appendChild(card);
    });

    td.appendChild(grid);
    tr.appendChild(td);
    return tr;
  }

  function render() {
    var list = filtered();
    var narrowed = list.length !== services.length;

    el.count.textContent = narrowed
      ? list.length + " / " + services.length + " ta"
      : services.length + " ta";

    if (!list.length) {
      if (services.length) {
        el.emptyTitle.textContent = "Natija topilmadi";
        el.emptyText.textContent = "Qidiruv yoki tur bo'yicha saralashni o'zgartirib ko'ring.";
      } else {
        el.emptyTitle.textContent = "Hozircha xizmat qo'shilmagan";
        el.emptyText.textContent =
          "Birinchi xizmatni qo'shing — unga transport turi yoki aniq model bo'yicha narx belgilanadi.";
      }
      show("empty");
      return;
    }

    var rows = document.createDocumentFragment();
    list.forEach(function (service, index) {
      rows.appendChild(buildRow(service, index));
      if (pricesOf(service).length) rows.appendChild(buildDetailRow(service));
    });
    el.rows.replaceChildren(rows);
    show("table");
  }

  function toggleDetail(service, button) {
    var open = !expanded[service.id];
    expanded[service.id] = open;

    var detail = el.rows.querySelector('tr[data-detail-for="' + service.id + '"]');
    if (detail) detail.hidden = !open;

    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.querySelector("[data-price-chevron]").classList.toggle("rotate-180", open);
  }

  /* ── Yuklash ────────────────────────────────────────────────────────────── */

  /* Saralash ro'yxati: xizmatlarda uchragan turlar + hozircha ishlatilmagan faol
     turlar. Faolsizlantirilgan tur ham ko'rinadi, aks holda unga tegishli
     xizmatlarni saralab bo'lmasdi. */
  function fillTypeFilter() {
    var seen = {};
    var options = [];

    services.forEach(function (service) {
      if (service.serviceTypeId != null && !seen[service.serviceTypeId]) {
        seen[service.serviceTypeId] = true;
        options.push({ id: service.serviceTypeId, title: service.serviceTypeTitle || "—" });
      }
    });
    serviceTypes.forEach(function (type) {
      if (!seen[type.id]) {
        seen[type.id] = true;
        options.push({ id: type.id, title: type.title || "—" });
      }
    });
    options.sort(function (a, b) {
      return String(a.title).localeCompare(String(b.title), "uz");
    });

    el.typeFilter.replaceChildren(new Option("Barcha turlar", ""));
    options.forEach(function (option) {
      el.typeFilter.appendChild(new Option(option.title, option.id));
    });

    /* Tanlangan tur ro'yxatdan yo'qolgan bo'lsa, saralashni bekor qilamiz. */
    if (typeFilter && !seen[typeFilter]) typeFilter = "";
    el.typeFilter.value = typeFilter;
  }

  function fillFormTypes() {
    el.type.replaceChildren(new Option("Turini tanlang", ""));
    serviceTypes.forEach(function (type) {
      el.type.appendChild(new Option(type.title || "—", type.id));
    });
  }

  /* Forma ma'lumotlari ro'yxatdan mustaqil yuklanadi: biri tushib qolsa ham
     jadval ochilaveradi, faqat forma cheklangan bo'ladi. */
  async function loadFormData() {
    try {
      var types = await request(TYPE_API + "/by/active?active=true");
      serviceTypes = Array.isArray(types) ? types : [];
    } catch (error) {
      serviceTypes = [];
    }

    try {
      var list = await request(VEHICLE_API);
      vehicles = Array.isArray(list) ? list : [];
    } catch (error) {
      vehicles = [];
    }

    try {
      var names = await request(VEHICLE_API + "/types");
      if (Array.isArray(names) && names.length) vehicleTypeNames = names;
    } catch (error) {
      /* Enum ro'yxati kelmasa, yuqoridagi qat'iy ro'yxat ishlatiladi. */
    }

    fillFormTypes();
  }

  async function load() {
    show("loading");
    try {
      var data = await request(API);
      services = Array.isArray(data) ? data : [];
      fillTypeFilter();
      render();
    } catch (error) {
      if (expired) return;
      el.errorText.textContent = error.message;
      el.count.textContent = "—";
      show("error");
    }
  }

  /* ── Forma: narx qatorlari ──────────────────────────────────────────────── */

  function fillTargetOptions(row, selectedValue) {
    var kind = row.querySelector("[data-price-kind]").value;
    var target = row.querySelector("[data-price-target]");

    target.replaceChildren(
      new Option(kind === "VEHICLE" ? "Modelni tanlang" : "Turini tanlang", "")
    );

    if (kind === "VEHICLE") {
      vehicles.forEach(function (vehicle) {
        target.appendChild(
          new Option(vehicle.model + " · " + vehicleTypeLabel(vehicle.type), vehicle.id)
        );
      });
    } else {
      vehicleTypeNames.forEach(function (name) {
        target.appendChild(new Option(vehicleTypeLabel(name), name));
      });
    }

    if (!selectedValue) return;
    target.value = String(selectedValue);
    /* O'chirilgan model yoki enum'dan olib tashlangan tur ro'yxatga tushmaydi —
       saqlashda jimgina yo'qolib qolmasligi uchun qo'lda qo'shamiz. */
    if (target.value !== String(selectedValue)) {
      var label = row.dataset.missingLabel || String(selectedValue);
      target.appendChild(new Option(label + " (ro'yxatda yo'q)", selectedValue));
      target.value = String(selectedValue);
    }
  }

  function addPriceRow(price) {
    var row = el.priceTemplate.content.firstElementChild.cloneNode(true);
    var kind = row.querySelector("[data-price-kind]");
    var value = row.querySelector("[data-price-value]");

    if (price) {
      var target = priceTarget(price);
      kind.value = target.kind;
      row.dataset.missingLabel = target.label;
      fillTargetOptions(row, target.kind === "VEHICLE" ? price.vehicleId : price.vehicleType);
      value.value = price.price == null ? "" : String(price.price);
    } else {
      fillTargetOptions(row, "");
    }

    kind.addEventListener("change", function () {
      row.dataset.missingLabel = "";
      fillTargetOptions(row, "");
    });

    el.priceRows.appendChild(row);
    syncPriceHint();
    return row;
  }

  function syncPriceHint() {
    el.priceEmpty.hidden = el.priceRows.children.length > 0;
  }

  function readPriceRows() {
    return [].map.call(el.priceRows.children, function (row) {
      return {
        row: row,
        kind: row.querySelector("[data-price-kind]").value,
        target: row.querySelector("[data-price-target]").value,
        value: row.querySelector("[data-price-value]").value.trim()
      };
    });
  }

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function openForm(service) {
    editing = service || null;

    el.modalTitle.textContent = editing ? "Xizmatni tahrirlash" : "Yangi xizmat";
    el.modalText.textContent = editing
      ? "Nomi, turi yoki narxlarini o'zgartiring"
      : "Nomi, turi va narxlarini kiriting";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";
    el.title.value = editing ? editing.title || "" : "";
    el.priceRows.replaceChildren();
    alertIn(el.formError, null);

    fillFormTypes();
    if (editing && editing.serviceTypeId != null) {
      el.type.value = String(editing.serviceTypeId);
      /* Xizmat faolsizlantirilgan turga tegishli bo'lsa, u faol turlar ro'yxatida
         yo'q — tanlov jimgina boshqa turga almashib ketmasligi uchun qo'shamiz. */
      if (el.type.value !== String(editing.serviceTypeId)) {
        el.type.appendChild(
          new Option((editing.serviceTypeTitle || "—") + " (faol emas)", editing.serviceTypeId)
        );
        el.type.value = String(editing.serviceTypeId);
      }
    } else {
      el.type.value = "";
    }

    if (editing) pricesOf(editing).forEach(addPriceRow);
    syncPriceHint();

    if (!serviceTypes.length && !editing) {
      alertIn(el.formError, "Avval kamida bitta faol xizmat turi qo'shing");
    }

    el.modal.showModal();
    el.title.focus();
  }

  function setBusy(button, label, busy, text) {
    button.disabled = busy;
    label.textContent = busy ? "Saqlanmoqda..." : text;
  }

  /* Formani serverga yubormasdan tekshiradi; xato bo'lsa xabar qaytaradi. */
  function collect() {
    var title = el.title.value.trim();
    if (!title) {
      el.title.focus();
      return { error: "Xizmat nomi kiritilishi shart" };
    }

    var duplicate = services.some(function (service) {
      return (!editing || service.id !== editing.id) &&
        String(service.title || "").toLowerCase() === title.toLowerCase();
    });
    if (duplicate) {
      el.title.focus();
      return { error: "Bunday nomli xizmat allaqachon mavjud" };
    }

    if (!el.type.value) {
      el.type.focus();
      return { error: "Xizmat turini tanlang" };
    }

    var prices = [];
    var seen = {};
    var rows = readPriceRows();

    for (var i = 0; i < rows.length; i++) {
      var item = rows[i];
      var position = i + 1;

      if (!item.target) {
        item.row.querySelector("[data-price-target]").focus();
        return {
          error: position + "-narx uchun " +
            (item.kind === "VEHICLE" ? "modelni" : "transport turini") + " tanlang"
        };
      }

      var key = item.kind + ":" + item.target;
      if (seen[key]) {
        item.row.querySelector("[data-price-target]").focus();
        return { error: position + "-narx takrorlanmoqda — bitta transport uchun bitta narx qoldiring" };
      }
      seen[key] = true;

      if (item.value === "") {
        item.row.querySelector("[data-price-value]").focus();
        return { error: position + "-narx summasi kiritilishi shart" };
      }

      var amount = Number(item.value);
      if (!isFinite(amount) || amount < 0) {
        item.row.querySelector("[data-price-value]").focus();
        return { error: position + "-narx summasi manfiy bo'lmagan son bo'lishi kerak" };
      }

      /* Serverning shartiga ko'ra faqat bittasi yuboriladi. */
      prices.push(item.kind === "VEHICLE"
        ? { vehicleId: Number(item.target), price: amount }
        : { vehicleType: item.target, price: amount });
    }

    return {
      payload: {
        title: title,
        serviceTypeId: Number(el.type.value),
        servicePrice: prices
      }
    };
  }

  async function submitForm(event) {
    event.preventDefault();

    var result = collect();
    if (result.error) {
      alertIn(el.formError, result.error);
      return;
    }

    var payload = result.payload;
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

  /* ── O'chirish ──────────────────────────────────────────────────────────── */

  function askDelete(service) {
    removing = service;
    el.deleteName.textContent = "«" + (service.title || "—") + "»";
    el.deletePrices.textContent = pricesOf(service).length + " ta";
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
      delete expanded[target.id];
      removing = null;
      el.deleteModal.close();
      notify("success", "«" + (target.title || "") + "» o'chirildi");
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

    var service = services.find(function (item) {
      return String(item.id) === row.dataset.id;
    });
    if (!service) return;

    var toggle = event.target.closest("[data-service-toggle]");
    if (toggle) toggleDetail(service, toggle);
    else if (event.target.closest("[data-service-edit]")) openForm(service);
    else if (event.target.closest("[data-service-remove]")) askDelete(service);
  });

  el.priceRows.addEventListener("click", function (event) {
    var remove = event.target.closest("[data-price-remove]");
    if (!remove) return;
    remove.closest("[data-price-row]").remove();
    syncPriceHint();
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    if (target.closest("[data-service-create]")) openForm(null);
    else if (target.closest("[data-service-cancel]")) el.modal.close();
    else if (target.closest("[data-service-price-add]")) addPriceRow(null);
    else if (target.closest("[data-service-delete-cancel]")) el.deleteModal.close();
    else if (target.closest("[data-service-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-service-reload]")) load();
  });

  /* Fon bosilganda oyna yopiladi (<dialog> o'zi buni qilmaydi). */
  [el.modal, el.deleteModal].forEach(function (dialog) {
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
  });

  loadFormData().then(load);
})();
