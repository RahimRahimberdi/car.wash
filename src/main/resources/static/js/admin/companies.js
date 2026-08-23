/**
 * Kompaniyalar sahifasi — /api/company uchun to'liq CRUD (faqat SUPER_ADMIN).
 *
 * Ishlatilgan endpointlar (CompanyResource):
 *   GET    /api/company        faol kompaniyalar (CompanyResponse)
 *   POST   /api/company/save   { title, phoneNumber, address, coordinates }
 *   PUT    /api/company/{id}   o'sha tana
 *   DELETE /api/company/{id}   soft delete
 *
 * GET /api/company/{id} ham bor, lekin kerak emas: ro'yxat to'liq
 * CompanyResponse qaytaradi.
 *
 * Diqqat qilingan uch nuqta:
 *
 *   1. save() — bu shunchaki yozuv qo'shish emas. CompanyServiceImpl yana
 *      generateManagerUser() va createWeeklySubscription() ni chaqiradi, ya'ni
 *      paroli "1234" bo'lgan RAHBAR hisobi ochiladi. CompanyResponse bu loginni
 *      qaytarmaydi, shuning uchun forma uni serverdagi qoidaning aynan o'zi
 *      bilan oldindan hisoblab ko'rsatadi.
 *   2. delete() — kompaniya bilan birga uning barcha xodimlarini ham
 *      faolsizlantiradi.
 *   3. Koordinata — server faqat `coordinates` obyekti null emasligini
 *      tekshiradi, lat/lng ni emas. Bo'sh obyekt bazaga null bo'lib tushardi,
 *      shuning uchun ikkalasi ham shu yerda majburiy.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;
  var API = "/api/company";

  /* Server xabarlari ingliz tilida qaytadi (ErrorResponse.message). */
  var api = Fluid.apiClient({
    "Company not found": "Kompaniya topilmadi. Ro'yxat eskirgan bo'lishi mumkin.",
    "Title is required": "Kompaniya nomi kiritilishi shart",
    "Address is required": "Manzil kiritilishi shart",
    "PhoneNumber is required": "Telefon raqami kiritilishi shart",
    "Coordinates is required": "Joylashuv koordinatasi kiritilishi shart",
    "User not found": "Foydalanuvchi topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  });

  var ICON_EDIT = '<iconsax-icon name="edit-2" type="linear" size="18"></iconsax-icon>';
  var ICON_TRASH = '<iconsax-icon name="trash" type="linear" size="18"></iconsax-icon>';
  var ICON_PIN = '<iconsax-icon name="location" type="linear" size="14"></iconsax-icon>';

  var el = {
    search: document.getElementById("company-search"),
    count: document.getElementById("company-count"),
    loading: document.getElementById("company-loading"),
    table: document.getElementById("company-table"),
    rows: document.getElementById("company-rows"),
    empty: document.getElementById("company-empty"),
    noResults: document.getElementById("company-no-results"),
    noResultsText: document.getElementById("company-no-results-text"),
    error: document.getElementById("company-error"),
    errorTitle: document.getElementById("company-error-title"),
    errorText: document.getElementById("company-error-text"),

    modal: document.getElementById("company-modal"),
    form: document.getElementById("company-form"),
    modalTitle: document.getElementById("company-modal-title"),
    modalText: document.getElementById("company-modal-text"),
    title: document.getElementById("company-title"),
    phone: document.getElementById("company-phone"),
    address: document.getElementById("company-address"),
    latitude: document.getElementById("company-latitude"),
    longitude: document.getElementById("company-longitude"),
    createNote: document.getElementById("company-create-note"),
    usernamePreview: document.getElementById("company-username-preview"),
    usernameWarning: document.getElementById("company-username-warning"),
    submit: document.querySelector("[data-company-submit]"),
    submitLabel: document.querySelector("[data-company-submit-label]"),
    formError: document.getElementById("company-form-error"),

    deleteModal: document.getElementById("company-delete-modal"),
    deleteName: document.getElementById("company-delete-name"),
    deleteConfirm: document.querySelector("[data-company-delete-confirm]"),
    deleteLabel: document.querySelector("[data-company-delete-label]"),
    deleteError: document.getElementById("company-delete-error")
  };

  var companies = [];
  var search = "";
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

  function alertIn(banner, message) {
    if (!message) {
      banner.hidden = true;
      return;
    }
    banner.querySelector("[data-text]").textContent = message;
    banner.hidden = false;
  }

  function initialOf(text) {
    var value = String(text || "").trim();
    return value ? value.charAt(0).toUpperCase() : "?";
  }

  /* Aynan UserServiceImpl.generateUsername() dagi qoida. Sanoqchi qismi bu
     yerda takrorlanmaydi (u bazaga qaraydi), shuning uchun natija taxmin —
     formada shunday deb aytilgan. */
  function predictUsername(title) {
    return String(title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function formatPhone(raw) {
    var text = String(raw == null ? "" : raw).trim();
    var digits = text.replace(/\D/g, "");
    if (digits.length === 9) digits = "998" + digits;
    if (digits.length !== 12 || digits.indexOf("998") !== 0) return text;
    return (
      "+998 " + digits.slice(3, 5) + " " + digits.slice(5, 8) +
      " " + digits.slice(8, 10) + " " + digits.slice(10, 12)
    );
  }

  function pad(number) {
    return number < 10 ? "0" + number : String(number);
  }

  function formatDate(value) {
    if (!value) return "—";
    var date = Array.isArray(value)
      ? new Date(value[0], (value[1] || 1) - 1, value[2] || 1, value[3] || 0, value[4] || 0, value[5] || 0)
      : new Date(value);
    if (isNaN(date.getTime())) return "—";
    return pad(date.getDate()) + "." + pad(date.getMonth() + 1) + "." + date.getFullYear();
  }

  function coordsOf(company) {
    var c = company.coordinates;
    if (!c) return null;
    var lat = Number(c.latitude);
    var lng = Number(c.longitude);
    if (!isFinite(lat) || !isFinite(lng)) return null;
    return { lat: lat, lng: lng };
  }

  /* ── Jadval ─────────────────────────────────────────────────────────────── */

  function filtered() {
    var query = search.trim().toLowerCase();
    if (!query) return companies.slice();
    var digits = query.replace(/\D/g, "");
    return companies.filter(function (company) {
      if (digits && String(company.phoneNumber || "").replace(/\D/g, "").indexOf(digits) !== -1) return true;
      return [company.title, company.address, company.phoneNumber]
        .map(function (part) {
          return String(part || "").toLowerCase();
        })
        .join(" ")
        .indexOf(query) !== -1;
    });
  }

  function buildRow(company, index) {
    var name = company.title || "Nomsiz";
    var coords = coordsOf(company);

    var tr = document.createElement("tr");
    tr.dataset.id = company.id;
    tr.className = "transition hover:bg-white/[0.02]";
    tr.innerHTML =
      '<td class="px-5 py-3.5 align-middle text-sm tabular-nums text-subtle" data-cell="index"></td>' +
      '<td class="px-5 py-3.5 align-middle">' +
        '<div class="flex items-center gap-3">' +
          '<span data-cell="initial" aria-hidden="true" ' +
            'class="flex size-10 shrink-0 items-center justify-center rounded-xl border border-admin-500/25 ' +
            'bg-admin-500/10 text-sm font-bold text-admin-300"></span>' +
          '<div class="min-w-0">' +
            '<p class="truncate text-base font-medium text-white" data-cell="title"></p>' +
            '<p class="truncate text-xs text-subtle" data-cell="address"></p>' +
          '</div>' +
        '</div>' +
      '</td>' +
      '<td class="px-5 py-3.5 align-middle text-sm tabular-nums text-muted" data-cell="phone"></td>' +
      '<td class="px-5 py-3.5 align-middle" data-cell="coords"></td>' +
      '<td class="px-5 py-3.5 align-middle text-sm tabular-nums text-muted" data-cell="created"></td>' +
      '<td class="px-5 py-3.5 align-middle">' +
        '<div class="flex items-center justify-end gap-3">' +
          '<button type="button" data-company-edit ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-admin-500/50 hover:bg-admin-500/10 hover:text-admin-300">' +
            ICON_EDIT +
          '</button>' +
          '<button type="button" data-company-remove ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400">' +
            ICON_TRASH +
          '</button>' +
        '</div>' +
      '</td>';

    /* Foydalanuvchi kiritgan matnlar — faqat textContent orqali. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="initial"]').textContent = initialOf(name);
    tr.querySelector('[data-cell="title"]').textContent = name;
    tr.querySelector('[data-cell="address"]').textContent = company.address || "—";
    tr.querySelector('[data-cell="phone"]').textContent = formatPhone(company.phoneNumber) || "—";
    tr.querySelector('[data-cell="created"]').textContent = formatDate(company.createdAt);

    var cell = tr.querySelector('[data-cell="coords"]');
    if (coords) {
      /* Koordinata o'zi hech narsa demaydi — xaritaga havola uni ma'noga
         aylantiradi. Yangi oynada, referrer'siz. */
      var link = document.createElement("a");
      link.href =
        "https://www.openstreetmap.org/?mlat=" + coords.lat + "&mlon=" + coords.lng +
        "#map=17/" + coords.lat + "/" + coords.lng;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className =
        "inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink-800 px-2.5 py-1 " +
        "text-xs tabular-nums text-slate-300 transition hover:border-admin-500/40 hover:text-admin-300";
      link.innerHTML = ICON_PIN + "<span></span>";
      link.querySelector("span").textContent = coords.lat.toFixed(5) + ", " + coords.lng.toFixed(5);
      link.setAttribute("aria-label", name + " — xaritada ochish (yangi oynada)");
      cell.appendChild(link);
    } else {
      var missing = document.createElement("span");
      missing.className = "text-xs text-subtle";
      missing.textContent = "Koordinata yo'q";
      cell.appendChild(missing);
    }

    tr.querySelector("[data-company-edit]").setAttribute("aria-label", name + " — tahrirlash");
    tr.querySelector("[data-company-remove]").setAttribute("aria-label", name + " — o'chirish");
    return tr;
  }

  function render() {
    var list = filtered();
    var narrowed = list.length !== companies.length;

    el.count.textContent = narrowed
      ? list.length + " / " + companies.length + " ta"
      : companies.length + " ta";

    if (!list.length) {
      if (companies.length) {
        el.noResultsText.textContent = "«" + search.trim() + "» so'roviga mos kompaniya yo'q.";
        show("no-results");
      } else {
        show("empty");
      }
      return;
    }

    var rows = document.createDocumentFragment();
    list.forEach(function (company, index) {
      rows.appendChild(buildRow(company, index));
    });
    el.rows.replaceChildren(rows);
    show("table");
  }

  /* ── Yuklash ────────────────────────────────────────────────────────────── */

  async function load() {
    show("loading");
    try {
      var data = await api.request(API);
      companies = Array.isArray(data) ? data : [];
      companies.sort(function (a, b) {
        return String(a.title || "").localeCompare(String(b.title || ""), "uz");
      });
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
    if (!title) return "Kompaniya nomi kiritilishi shart";
    var duplicate = companies.some(function (company) {
      return (!editing || company.id !== editing.id) &&
        String(company.title || "").toLowerCase() === title.toLowerCase();
    });
    if (duplicate) return "Bunday nomli kompaniya allaqachon bor";
    return null;
  }

  function checkPhone(value) {
    var text = String(value || "").trim();
    if (!text) return "Telefon raqami kiritilishi shart";
    if (text.replace(/\D/g, "").length < 7) return "Telefon raqami to'liq emas";
    return null;
  }

  function checkAddress(value) {
    if (!String(value || "").trim()) return "Manzil kiritilishi shart";
    return null;
  }

  function checkCoordinate(value, label, limit) {
    var text = String(value || "").trim().replace(",", ".");
    if (!text) return label + " kiritilishi shart";
    var number = Number(text);
    if (!isFinite(number)) return label + " son bo'lishi kerak";
    if (number < -limit || number > limit) return label + " " + -limit + " va " + limit + " orasida bo'lsin";
    return null;
  }

  function checkLatitude(value) {
    return checkCoordinate(value, "Kenglik", 90);
  }

  function checkLongitude(value) {
    return checkCoordinate(value, "Uzunlik", 180);
  }

  Fluid.field.live(el.title, checkTitle);
  Fluid.field.live(el.phone, checkPhone);
  Fluid.field.live(el.address, checkAddress);
  Fluid.field.live(el.latitude, checkLatitude);
  Fluid.field.live(el.longitude, checkLongitude);

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function syncUsernamePreview() {
    if (el.createNote.hidden) return;
    var predicted = predictUsername(el.title.value);
    el.usernamePreview.textContent = predicted || "—";
    el.usernameWarning.hidden = !el.title.value.trim() || !!predicted;
  }

  function openForm(company, trigger) {
    editing = company || null;
    var coords = editing ? coordsOf(editing) : null;

    el.modalTitle.textContent = editing ? "Kompaniyani tahrirlash" : "Yangi kompaniya";
    el.modalText.textContent = editing
      ? "Nomi, aloqa ma'lumotlari yoki joylashuvini o'zgartiring"
      : "Nomi, aloqa ma'lumotlari va joylashuvi";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";

    el.title.value = editing ? editing.title || "" : "";
    el.phone.value = editing ? formatPhone(editing.phoneNumber) : "";
    el.address.value = editing ? editing.address || "" : "";
    el.latitude.value = coords ? String(coords.lat) : "";
    el.longitude.value = coords ? String(coords.lng) : "";

    /* Yon ta'sirlar faqat yaratishda bo'ladi — update() na hisob ochadi,
       na obuna. */
    el.createNote.hidden = !!editing;
    syncUsernamePreview();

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

  function collect() {
    var problems = [];
    [
      { control: el.title, message: checkTitle(el.title.value) },
      { control: el.phone, message: checkPhone(el.phone.value) },
      { control: el.address, message: checkAddress(el.address.value) },
      { control: el.latitude, message: checkLatitude(el.latitude.value) },
      { control: el.longitude, message: checkLongitude(el.longitude.value) }
    ].forEach(function (item) {
      if (!item.message) return;
      Fluid.field.mark(item.control, item.message);
      problems.push(item.control);
    });

    if (problems.length) return { focus: problems[0] };

    return {
      payload: {
        title: el.title.value.trim(),
        phoneNumber: el.phone.value.trim(),
        address: el.address.value.trim(),
        coordinates: {
          latitude: Number(String(el.latitude.value).trim().replace(",", ".")),
          longitude: Number(String(el.longitude.value).trim().replace(",", "."))
        }
      }
    };
  }

  async function submitForm(event) {
    event.preventDefault();

    Fluid.field.clearAll(el.form);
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
        await api.request(API + "/" + editing.id, { method: "PUT", body: JSON.stringify(payload) });
      } else {
        await api.request(API + "/save", { method: "POST", body: JSON.stringify(payload) });
      }
      Fluid.dialog.close(el.modal);

      if (adding) {
        /* Rahbar hisobi ochildi — buni o'tkinchi toast'da qoldirmaymiz, chunki
           parol bir marta aytiladi. Uzoqroq turadi. */
        notify("success", "«" + payload.title + "» qo'shildi", { duration: 9000 });
        notify("info",
          "Rahbar hisobi ochildi: login «" + (predictUsername(payload.title) || "—") + "», parol «1234». " +
          "Login band bo'lgan bo'lsa oxiriga raqam qo'shilgan.",
          { title: "Kirish ma'lumotlari", duration: 0 });
      } else {
        notify("success", "«" + payload.title + "» yangilandi");
      }
      await load();
    } catch (error) {
      if (!api.expired()) alertIn(el.formError, error.message);
    } finally {
      setBusy(el.submit, el.submitLabel, false, action, busyText);
    }
  }

  /* ── O'chirish ──────────────────────────────────────────────────────────── */

  function askDelete(company, trigger) {
    removing = company;
    el.deleteName.textContent = "«" + (company.title || "—") + "»";
    alertIn(el.deleteError, null);
    Fluid.dialog.open(el.deleteModal, trigger);
  }

  async function confirmDelete() {
    if (!removing) return;

    var target = removing;
    alertIn(el.deleteError, null);
    setBusy(el.deleteConfirm, el.deleteLabel, true, "O'chirish", "O'chirilmoqda...");
    try {
      await api.request(API + "/" + target.id, { method: "DELETE" });
      removing = null;
      Fluid.dialog.close(el.deleteModal);
      notify("success", "«" + (target.title || "") + "» va uning xodimlari o'chirildi");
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

  el.form.addEventListener("submit", submitForm);
  el.title.addEventListener("input", syncUsernamePreview);

  el.phone.addEventListener("blur", function () {
    el.phone.value = formatPhone(el.phone.value);
  });

  /* Xaritadan olingan «41.29950, 69.24010» juftligini ikkiga bo'lamiz — buni
     qo'lda ajratish eng ko'p uchraydigan zerikarli ish. */
  el.latitude.addEventListener("input", function () {
    var parts = el.latitude.value.split(/\s*[,;]\s*|\s+/).filter(Boolean);
    if (parts.length !== 2) return;
    if (!isFinite(Number(parts[0])) || !isFinite(Number(parts[1]))) return;
    el.latitude.value = parts[0];
    el.longitude.value = parts[1];
    Fluid.field.clear(el.longitude);
    el.longitude.focus();
  });

  el.rows.addEventListener("click", function (event) {
    var row = event.target.closest("tr[data-id]");
    if (!row) return;

    var company = companies.find(function (item) {
      return String(item.id) === row.dataset.id;
    });
    if (!company) return;

    var edit = event.target.closest("[data-company-edit]");
    var remove = event.target.closest("[data-company-remove]");
    if (edit) openForm(company, edit);
    else if (remove) askDelete(company, remove);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var create = target.closest("[data-company-create]");
    if (create) {
      openForm(null, create);
      return;
    }
    if (target.closest("[data-company-cancel]")) Fluid.dialog.close(el.modal);
    else if (target.closest("[data-company-delete-cancel]")) Fluid.dialog.close(el.deleteModal);
    else if (target.closest("[data-company-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-company-reload]")) load();
    else if (target.closest("[data-company-clear-filters]")) {
      search = "";
      el.search.value = "";
      render();
      el.search.focus();
    }
  });

  load();
})();
