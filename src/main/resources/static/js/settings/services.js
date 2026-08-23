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
 *
 * Jadval forma ma'lumotlarini kutmaydi: to'rtta so'rov ketma-ket emas, parallel
 * ketadi va ro'yxat birinchi kelganida chiziladi.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;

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
  var UNKNOWN_TYPE = { badge: "border-line bg-white/[0.04] text-slate-300" };
  var VEHICLE_BADGE = "border-sky-500/25 bg-sky-500/10 text-sky-300";

  /* Server xabarlari ingliz tilida qaytadi. */
  var api = Fluid.apiClient({
    "Service with this title already exists": "Bunday nomli xizmat allaqachon mavjud",
    "Service not found": "Xizmat topilmadi",
    "Service type not found": "Xizmat turi topilmadi",
    "Vehicle not found": "Transport topilmadi",
    "Specify either vehicleId or vehicleType, not both": "Narx uchun yo transport turi, yo aniq model tanlanadi",
    "Either vehicleId or vehicleType must be specified": "Har bir narx uchun transport turi yoki model tanlanishi shart",
    "User not found": "Foydalanuvchi topilmadi",
    "Company not found": "Kompaniya topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  });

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
    noResults: document.getElementById("service-no-results"),
    noResultsText: document.getElementById("service-no-results-text"),
    error: document.getElementById("service-error"),
    errorTitle: document.getElementById("service-error-title"),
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

  /* ── Yordamchilar ───────────────────────────────────────────────────────── */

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

  function vehicleTypeLabel(name) {
    if (!name) return "—";
    var known = VEHICLE_TYPES[name];
    if (known) return known.label;
    /* Enum'ga yangi qiymat qo'shilsa ham chiroyli ko'rinsin. */
    return name.charAt(0) + name.slice(1).toLowerCase().replace(/_/g, " ");
  }

  /* Ming ajratgichi — jadvalda ham, forma maydonida ham bir xil ko'rinsin. */
  function group(number) {
    var parts = String(Math.abs(number)).split(".");
    var whole = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return (number < 0 ? "-" : "") + whole + (parts[1] ? "," + parts[1] : "");
  }

  /* BigDecimal JSON'da son bo'lib ham, satr bo'lib ham kelishi mumkin. */
  function money(value) {
    var number = Number(value);
    if (!isFinite(number)) return "—";
    return group(number) + " so'm";
  }

  function parseAmount(text) {
    /* Bo'sh joy va ko'chma vergul foydalanuvchi ko'rgan ko'rinishdan qoladi. */
    return String(text == null ? "" : text).replace(/\s/g, "").replace(",", ".").trim();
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
    span.className = "inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium " + classes;
    span.textContent = text;
    return span;
  }

  function buildRow(service, index) {
    var prices = pricesOf(service);
    var open = !!expanded[service.id];
    var name = service.title || "Nomsiz";

    var tr = document.createElement("tr");
    tr.dataset.id = service.id;
    /* Chegara narx qatoriga ko'chadi, aks holda ochilgan ro'yxat o'z qatoridan
       chiziq bilan ajralib qolardi. */
    tr.className = "transition hover:bg-white/[0.02]" + (prices.length ? "" : " border-b border-line-soft");
    tr.innerHTML =
      '<td class="px-5 py-4 align-middle text-sm tabular-nums text-subtle" data-cell="index"></td>' +
      '<td class="px-5 py-4 align-middle text-base font-medium text-white" data-cell="title"></td>' +
      '<td class="px-5 py-4 align-middle" data-cell="type"></td>' +
      '<td class="px-5 py-4 align-middle">' +
        (prices.length
          ? '<button type="button" data-service-toggle aria-expanded="' + (open ? "true" : "false") + '" ' +
              'aria-controls="service-prices-' + service.id + '" ' +
              'class="flex items-center gap-1.5 rounded-lg border border-line bg-ink-800 px-2.5 py-1 text-xs text-slate-300 transition hover:border-brand-500/40 hover:text-brand-400">' +
              '<span data-cell="price-count"></span>' +
              '<span class="transition-[rotate] duration-250 ' + (open ? "rotate-180" : "") + '" data-price-chevron>' + ICON_CHEVRON + '</span>' +
            '</button>'
          : '<span class="text-xs text-subtle">Narx yo\'q</span>') +
      '</td>' +
      '<td class="px-5 py-4 align-middle">' +
        '<div class="flex items-center justify-end gap-3">' +
          '<button type="button" data-service-edit ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-400">' +
            ICON_EDIT +
          '</button>' +
          '<button type="button" data-service-remove ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400">' +
            ICON_TRASH +
          '</button>' +
        '</div>' +
      '</td>';

    /* Nom va tur foydalanuvchi kiritgan matn — faqat textContent orqali. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="title"]').textContent = name;
    tr.querySelector('[data-cell="type"]').appendChild(
      badge(service.serviceTypeTitle || "—", "border-line bg-white/[0.04] text-slate-300")
    );
    tr.querySelector("[data-service-edit]").setAttribute("aria-label", name + " — tahrirlash");
    tr.querySelector("[data-service-remove]").setAttribute("aria-label", name + " — o'chirish");

    var toggle = tr.querySelector("[data-service-toggle]");
    if (toggle) {
      tr.querySelector('[data-cell="price-count"]').textContent = prices.length + " ta narx";
      toggle.setAttribute("aria-label", name + " — narxlarni ko'rsatish");
    }
    return tr;
  }

  /* Narx ro'yxati o'z qatoridan o'sib chiqadi (app.css dagi [data-detail-body]),
     shunda tugma bilan paydo bo'lgan blok orasidagi bog'liqlik ko'rinadi. */
  function buildDetailRow(service) {
    var prices = pricesOf(service);
    var tr = document.createElement("tr");
    tr.dataset.detailFor = service.id;
    if (expanded[service.id]) tr.setAttribute("data-open", "");
    tr.className = "border-b border-line-soft bg-ink-900/40";

    var td = document.createElement("td");
    td.colSpan = 5;
    td.className = "p-0";

    var body = document.createElement("div");
    body.setAttribute("data-detail-body", "");
    body.id = "service-prices-" + service.id;

    var clip = document.createElement("div");
    var inner = document.createElement("div");
    inner.className = "px-5 py-4";

    var grid = document.createElement("div");
    grid.className = "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3";

    prices.forEach(function (price) {
      var target = priceTarget(price);

      var card = document.createElement("div");
      card.className =
        "flex items-center justify-between gap-3 rounded-2xl border border-line bg-ink-850/80 px-3.5 py-3";

      var left = document.createElement("div");
      left.className = "min-w-0";
      left.appendChild(badge(target.label, target.badge));

      var note = document.createElement("p");
      note.className = "mt-1.5 text-2xs uppercase text-subtle";
      note.textContent = target.note;
      left.appendChild(note);

      var amount = document.createElement("span");
      amount.className = "shrink-0 text-base font-semibold tabular-nums text-white";
      amount.textContent = money(price.price);

      card.appendChild(left);
      card.appendChild(amount);
      grid.appendChild(card);
    });

    inner.appendChild(grid);
    clip.appendChild(inner);
    body.appendChild(clip);
    td.appendChild(body);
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
        el.noResultsText.textContent = search.trim()
          ? "«" + search.trim() + "» so'roviga mos xizmat yo'q."
          : "Tanlangan turdagi xizmat yo'q.";
        show("no-results");
      } else {
        show("empty");
      }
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
    if (detail) detail.toggleAttribute("data-open", open);

    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.setAttribute(
      "aria-label",
      (service.title || "Nomsiz") + (open ? " — narxlarni yashirish" : " — narxlarni ko'rsatish")
    );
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
    el.typeFilter.disabled = false;
  }

  function fillFormTypes() {
    el.type.replaceChildren(new Option("Turini tanlang", ""));
    serviceTypes.forEach(function (type) {
      el.type.appendChild(new Option(type.title || "—", type.id));
    });
  }

  /* Forma ma'lumotlari ro'yxatdan mustaqil va bir-biridan mustaqil yuklanadi:
     biri tushib qolsa ham jadval ochilaveradi, faqat forma cheklangan bo'ladi. */
  async function loadFormData() {
    var results = await Promise.allSettled([
      api.request(TYPE_API + "/by/active?active=true"),
      api.request(VEHICLE_API),
      api.request(VEHICLE_API + "/types")
    ]);

    serviceTypes = results[0].status === "fulfilled" && Array.isArray(results[0].value) ? results[0].value : [];
    vehicles = results[1].status === "fulfilled" && Array.isArray(results[1].value) ? results[1].value : [];
    /* Enum ro'yxati kelmasa, yuqoridagi qat'iy ro'yxat ishlatiladi. */
    if (results[2].status === "fulfilled" && Array.isArray(results[2].value) && results[2].value.length) {
      vehicleTypeNames = results[2].value;
    }

    fillFormTypes();
    fillTypeFilter();
  }

  async function load() {
    show("loading");
    try {
      var data = await api.request(API);
      services = Array.isArray(data) ? data : [];
      fillTypeFilter();
      render();
    } catch (error) {
      if (api.expired()) return;
      el.errorTitle.textContent = error.offline ? "Aloqa yo'q" : "Ro'yxatni yuklab bo'lmadi";
      el.errorText.textContent = error.message;
      el.count.textContent = "—";
      show("error");
    }
  }

  /* ── Forma: narx qatorlari ──────────────────────────────────────────────── */

  function rowError(row, message) {
    var slot = row.querySelector("[data-price-error]");
    var target = row.querySelector("[data-price-target]");
    var value = row.querySelector("[data-price-value]");

    if (!message) {
      slot.hidden = true;
      slot.textContent = "";
      target.removeAttribute("aria-invalid");
      value.removeAttribute("aria-invalid");
      return;
    }
    slot.textContent = message;
    slot.hidden = false;
  }

  function clearRowErrors() {
    [].forEach.call(el.priceRows.children, function (row) {
      rowError(row, null);
    });
  }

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
      value.value = price.price == null ? "" : group(Number(price.price));
    } else {
      fillTargetOptions(row, "");
    }

    kind.addEventListener("change", function () {
      row.dataset.missingLabel = "";
      fillTargetOptions(row, "");
      rowError(row, null);
    });

    /* Ko'rish uchun ming ajratgichli, tahrirlash uchun toza son. */
    value.addEventListener("focus", function () {
      value.value = parseAmount(value.value);
    });
    value.addEventListener("blur", function () {
      var raw = parseAmount(value.value);
      var amount = Number(raw);
      if (raw !== "" && isFinite(amount)) value.value = group(amount);
    });
    value.addEventListener("input", function () {
      rowError(row, null);
    });
    row.querySelector("[data-price-target]").addEventListener("change", function () {
      rowError(row, null);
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
        value: parseAmount(row.querySelector("[data-price-value]").value)
      };
    });
  }

  /* ── Tekshirish ─────────────────────────────────────────────────────────── */

  function checkTitle(value) {
    var title = String(value || "").trim();
    if (!title) return "Xizmat nomi kiritilishi shart";

    var duplicate = services.some(function (service) {
      return (!editing || service.id !== editing.id) &&
        String(service.title || "").toLowerCase() === title.toLowerCase();
    });
    if (duplicate) return "Bunday nomli xizmat allaqachon mavjud";
    return null;
  }

  function checkType(value) {
    if (!value) return "Xizmat turini tanlang";
    return null;
  }

  Fluid.field.live(el.title, checkTitle);
  Fluid.field.live(el.type, checkType);

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function openForm(service, trigger) {
    editing = service || null;

    el.modalTitle.textContent = editing ? "Xizmatni tahrirlash" : "Yangi xizmat";
    el.modalText.textContent = editing
      ? "Nomi, turi yoki narxlarini o'zgartiring"
      : "Nomi, turi va narxlarini kiriting";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";
    el.title.value = editing ? editing.title || "" : "";
    el.priceRows.replaceChildren();
    alertIn(el.formError, null);
    Fluid.field.clearAll(el.form);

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

    Fluid.dialog.open(el.modal, trigger);
    el.title.focus();
  }

  function setBusy(button, label, busy, text, busyText) {
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
    label.textContent = busy ? busyText : text;
  }

  /**
   * Formani serverga yubormasdan tekshiradi. Har bir xato o'z maydoni yonida
   * chiqadi — pastdagi bitta banner uzun formada ko'rinmay ham qolardi.
   * Qaytadi: birinchi muammoli element (fokus uchun) yoki payload.
   */
  function collect() {
    var problems = [];

    var titleProblem = checkTitle(el.title.value);
    if (titleProblem) {
      Fluid.field.mark(el.title, titleProblem);
      problems.push(el.title);
    }

    var typeProblem = checkType(el.type.value);
    if (typeProblem) {
      Fluid.field.mark(el.type, typeProblem);
      problems.push(el.type);
    }

    var prices = [];
    var seen = {};
    var rows = readPriceRows();

    for (var i = 0; i < rows.length; i++) {
      var item = rows[i];
      var targetControl = item.row.querySelector("[data-price-target]");
      var valueControl = item.row.querySelector("[data-price-value]");

      if (!item.target) {
        rowError(item.row, (item.kind === "VEHICLE" ? "Modelni" : "Transport turini") + " tanlang");
        targetControl.setAttribute("aria-invalid", "true");
        problems.push(targetControl);
        continue;
      }

      var key = item.kind + ":" + item.target;
      if (seen[key]) {
        rowError(item.row, "Bu transport uchun narx yuqorida allaqachon kiritilgan");
        targetControl.setAttribute("aria-invalid", "true");
        problems.push(targetControl);
        continue;
      }
      seen[key] = true;

      if (item.value === "") {
        rowError(item.row, "Narx summasi kiritilishi shart");
        valueControl.setAttribute("aria-invalid", "true");
        problems.push(valueControl);
        continue;
      }

      var amount = Number(item.value);
      if (!isFinite(amount) || amount < 0) {
        rowError(item.row, "Summa manfiy bo'lmagan son bo'lishi kerak");
        valueControl.setAttribute("aria-invalid", "true");
        problems.push(valueControl);
        continue;
      }

      /* Serverning shartiga ko'ra faqat bittasi yuboriladi. */
      prices.push(item.kind === "VEHICLE"
        ? { vehicleId: Number(item.target), price: amount }
        : { vehicleType: item.target, price: amount });
    }

    if (problems.length) return { focus: problems[0] };

    return {
      payload: {
        title: el.title.value.trim(),
        serviceTypeId: Number(el.type.value),
        servicePrice: prices
      }
    };
  }

  async function submitForm(event) {
    event.preventDefault();

    Fluid.field.clearAll(el.form);
    clearRowErrors();

    var result = collect();
    if (result.focus) {
      result.focus.focus();
      result.focus.scrollIntoView({ block: "nearest" });
      return;
    }

    var payload = result.payload;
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

  /* ── O'chirish ──────────────────────────────────────────────────────────── */

  function askDelete(service, trigger) {
    removing = service;
    el.deleteName.textContent = "«" + (service.title || "—") + "»";
    el.deletePrices.textContent = pricesOf(service).length + " ta";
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
      delete expanded[target.id];
      removing = null;
      Fluid.dialog.close(el.deleteModal);
      notify("success", "«" + (target.title || "") + "» o'chirildi");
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

    var service = services.find(function (item) {
      return String(item.id) === row.dataset.id;
    });
    if (!service) return;

    var toggle = event.target.closest("[data-service-toggle]");
    var edit = event.target.closest("[data-service-edit]");
    var remove = event.target.closest("[data-service-remove]");
    if (toggle) toggleDetail(service, toggle);
    else if (edit) openForm(service, edit);
    else if (remove) askDelete(service, remove);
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

    var create = target.closest("[data-service-create]");
    if (create) {
      openForm(null, create);
      return;
    }
    if (target.closest("[data-service-cancel]")) Fluid.dialog.close(el.modal);
    else if (target.closest("[data-service-price-add]")) addPriceRow(null);
    else if (target.closest("[data-service-delete-cancel]")) Fluid.dialog.close(el.deleteModal);
    else if (target.closest("[data-service-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-service-reload]")) load();
    else if (target.closest("[data-service-clear-filters]")) {
      search = "";
      typeFilter = "";
      el.search.value = "";
      el.typeFilter.value = "";
      render();
      el.search.focus();
    }
  });

  /* To'rtta so'rov parallel ketadi — jadval o'ziga kerak bo'lmagan uchtasini
     kutib turmaydi. */
  load();
  loadFormData();
})();
