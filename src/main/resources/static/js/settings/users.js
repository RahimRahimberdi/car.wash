/**
 * Xodimlar sahifasi — /api/user uchun to'liq CRUD.
 *
 * Ishlatilgan endpointlar (UserResource):
 *   GET    /api/user            joriy kompaniyaning faol xodimlari (UserResponse)
 *   POST   /api/user            multipart/form-data — { fullName, phoneNumber, username, password, avatar? }
 *   PUT    /api/user/{id}       o'sha multipart tana
 *   DELETE /api/user/{id}       soft delete — isActive = false
 *
 * GET /api/user/{id} ham bor, lekin ishlatilmaydi: ro'yxat to'liq UserResponse
 * qaytaradi, ya'ni tahrirlash uchun qo'shimcha so'rov shart emas.
 *
 * API'ning uchta cheklovi interfeysga bevosita ta'sir qiladi — ularning
 * hammasi ataylab yashirilmagan, chunki yolg'on gapiradigan boshqaruv
 * elementi eng yomon variant:
 *
 *   1. Rol. save() uni qat'iy `Roles.EMPLOYEE` qiladi, update() esa rolga
 *      umuman tegmaydi. Shuning uchun formada rol tanlash yo'q.
 *   2. Parol. update() ham validate() dan o'tadi va parolni bo'sh qoldirishga
 *      yo'l qo'ymaydi — "bo'sh qoldirsangiz eski parol qoladi" naqshi bu yerda
 *      400 qaytaradi. Tahrirlashda parol majburiy va har safar yangilanadi.
 *   3. Rasm. UserResponse'da `avatar` maydoni yo'q va yuklangan fayllar
 *      (users.avatar.path) HTTP orqali tarqatilmaydi. Rasmni jo'natish
 *      mumkin, qaytarib ko'rsatish esa mumkin emas.
 *
 * So'rov multipart bo'lgani uchun tana JSON emas, FormData. Content-Type ni
 * qo'lda qo'ymaymiz — /js/lib/api.js buni FormData'ni ko'rib o'zi hal qiladi.
 *
 * Har bir o'zgarishdan keyin ro'yxat serverdan qayta o'qiladi.
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;
  var API = "/api/user";
  var MAX_AVATAR_BYTES = 10 * 1024 * 1024; /* spring.servlet.multipart.max-file-size */

  /* Roles enum'da uz nomlari bor, lekin Jackson enum'ni name() bo'yicha
     serializatsiya qiladi — ya'ni bizga "EMPLOYEE" keladi. */
  var ROLES = {
    SUPER_ADMIN: { label: "Super Admin", badge: "border-violet-500/25 bg-violet-500/10 text-violet-400" },
    COMPANY_MANAGER: { label: "Rahbar", badge: "border-amber-500/25 bg-amber-500/10 text-amber-400" },
    EMPLOYEE: { label: "Ishchi", badge: "border-brand-500/25 bg-brand-500/10 text-brand-400" }
  };
  var UNKNOWN_ROLE = { badge: "border-line bg-white/[0.04] text-slate-300" };

  /* Server xabarlari ingliz tilida qaytadi (ErrorResponse.message). */
  var api = Fluid.apiClient({
    "Username already exists":
      "Bu login band. U o'chirilgan xodimga ham tegishli bo'lishi mumkin — boshqa login tanlang.",
    "User not found": "Xodim topilmadi. Ro'yxat eskirgan bo'lishi mumkin.",
    "Full name is required": "To'liq ism kiritilishi shart",
    "Phone number is required": "Telefon raqami kiritilishi shart",
    "Username is required": "Login kiritilishi shart",
    "Password is required": "Parol kiritilishi shart",
    "User unauthorized": "Seans tugagan. Qaytadan kiring.",
    "Company not found": "Kompaniya topilmadi",
    "Internal server error": "Serverda kutilmagan xatolik yuz berdi"
  });

  var ICON_EDIT = '<iconsax-icon name="edit-2" type="linear" size="18"></iconsax-icon>';
  var ICON_TRASH = '<iconsax-icon name="trash" type="linear" size="18"></iconsax-icon>';

  var page = document.getElementById("main");
  var currentUserId = page ? String(page.getAttribute("data-current-user-id") || "") : "";

  var el = {
    search: document.getElementById("user-search"),
    roleFilter: document.getElementById("user-role-filter"),
    count: document.getElementById("user-count"),
    loading: document.getElementById("user-loading"),
    table: document.getElementById("user-table"),
    rows: document.getElementById("user-rows"),
    empty: document.getElementById("user-empty"),
    noResults: document.getElementById("user-no-results"),
    noResultsText: document.getElementById("user-no-results-text"),
    error: document.getElementById("user-error"),
    errorTitle: document.getElementById("user-error-title"),
    errorText: document.getElementById("user-error-text"),

    modal: document.getElementById("user-modal"),
    form: document.getElementById("user-form"),
    modalTitle: document.getElementById("user-modal-title"),
    modalText: document.getElementById("user-modal-text"),
    fullName: document.getElementById("user-full-name"),
    phone: document.getElementById("user-phone"),
    username: document.getElementById("user-username"),
    password: document.getElementById("user-password"),
    passwordLabel: document.querySelector("[data-password-label]"),
    passwordNote: document.getElementById("user-password-note"),
    roleNote: document.getElementById("user-role-note"),
    avatar: document.getElementById("user-avatar"),
    avatarImage: document.querySelector("[data-avatar-image]"),
    avatarInitial: document.querySelector("[data-avatar-initial]"),
    avatarLabel: document.querySelector("[data-avatar-label]"),
    avatarClear: document.querySelector("[data-avatar-clear]"),
    submit: document.querySelector("[data-user-submit]"),
    submitLabel: document.querySelector("[data-user-submit-label]"),
    formError: document.getElementById("user-form-error"),

    deleteModal: document.getElementById("user-delete-modal"),
    deleteName: document.getElementById("user-delete-name"),
    deleteConfirm: document.querySelector("[data-user-delete-confirm]"),
    deleteLabel: document.querySelector("[data-user-delete-label]"),
    deleteError: document.getElementById("user-delete-error")
  };

  var users = [];
  var search = "";
  var roleFilter = "";
  var editing = null;
  var removing = null;
  var previewUrl = null;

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

  function roleOf(name) {
    return ROLES[name] || UNKNOWN_ROLE;
  }

  function roleLabel(name) {
    if (!name) return "—";
    var known = ROLES[name];
    if (known) return known.label;
    /* Enum'ga yangi qiymat qo'shilsa ham chiroyli ko'rinsin. */
    return name.charAt(0) + name.slice(1).toLowerCase().replace(/_/g, " ");
  }

  function displayName(user) {
    var name = String(user.fullName || "").trim();
    return name || user.username || "Nomsiz";
  }

  function initialOf(text) {
    var value = String(text || "").trim();
    return value ? value.charAt(0).toUpperCase() : "?";
  }

  /**
   * O'zbek raqamini o'qishga qulay ko'rinishga keltiradi, boshqa hamma narsani
   * teginmay qoldiradi — server hech qanday formatni talab qilmaydi, shuning
   * uchun mos kelmagan raqamni "to'g'rilash" foydalanuvchiga qarshi ish bo'lardi.
   */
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

  /* LocalDateTime Jackson'da ISO satr bo'lib keladi, lekin sozlama o'zgarsa
     massiv ([yyyy, M, d, H, m, s]) bo'lib ham kelishi mumkin. */
  function formatDate(value) {
    if (!value) return "—";
    var date;
    if (Array.isArray(value)) {
      date = new Date(value[0], (value[1] || 1) - 1, value[2] || 1, value[3] || 0, value[4] || 0, value[5] || 0);
    } else {
      date = new Date(value);
    }
    if (isNaN(date.getTime())) return "—";
    return pad(date.getDate()) + "." + pad(date.getMonth() + 1) + "." + date.getFullYear();
  }

  function isSelf(user) {
    return !!currentUserId && String(user.id) === currentUserId;
  }

  /* ── Jadval ─────────────────────────────────────────────────────────────── */

  function filtered() {
    var query = search.trim().toLowerCase();
    return users.filter(function (user) {
      if (roleFilter && user.role !== roleFilter) return false;
      if (!query) return true;
      var haystack = [user.fullName, user.username, user.phoneNumber]
        .map(function (part) {
          return String(part || "").toLowerCase();
        })
        .join(" ");
      /* Raqamni "+998 90" deb ham, "998 90" deb ham, "9090" deb ham qidirish
         mumkin bo'lsin. */
      var digits = query.replace(/\D/g, "");
      if (digits && String(user.phoneNumber || "").replace(/\D/g, "").indexOf(digits) !== -1) return true;
      return haystack.indexOf(query) !== -1;
    });
  }

  function buildRow(user, index) {
    var name = displayName(user);
    var self = isSelf(user);

    var tr = document.createElement("tr");
    tr.dataset.id = user.id;
    tr.className = "transition hover:bg-white/[0.02]";
    tr.innerHTML =
      '<td class="px-5 py-3.5 align-middle text-sm tabular-nums text-subtle" data-cell="index"></td>' +
      '<td class="px-5 py-3.5 align-middle">' +
        '<div class="flex items-center gap-3">' +
          '<span data-cell="initial" aria-hidden="true" ' +
            'class="flex size-10 shrink-0 items-center justify-center rounded-full border border-line ' +
            'bg-gradient-to-br from-brand-600/30 to-brand-500/10 text-sm font-bold text-white"></span>' +
          '<div class="min-w-0">' +
            '<p class="truncate text-base font-medium text-white" data-cell="name"></p>' +
            '<p class="truncate text-xs text-subtle" data-cell="username"></p>' +
          '</div>' +
          (self
            ? '<span class="shrink-0 rounded-lg border border-line bg-white/[0.04] px-2 py-0.5 text-2xs font-medium uppercase text-muted">Siz</span>'
            : "") +
        '</div>' +
      '</td>' +
      '<td class="px-5 py-3.5 align-middle text-sm tabular-nums text-muted" data-cell="phone"></td>' +
      '<td class="px-5 py-3.5 align-middle">' +
        '<span data-cell="role" class="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ' +
          roleOf(user.role).badge + '"></span>' +
      '</td>' +
      '<td class="px-5 py-3.5 align-middle text-sm tabular-nums text-muted" data-cell="created"></td>' +
      '<td class="px-5 py-3.5 align-middle">' +
        '<div class="flex items-center justify-end gap-3">' +
          '<button type="button" data-user-edit ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition hover:border-brand-500/40 hover:bg-brand-500/10 hover:text-brand-400">' +
            ICON_EDIT +
          '</button>' +
          /* O'zini o'chirish — tizimdan chiqib ketishning eng jim yo'li.
             Tugma qoladi, lekin o'chirilgan va sababi aytilgan. */
          '<button type="button" data-user-remove' + (self ? " disabled" : "") + ' ' +
            'class="tap flex size-9 items-center justify-center rounded-xl border border-line text-muted transition ' +
            'hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400 ' +
            'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-transparent disabled:hover:text-muted">' +
            ICON_TRASH +
          '</button>' +
        '</div>' +
      '</td>';

    /* Foydalanuvchi kiritgan matnlar — faqat textContent orqali. */
    tr.querySelector('[data-cell="index"]').textContent = index + 1;
    tr.querySelector('[data-cell="initial"]').textContent = initialOf(name);
    tr.querySelector('[data-cell="name"]').textContent = name;
    tr.querySelector('[data-cell="username"]').textContent = "@" + (user.username || "—");
    tr.querySelector('[data-cell="phone"]').textContent = formatPhone(user.phoneNumber) || "—";
    tr.querySelector('[data-cell="role"]').textContent = roleLabel(user.role);
    tr.querySelector('[data-cell="created"]').textContent = formatDate(user.createdAt);

    tr.querySelector("[data-user-edit]").setAttribute("aria-label", name + " — tahrirlash");
    var remove = tr.querySelector("[data-user-remove]");
    remove.setAttribute(
      "aria-label",
      self ? "O'z hisobingizni o'chirib bo'lmaydi" : name + " — o'chirish"
    );
    if (self) remove.title = "O'z hisobingizni o'chirib bo'lmaydi";
    return tr;
  }

  function render() {
    var list = filtered();
    var narrowed = list.length !== users.length;

    el.count.textContent = narrowed
      ? list.length + " / " + users.length + " ta"
      : users.length + " ta";

    if (!list.length) {
      if (users.length) {
        el.noResultsText.textContent = search.trim()
          ? "«" + search.trim() + "» so'roviga mos xodim yo'q."
          : "Tanlangan roldagi xodim yo'q.";
        show("no-results");
      } else {
        show("empty");
      }
      return;
    }

    var rows = document.createDocumentFragment();
    list.forEach(function (user, index) {
      rows.appendChild(buildRow(user, index));
    });
    el.rows.replaceChildren(rows);
    show("table");
  }

  /* ── Yuklash ────────────────────────────────────────────────────────────── */

  async function load() {
    show("loading");
    try {
      var data = await api.request(API);
      users = Array.isArray(data) ? data : [];
      /* Rahbar tepada, keyin ism bo'yicha — ro'yxat har safar bir xil tartibda
         ochilsin. */
      var weight = { SUPER_ADMIN: 0, COMPANY_MANAGER: 1, EMPLOYEE: 2 };
      users.sort(function (a, b) {
        var diff = (weight[a.role] === undefined ? 3 : weight[a.role]) -
          (weight[b.role] === undefined ? 3 : weight[b.role]);
        if (diff) return diff;
        return String(displayName(a)).localeCompare(String(displayName(b)), "uz");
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

  /* ── Rasm ───────────────────────────────────────────────────────────────── */

  function releasePreview() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
  }

  function resetAvatar(initial) {
    releasePreview();
    el.avatar.value = "";
    el.avatarImage.hidden = true;
    el.avatarImage.removeAttribute("src");
    el.avatarInitial.hidden = false;
    el.avatarInitial.textContent = initial || "?";
    el.avatarLabel.textContent = "Rasm tanlash";
    el.avatarClear.hidden = true;
    Fluid.field.clear(el.avatar);
  }

  function onAvatarChange() {
    var file = el.avatar.files && el.avatar.files[0];
    if (!file) {
      resetAvatar(initialOf(el.fullName.value));
      return;
    }

    /* Server chegarasi 10 MB. Undan oshsa Spring MaxUploadSizeExceeded ni
       umumiy handler ushlab, "Internal server error" qaytaradi — foydalanuvchi
       sababini bilmay qoladi. Shuning uchun bu yerda to'xtatamiz. */
    if (file.size > MAX_AVATAR_BYTES) {
      var mb = (file.size / 1024 / 1024).toFixed(1);
      resetAvatar(initialOf(el.fullName.value));
      Fluid.field.mark(el.avatar, "Rasm 10 MB dan kichik bo'lishi kerak (tanlangani " + mb + " MB)");
      return;
    }
    if (file.type && file.type.indexOf("image/") !== 0) {
      resetAvatar(initialOf(el.fullName.value));
      Fluid.field.mark(el.avatar, "Faqat rasm fayli tanlanadi");
      return;
    }

    Fluid.field.clear(el.avatar);
    releasePreview();
    previewUrl = URL.createObjectURL(file);
    el.avatarImage.src = previewUrl;
    el.avatarImage.hidden = false;
    el.avatarInitial.hidden = true;
    el.avatarLabel.textContent = "Boshqa rasm";
    el.avatarClear.hidden = false;
  }

  /* ── Tekshirish ─────────────────────────────────────────────────────────── */

  function checkFullName(value) {
    if (!String(value || "").trim()) return "To'liq ism kiritilishi shart";
    return null;
  }

  function checkPhone(value) {
    var text = String(value || "").trim();
    if (!text) return "Telefon raqami kiritilishi shart";
    if (text.replace(/\D/g, "").length < 7) return "Telefon raqami to'liq emas";
    return null;
  }

  function checkUsername(value) {
    var text = String(value || "").trim();
    if (!text) return "Login kiritilishi shart";
    if (/\s/.test(text)) return "Loginda bo'sh joy bo'lmasligi kerak";

    /* Serverga bormasdan ham aniq bo'ladigan takrorlanish. Server bundan
       kengroq tekshiradi — o'chirilgan xodimlarning loginlari ham band
       bo'lib qolaveradi, u holda javob xabari chiqadi. */
    var duplicate = users.some(function (user) {
      return (!editing || user.id !== editing.id) &&
        String(user.username || "").toLowerCase() === text.toLowerCase();
    });
    if (duplicate) return "Bunday login allaqachon mavjud";
    return null;
  }

  function checkPassword(value) {
    var text = String(value || "");
    if (!text.trim()) return "Parol kiritilishi shart";
    if (text.length < 4) return "Parol kamida 4 belgidan iborat bo'lsin";
    return null;
  }

  Fluid.field.live(el.fullName, checkFullName);
  Fluid.field.live(el.phone, checkPhone);
  Fluid.field.live(el.username, checkUsername);
  Fluid.field.live(el.password, checkPassword);

  /* ── Qo'shish / tahrirlash ──────────────────────────────────────────────── */

  function openForm(user, trigger) {
    editing = user || null;

    el.modalTitle.textContent = editing ? "Xodimni tahrirlash" : "Yangi xodim";
    el.modalText.textContent = editing
      ? "Ma'lumotlarini yangilang va yangi parol bering"
      : "Ism, telefon va kirish ma'lumotlarini kiriting";
    el.submitLabel.textContent = editing ? "Saqlash" : "Qo'shish";

    el.fullName.value = editing ? editing.fullName || "" : "";
    el.phone.value = editing ? formatPhone(editing.phoneNumber) : "";
    el.username.value = editing ? editing.username || "" : "";
    el.password.value = "";
    el.password.type = "password";

    /* Tahrirlashda parol majburiyligini oldindan aytamiz — saqlashda 400 bilan
       kutib olish emas. */
    el.passwordLabel.textContent = editing ? "Yangi parol" : "Parol";
    el.passwordNote.hidden = !editing;
    el.password.setAttribute(
      "autocomplete",
      editing ? "new-password" : "new-password"
    );

    el.roleNote.querySelector("[data-text]").textContent = editing
      ? "Roli: " + roleLabel(editing.role) + ". Rolni interfeys orqali o'zgartirib bo'lmaydi — u serverda belgilanadi."
      : "Yangi xodim «Ishchi» rolida qo'shiladi. Rolni interfeys orqali o'zgartirib bo'lmaydi.";

    resetAvatar(initialOf(editing ? displayName(editing) : ""));
    alertIn(el.formError, null);
    Fluid.field.clearAll(el.form);

    Fluid.dialog.open(el.modal, trigger);
    el.fullName.focus();
  }

  function setBusy(button, label, busy, text, busyText) {
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
    label.textContent = busy ? busyText : text;
  }

  /**
   * Har bir xato o'z maydoni yonida chiqadi. Qaytadi: birinchi muammoli
   * element (fokus uchun) yoki yuboriladigan FormData.
   */
  function collect() {
    var problems = [];

    var fields = [
      { control: el.fullName, message: checkFullName(el.fullName.value) },
      { control: el.phone, message: checkPhone(el.phone.value) },
      { control: el.username, message: checkUsername(el.username.value) },
      { control: el.password, message: checkPassword(el.password.value) }
    ];

    fields.forEach(function (item) {
      if (!item.message) return;
      Fluid.field.mark(item.control, item.message);
      problems.push(item.control);
    });

    if (problems.length) return { focus: problems[0] };

    /* @ModelAttribute UserRequest maydonlari bilan bir xil nomlar. */
    var body = new FormData();
    body.append("fullName", el.fullName.value.trim());
    body.append("phoneNumber", el.phone.value.trim());
    body.append("username", el.username.value.trim());
    body.append("password", el.password.value);

    /* Rasm tanlanmagan bo'lsa qismni umuman qo'shmaymiz: update() bo'sh
       faylni ko'rsa eskisini saqlab qoladi, bo'sh qism esa keraksiz. */
    var file = el.avatar.files && el.avatar.files[0];
    if (file) body.append("avatar", file, file.name);

    return { body: body, name: el.fullName.value.trim() };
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

    var adding = !editing;
    var action = adding ? "Qo'shish" : "Saqlash";
    var busyText = adding ? "Qo'shilmoqda..." : "Saqlanmoqda...";
    alertIn(el.formError, null);
    setBusy(el.submit, el.submitLabel, true, action, busyText);
    try {
      if (editing) {
        await api.request(API + "/" + editing.id, { method: "PUT", body: result.body });
      } else {
        await api.request(API, { method: "POST", body: result.body });
      }
      Fluid.dialog.close(el.modal);
      notify("success", "«" + result.name + "» " + (adding ? "qo'shildi" : "yangilandi"));
      await load();
    } catch (error) {
      if (!api.expired()) alertIn(el.formError, error.message);
    } finally {
      setBusy(el.submit, el.submitLabel, false, action, busyText);
    }
  }

  /* ── O'chirish ──────────────────────────────────────────────────────────── */

  function askDelete(user, trigger) {
    if (isSelf(user)) {
      notify("warning", "O'z hisobingizni o'chirib bo'lmaydi");
      return;
    }
    removing = user;
    el.deleteName.textContent = "«" + displayName(user) + "»";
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
      notify("success", "«" + displayName(target) + "» o'chirildi");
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

  el.roleFilter.addEventListener("change", function () {
    roleFilter = el.roleFilter.value;
    if (!el.error.hidden) return;
    render();
  });

  el.form.addEventListener("submit", submitForm);
  el.avatar.addEventListener("change", onAvatarChange);

  /* Rasm tanlanmagan bo'lsa, bosh harf ism bilan birga o'zgarib boradi. */
  el.fullName.addEventListener("input", function () {
    if (el.avatar.files && el.avatar.files.length) return;
    el.avatarInitial.textContent = initialOf(el.fullName.value);
  });

  /* Raqam maydondan chiqqanda o'qishga qulay ko'rinishga keladi. */
  el.phone.addEventListener("blur", function () {
    el.phone.value = formatPhone(el.phone.value);
  });

  el.rows.addEventListener("click", function (event) {
    var row = event.target.closest("tr[data-id]");
    if (!row) return;

    var user = users.find(function (item) {
      return String(item.id) === row.dataset.id;
    });
    if (!user) return;

    var edit = event.target.closest("[data-user-edit]");
    var remove = event.target.closest("[data-user-remove]");
    if (edit) openForm(user, edit);
    else if (remove && !remove.disabled) askDelete(user, remove);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var create = target.closest("[data-user-create]");
    if (create) {
      openForm(null, create);
      return;
    }
    if (target.closest("[data-avatar-clear]")) {
      resetAvatar(initialOf(el.fullName.value));
      el.avatar.focus();
    } else if (target.closest("[data-user-cancel]")) Fluid.dialog.close(el.modal);
    else if (target.closest("[data-user-delete-cancel]")) Fluid.dialog.close(el.deleteModal);
    else if (target.closest("[data-user-delete-confirm]")) confirmDelete();
    else if (target.closest("[data-user-reload]")) load();
    else if (target.closest("[data-user-clear-filters]")) {
      search = "";
      roleFilter = "";
      el.search.value = "";
      el.roleFilter.value = "";
      render();
      el.search.focus();
    }
  });

  /* Oyna yopilganda ko'rib turilgan rasm uchun ajratilgan xotira bo'shatiladi. */
  el.modal.addEventListener("close", function () {
    releasePreview();
  });

  load();
})();
