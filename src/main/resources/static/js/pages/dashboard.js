/**
 * Boshqaruv paneli (Dashboard) sahifasi skripti.
 *
 * - Chart.js orqali daromad dinamikasi grafigi
 * - Chart.js orqali xodimlar unumdorligi (reyting) grafigi (qiymati ko'plari 1-chiqadi)
 * - OrdersResource API lari bilan to'liq integratsiya:
 *     1. POST /api/orders/dashboard (KPI kartalari, xodimlar unumdorligi, buyurtmalar jadvali)
 *     2. POST /api/orders/diagram (Daromad dinamikasi grafigi)
 * - Dinamik chart davri (Oylik/Yillik, oy/yil) o'zgarganda FAQAT /api/orders/diagram ga so'rov
 * - Top 5 ta KPI kartochkasi yoki sana oralig'i o'zgarganda serverga so'rov
 * - Buyurtmalar jadvali uchun to'liq sahifalash (Pagination) va qidiruv (Live Search)
 * - Jadvalni Excel (.xlsx) formatida yuklab olish (SheetJS XLSX)
 * - O'zbekiston davlat avtoraqami (Uzbekistan License Plate) 1-to-1 original dizayn
 * - motion.js (Fluid.spring) orqali taktil press fizikasi va jonli son hisoblash animatsiyalari
 */
(function () {
  "use strict";

  var Fluid = window.Fluid;

  // Dashboard global holati
  window.DashboardState = {
    selectedCondition: 0, // 0-jami, 1-ishchi ulushi, 2-xarajat, 3-foyda, 4-order
    isMonthly: true,      // true: Oylik (kunlar bo'yicha), false: Yillik (oylar bo'yicha)
    selectedMonth: "2026-09",
    selectedYear: 2026,
    dateRange: {
      start: "2026-01-01",
      end: "2026-12-31",
      preset: "all"
    },
    orders: [],           // Serverdan kelgan barcha buyurtmalar
    filteredOrders: [],   // Qidiruv bo'yicha filtrlangan buyurtmalar
    pagination: {
      page: 1,
      pageSize: 10
    },
    chartInstance: null,        // Daromad dinamikasi grafigi
    workersChartInstance: null  // Xodimlar unumdorligi grafigi
  };

  // Kartochka mavzulari va ranglari (Chart.js uchun)
  var CONDITION_THEMES = {
    0: {
      color: "#3b82f6",
      rgba: "59, 130, 246",
      title: "Jami summa dinamikasi",
      unit: "so'm"
    },
    1: {
      color: "#10b981",
      rgba: "16, 185, 129",
      title: "Tozalash ishlari dinamikasi",
      unit: "so'm"
    },
    2: {
      color: "#f59e0b",
      rgba: "245, 158, 11",
      title: "Barcha xarajat dinamikasi",
      unit: "so'm"
    },
    3: {
      color: "#06b6d4",
      rgba: "6, 182, 212",
      title: "Sof foyda dinamikasi",
      unit: "so'm"
    },
    4: {
      color: "#a855f7",
      rgba: "168, 85, 247",
      title: "Buyurtmalar soni dinamikasi",
      unit: "ta"
    }
  };

  // API mijozi
  var apiClient = (Fluid && typeof Fluid.apiClient === "function") ? Fluid.apiClient() : null;

  async function postApi(path, body) {
    if (apiClient) {
      return await apiClient.request(path, {
        method: "POST",
        body: JSON.stringify(body)
      });
    }

    var res = await fetch(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      throw new Error("HTTP xatolik: " + res.status);
    }
    var json = await res.json();
    return json && json.data ? json.data : json;
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     DOM TAYYOR BO'LGANDA ISHGA TUSHIRISH
     ═══════════════════════════════════════════════════════════════════════════ */
  document.addEventListener("DOMContentLoaded", function () {
    initBranchDropdown();
    initStatCards();
    initPeriodFilter();
    initDateRangeFilter();
    initOrdersSearch();
    initPaginationButtons();
    initExcelExport();
    initFluidCardPhysics();
    initDashboardChart();

    // Boshlang'ich ma'lumotlarni serverdan olish
    loadDashboardStats();
    loadDashboardDiagram();
  });

  /* ═══════════════════════════════════════════════════════════════════════════
     1. CHART.JS: DAROMAD DINAMIKASI GRAFIGI
     ═══════════════════════════════════════════════════════════════════════════ */
  function initDashboardChart() {
    var canvas = document.getElementById("dashboardChart");
    if (!canvas || !window.Chart) return;

    var ctx = canvas.getContext("2d");
    var theme = CONDITION_THEMES[window.DashboardState.selectedCondition] || CONDITION_THEMES[0];

    var gradient = ctx.createLinearGradient(0, 0, 0, 260);
    gradient.addColorStop(0, "rgba(" + theme.rgba + ", 0.35)");
    gradient.addColorStop(0.7, "rgba(" + theme.rgba + ", 0.06)");
    gradient.addColorStop(1, "rgba(" + theme.rgba + ", 0.0)");

    window.DashboardState.chartInstance = new window.Chart(ctx, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            label: theme.title,
            data: [],
            borderColor: theme.color,
            borderWidth: 2.5,
            backgroundColor: gradient,
            fill: true,
            tension: 0.35,
            pointRadius: 4,
            pointHoverRadius: 7,
            pointBackgroundColor: theme.color,
            pointBorderColor: "#0e131b",
            pointBorderWidth: 2,
            pointHitRadius: 14
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 600,
          easing: "easeOutQuart"
        },
        interaction: {
          mode: "index",
          intersect: false
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(14, 19, 27, 0.95)",
            borderColor: "rgba(255, 255, 255, 0.12)",
            borderWidth: 1,
            titleColor: "#94a3b8",
            titleFont: { size: 11, weight: "bold" },
            bodyColor: "#ffffff",
            bodyFont: { size: 13, weight: "600" },
            padding: 10,
            cornerRadius: 10,
            displayColors: false,
            callbacks: {
              label: function (context) {
                var val = context.raw != null ? context.raw : 0;
                var isCount = window.DashboardState.selectedCondition === 4;
                return isCount
                  ? formatMoney(val) + " ta buyurtma"
                  : formatMoney(val) + " so'm";
              }
            }
          }
        },
        scales: {
          x: {
            grid: {
              color: "rgba(255, 255, 255, 0.04)",
              drawBorder: false
            },
            ticks: {
              color: "#94a3b8",
              font: { size: 11, family: "sans-serif" },
              maxRotation: 45
            }
          },
          y: {
            beginAtZero: true,
            grid: {
              color: "rgba(255, 255, 255, 0.05)",
              borderDash: [4, 4],
              drawBorder: false
            },
            ticks: {
              color: "#64748b",
              font: { size: 11, family: "sans-serif" },
              callback: function (val) {
                if (window.DashboardState.selectedCondition === 4) {
                  return val;
                }
                if (val >= 1000000) {
                  return (val / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
                }
                if (val >= 1000) {
                  return (val / 1000).toFixed(0) + "k";
                }
                return val;
              }
            }
          }
        }
      }
    });
  }

  function updateChart(progressList) {
    var chart = window.DashboardState.chartInstance;
    if (!chart) {
      initDashboardChart();
      chart = window.DashboardState.chartInstance;
      if (!chart) return;
    }

    var theme = CONDITION_THEMES[window.DashboardState.selectedCondition] || CONDITION_THEMES[0];
    var ctx = chart.ctx;

    var gradient = ctx.createLinearGradient(0, 0, 0, 260);
    gradient.addColorStop(0, "rgba(" + theme.rgba + ", 0.35)");
    gradient.addColorStop(0.7, "rgba(" + theme.rgba + ", 0.06)");
    gradient.addColorStop(1, "rgba(" + theme.rgba + ", 0.0)");

    var labels = (progressList || []).map(function (item) { return item.key; });
    var values = (progressList || []).map(function (item) { return Number(item.value) || 0; });

    chart.data.labels = labels;
    chart.data.datasets[0].label = theme.title;
    chart.data.datasets[0].data = values;
    chart.data.datasets[0].borderColor = theme.color;
    chart.data.datasets[0].backgroundColor = gradient;
    chart.data.datasets[0].pointBackgroundColor = theme.color;

    chart.update();
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     2. GET DASHBOARD DIAGRAM (/api/orders/diagram)
     Faqat dinamik chart sanasi yoki rejim o'zgarganda chaqiriladi
     ═══════════════════════════════════════════════════════════════════════════ */
  async function loadDashboardDiagram() {
    var isMonthly = window.DashboardState.isMonthly;
    var year = window.DashboardState.selectedYear || 2026;
    var month = null;

    if (isMonthly) {
      var monthStr = window.DashboardState.selectedMonth || "2026-09";
      var parts = monthStr.split("-");
      year = parseInt(parts[0], 10) || 2026;
      month = parseInt(parts[1], 10) || 9;
    }

    var requestBody = {
      year: year,
      month: isMonthly ? month : null,
      condition: window.DashboardState.selectedCondition,
      isMonthly: isMonthly
    };

    try {
      var raw = await postApi("/api/orders/diagram", requestBody);
      var data = (raw && raw.data) ? raw.data : raw;
      updateChart(data || []);
    } catch (err) {
      console.error("Diagramma ma'lumotlarini olishda xatolik:", err);
      if (window.notify) {
        window.notify("error", "Diagramma ma'lumotlarini yuklab bo'lmadi");
      }
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     3. GET DASHBOARD STATS (/api/orders/dashboard)
     KPI kartalari, xodimlar unumdorligi va buyurtmalar jadvali
     ═══════════════════════════════════════════════════════════════════════════ */
  async function loadDashboardStats() {
    var startVal = window.DashboardState.dateRange.start;
    var endVal = window.DashboardState.dateRange.end;

    // Sana oralig'i (ISO format: YYYY-MM-DDT00:00:00)
    var startIso = startVal ? startVal + "T00:00:00" : "2020-01-01T00:00:00";
    var endIso = endVal ? endVal + "T23:59:59" : "2099-12-31T23:59:59";

    var requestBody = {
      condition: window.DashboardState.selectedCondition,
      start: startIso,
      end: endIso
    };

    var loadingRow = document.getElementById("ordersLoadingRow");
    if (loadingRow) loadingRow.classList.remove("hidden");

    try {
      var rawStats = await postApi("/api/orders/dashboard", requestBody);
      if (!rawStats) return;

      var stats = (rawStats && rawStats.data) ? rawStats.data : rawStats;

      // 1. KPI kartalarini yangilash
      updateKpiCards(stats);

      // 2. Xodimlar unumdorligini Chart.js orqali chiqarish (qiymati ko'plar 1-chiqadi)
      renderWorkersProgress(stats.workersProgress || []);

      // 3. Buyurtmalar ro'yxatini yangilash
      var rawOrders = [];
      if (stats.orders && Array.isArray(stats.orders.content)) {
        rawOrders = stats.orders.content;
      } else if (Array.isArray(stats.orders)) {
        rawOrders = stats.orders;
      }
      setOrders(rawOrders);
    } catch (err) {
      console.error("Dashboard statistikalarini olishda xatolik:", err);
      if (window.notify) {
        window.notify("error", "Dashboard statistikalarini yuklab bo'lmadi");
      }
      setOrders([]);
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     4. KPI KARTALARINI JONLI ANIMATSIYA BILAN YANGILASH
     ═══════════════════════════════════════════════════════════════════════════ */
  function updateKpiCards(stats) {
    if (!stats) return;

    var totalAmount = stats.totalAmount != null ? Number(stats.totalAmount) : 0;
    var workersShare = stats.workersShare != null ? Number(stats.workersShare) : 0;
    var workersDebt = stats.workersDebt != null ? Number(stats.workersDebt) : 0;
    var debtWorkers = stats.debtWorkers != null ? Number(stats.debtWorkers) : 0;
    var profit = stats.profit != null ? Number(stats.profit) : 0;
    var totalOrders = stats.totalOrders != null ? Number(stats.totalOrders) : 0;

    animateValue("statTotalAmount", totalAmount);
    animateValue("statWorkersShare", workersShare);
    animateDebtValue("statWorkersDebt", workersDebt, debtWorkers);
    animateValue("statProfit", profit);
    animateValue("statTotalOrders", totalOrders);
  }

  function animateValue(elemId, targetNum) {
    var elem = document.getElementById(elemId);
    if (!elem) return;

    var num = targetNum != null ? Number(targetNum) : 0;
    if (isNaN(num)) num = 0;

    // Har doim birinchi bo'lib qiymatni darhol o'rnatamiz (0 bo'lib qotib qolmasligi uchun)
    elem.textContent = formatMoney(num);

    // Agar Fluid.spring mavjud bo'lsa, prujina sanash animatsiyasini qo'llaymiz
    if (Fluid && typeof Fluid.spring === "function" && !Fluid.reduced()) {
      try {
        var currentVal = parseFloat(elem.getAttribute("data-value")) || 0;
        elem.setAttribute("data-value", String(num));

        var spring = Fluid.spring({
          from: currentVal,
          damping: 1.0,
          response: 0.75,
          onUpdate: function (val) {
            elem.textContent = formatMoney(Math.round(val));
          },
          onRest: function () {
            elem.textContent = formatMoney(Math.round(num));
          }
        });
        // MUHIM: to() chaqirilishi shart, aks holda animatsiya boshlanmaydi!
        spring.to(num);
      } catch (e) {
        elem.textContent = formatMoney(num);
      }
    }
  }

  function animateDebtValue(elemId, debtAmount, debtCount) {
    var elem = document.getElementById(elemId);
    if (!elem) return;

    var debt = debtAmount != null ? Number(debtAmount) : 0;
    if (isNaN(debt)) debt = 0;
    var count = debtCount != null ? Number(debtCount) : 0;
    if (isNaN(count)) count = 0;

    elem.textContent = formatMoney(debt) + "/" + count;

    if (Fluid && typeof Fluid.spring === "function" && !Fluid.reduced()) {
      try {
        var currentVal = parseFloat(elem.getAttribute("data-value")) || 0;
        elem.setAttribute("data-value", String(debt));

        var spring = Fluid.spring({
          from: currentVal,
          damping: 1.0,
          response: 0.75,
          onUpdate: function (val) {
            elem.textContent = formatMoney(Math.round(val)) + "/" + count;
          },
          onRest: function () {
            elem.textContent = formatMoney(Math.round(debt)) + "/" + count;
          }
        });
        spring.to(debt);
      } catch (e) {
        elem.textContent = formatMoney(debt) + "/" + count;
      }
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     5. CHART.JS: XODIMLAR UNUMDORLIGI GRAFIGI (SORTED: KO'PLAR 1-CHIQADI)
     ═══════════════════════════════════════════════════════════════════════════ */
  function renderWorkersProgress(workersList) {
    var canvas = document.getElementById("workersChart");
    var noData = document.getElementById("workersNoData");
    var badge = document.getElementById("workersCountBadge");
    if (!canvas || !window.Chart) return;

    if (!workersList || !workersList.length) {
      canvas.classList.add("hidden");
      if (noData) noData.classList.remove("hidden");
      if (badge) badge.textContent = "0 xodim";
      return;
    }

    canvas.classList.remove("hidden");
    if (noData) noData.classList.add("hidden");
    if (badge) badge.textContent = workersList.length + " xodim";

    // 1. TALAB: "Keyin Xodimlar ko'rsatkichi shuni sortlash kerak qiymat koplar 1-chiqishi kerak!"
    // Kamayish tartibida saralash (eng katta qiymat 1-o'ringa)
    var sorted = workersList.slice().sort(function (a, b) {
      var valA = Number(a.value) || 0;
      var valB = Number(b.value) || 0;
      return valB - valA;
    });

    // Eng faol xodimlarni olish (maksimum 6 ta)
    var topWorkers = sorted.slice(0, 6);
    var labels = topWorkers.map(function (w) { return w.key || "Xodim"; });
    var values = topWorkers.map(function (w) { return Number(w.value) || 0; });

    var isOrderCount = window.DashboardState.selectedCondition === 4;
    var ctx = canvas.getContext("2d");

    // Reyting bo'yicha ranglar palitrasi
    var rankColors = [
      { border: "#10b981", bg: "rgba(16, 185, 129, 0.45)" }, // 1-o'rin: Zumrad
      { border: "#06b6d4", bg: "rgba(6, 182, 212, 0.45)" },   // 2-o'rin: Feruza
      { border: "#3b82f6", bg: "rgba(59, 130, 246, 0.45)" },  // 3-o'rin: Moviy
      { border: "#8b5cf6", bg: "rgba(139, 92, 246, 0.45)" },  // 4-o'rin: Binafsha
      { border: "#f59e0b", bg: "rgba(245, 158, 11, 0.45)" },  // 5-o'rin: Qahrabo
      { border: "#64748b", bg: "rgba(100, 116, 139, 0.45)" }  // 6-o'rin: Kulrang
    ];

    var bgColors = topWorkers.map(function (_, i) {
      return rankColors[i % rankColors.length].bg;
    });
    var borderColors = topWorkers.map(function (_, i) {
      return rankColors[i % rankColors.length].border;
    });

    if (window.DashboardState.workersChartInstance) {
      window.DashboardState.workersChartInstance.destroy();
      window.DashboardState.workersChartInstance = null;
    }

    window.DashboardState.workersChartInstance = new window.Chart(ctx, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          {
            data: values,
            backgroundColor: bgColors,
            borderColor: borderColors,
            borderWidth: 1.5,
            borderRadius: 6,
            borderSkipped: false,
            barThickness: 18,
            maxBarThickness: 22
          }
        ]
      },
      options: {
        indexAxis: "y", // Gorizontal reyting
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 600,
          easing: "easeOutQuart"
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(14, 19, 27, 0.95)",
            borderColor: "rgba(255, 255, 255, 0.12)",
            borderWidth: 1,
            titleColor: "#ffffff",
            titleFont: { size: 12, weight: "bold" },
            bodyColor: "#94a3b8",
            bodyFont: { size: 12, weight: "600" },
            padding: 10,
            cornerRadius: 10,
            displayColors: false,
            callbacks: {
              title: function (items) {
                if (!items.length) return "";
                var idx = items[0].dataIndex;
                return (idx + 1) + "-o'rin: " + items[0].label;
              },
              label: function (context) {
                var val = context.raw || 0;
                return isOrderCount
                  ? "Buyurtmalar: " + formatMoney(val) + " ta"
                  : "Ulush / Tushum: " + formatMoney(val) + " so'm";
              }
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: {
              color: "rgba(255, 255, 255, 0.05)",
              borderDash: [3, 3],
              drawBorder: false
            },
            ticks: {
              color: "#64748b",
              font: { size: 10 },
              callback: function (val) {
                if (isOrderCount) return val;
                if (val >= 1000000) return (val / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
                if (val >= 1000) return (val / 1000).toFixed(0) + "k";
                return val;
              }
            }
          },
          y: {
            grid: { display: false, drawBorder: false },
            ticks: {
              color: "#f8fafc",
              font: { size: 12, weight: "600" },
              padding: 6
            }
          }
        }
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     6. BUYURTMALAR JADVALI VA SAHIFALASH (PAGINATION)
     ═══════════════════════════════════════════════════════════════════════════ */
  function setOrders(ordersList) {
    window.DashboardState.orders = ordersList || [];
    applySearchFilter();
  }

  function applySearchFilter() {
    var searchInput = document.getElementById("ordersSearchInput");
    var query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    var cleanQuery = query.replace(/\s+/g, "");

    if (!query) {
      window.DashboardState.filteredOrders = window.DashboardState.orders.slice();
    } else {
      window.DashboardState.filteredOrders = window.DashboardState.orders.filter(function (order) {
        var num = (order.vehicleNumber || "").toLowerCase();
        var cleanNum = num.replace(/\s+/g, "");
        var vehicle = (order.vehicle || "").toLowerCase();
        var services = (order.services || []).map(function (s) { return (s.title || "").toLowerCase(); }).join(" ");

        return (
          num.indexOf(query) !== -1 ||
          cleanNum.indexOf(cleanQuery) !== -1 ||
          vehicle.indexOf(query) !== -1 ||
          services.indexOf(query) !== -1
        );
      });
    }

    // Qidiruv o'zgarganda 1-sahifaga o'tish
    window.DashboardState.pagination.page = 1;
    renderTablePage();
  }

  function renderTablePage() {
    var tbody = document.getElementById("ordersTableBody");
    var noFound = document.getElementById("noOrdersFound");
    var pagContainer = document.getElementById("ordersPaginationContainer");
    var totalCountElem = document.getElementById("paginationTotalCount");
    var rangeTextElem = document.getElementById("paginationRangeText");
    var prevBtn = document.getElementById("paginationPrevBtn");
    var nextBtn = document.getElementById("paginationNextBtn");
    var pagesList = document.getElementById("paginationPagesList");

    if (!tbody) return;

    var filtered = window.DashboardState.filteredOrders;
    var total = filtered.length;
    var page = window.DashboardState.pagination.page;
    var pageSize = window.DashboardState.pagination.pageSize;
    var totalPages = Math.ceil(total / pageSize) || 1;

    // Sahifa chegaralarini to'g'rilash
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;
    window.DashboardState.pagination.page = page;

    if (total === 0) {
      tbody.innerHTML = "";
      if (noFound) noFound.classList.remove("hidden");
      if (pagContainer) pagContainer.classList.add("hidden");
      return;
    }

    if (noFound) noFound.classList.add("hidden");
    if (pagContainer) pagContainer.classList.remove("hidden");

    var startIndex = (page - 1) * pageSize;
    var endIndex = Math.min(startIndex + pageSize, total);
    var pageItems = filtered.slice(startIndex, endIndex);

    var html = "";
    pageItems.forEach(function (order, idx) {
      var rowNum = startIndex + idx + 1;
      var plateHtml = window.renderUzLicensePlate(order.vehicleNumber);
      var model = escapeHtml(order.vehicle || "—");

      var serviceNames = (order.services || []).map(function (s) {
        return escapeHtml(s.title || "");
      }).filter(Boolean).join(", ");
      if (!serviceNames) serviceNames = "—";

      var realPrice = formatMoney(order.discountPrice != null ? order.discountPrice : order.realPrice);
      var workerShare = formatMoney(order.workerShare);
      var startAt = formatDateTime(order.createdAt);
      var finishAt = formatDateTime(order.finishedAt);

      html +=
        '<tr class="transition hover:bg-white/[0.02] order-row">' +
          '<td class="px-5 py-4 text-center font-medium text-slate-400 border-r border-[var(--line)]">' + rowNum + '</td>' +
          '<td class="px-5 py-4 border-r border-[var(--line)]">' + plateHtml + '</td>' +
          '<td class="px-5 py-4 font-medium text-white border-r border-[var(--line)]">' + model + '</td>' +
          '<td class="px-5 py-4 text-slate-300 border-r border-[var(--line)]">' + serviceNames + '</td>' +
          '<td class="px-5 py-4 font-semibold text-white tabular-nums border-r border-[var(--line)]">' + realPrice + '</td>' +
          '<td class="px-5 py-4 font-semibold text-emerald-400 tabular-nums border-r border-[var(--line)]">' + workerShare + '</td>' +
          '<td class="px-5 py-4 text-xs text-slate-400 border-r border-[var(--line)]">' + startAt + '</td>' +
          '<td class="px-5 py-4 text-xs text-slate-400">' + finishAt + '</td>' +
        '</tr>';
    });

    tbody.innerHTML = html;

    // Pagination ma'lumotlarini yangilash
    if (totalCountElem) totalCountElem.textContent = total;
    if (rangeTextElem) rangeTextElem.textContent = (startIndex + 1) + " - " + endIndex;

    if (prevBtn) {
      prevBtn.disabled = page <= 1;
    }
    if (nextBtn) {
      nextBtn.disabled = page >= totalPages;
    }

    // Sahifa raqamlari tugmalarini yasash
    if (pagesList) {
      var pagesHtml = "";
      var maxVisiblePages = 5;
      var startPage = Math.max(1, page - 2);
      var endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

      if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
      }

      if (startPage > 1) {
        pagesHtml += '<button type="button" class="page-num-btn" data-page="1">1</button>';
        if (startPage > 2) {
          pagesHtml += '<span class="px-1 text-xs text-slate-500">...</span>';
        }
      }

      for (var p = startPage; p <= endPage; p++) {
        var activeClass = p === page ? " is-active" : "";
        pagesHtml += '<button type="button" class="page-num-btn' + activeClass + '" data-page="' + p + '">' + p + '</button>';
      }

      if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
          pagesHtml += '<span class="px-1 text-xs text-slate-500">...</span>';
        }
        pagesHtml += '<button type="button" class="page-num-btn" data-page="' + totalPages + '">' + totalPages + '</button>';
      }

      pagesList.innerHTML = pagesHtml;
    }
  }

  function initPaginationButtons() {
    var prevBtn = document.getElementById("paginationPrevBtn");
    var nextBtn = document.getElementById("paginationNextBtn");
    var pagesList = document.getElementById("paginationPagesList");

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        if (window.DashboardState.pagination.page > 1) {
          window.DashboardState.pagination.page--;
          renderTablePage();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        var total = window.DashboardState.filteredOrders.length;
        var totalPages = Math.ceil(total / window.DashboardState.pagination.pageSize) || 1;
        if (window.DashboardState.pagination.page < totalPages) {
          window.DashboardState.pagination.page++;
          renderTablePage();
        }
      });
    }

    if (pagesList) {
      pagesList.addEventListener("click", function (e) {
        var btn = e.target.closest(".page-num-btn");
        if (!btn) return;
        var p = parseInt(btn.getAttribute("data-page"), 10);
        if (p && p !== window.DashboardState.pagination.page) {
          window.DashboardState.pagination.page = p;
          renderTablePage();
        }
      });
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     7. EXCEL GA YUKLAB OLISH (SHEETJS XLSX EXPORT)
     ═══════════════════════════════════════════════════════════════════════════ */
  function initExcelExport() {
    var exportBtn = document.getElementById("exportExcelBtn");
    if (!exportBtn) return;

    exportBtn.addEventListener("click", function () {
      exportOrdersToExcel();
    });
  }

  function exportOrdersToExcel() {
    var orders = window.DashboardState.filteredOrders;
    if (!orders || !orders.length) {
      orders = window.DashboardState.orders;
    }

    if (!orders || !orders.length) {
      if (window.notify) {
        window.notify("warning", "Eksport qilish uchun buyurtmalar mavjud emas");
      } else {
        alert("Eksport qilish uchun buyurtmalar mavjud emas");
      }
      return;
    }

    // Jami summa va ishchi ulushini hisoblash
    var totalRealPrice = 0;
    var totalWorkerShare = 0;
    orders.forEach(function (order) {
      var p = order.discountPrice != null ? Number(order.discountPrice) : Number(order.realPrice || 0);
      var w = Number(order.workerShare || 0);
      if (!isNaN(p)) totalRealPrice += p;
      if (!isNaN(w)) totalWorkerShare += w;
    });

    // 1. SheetJS (XLSX) mavjud bo'lsa, haqiqiy .xlsx fayl yaratamiz
    if (window.XLSX && window.XLSX.utils) {
      try {
        var rows = orders.map(function (order, idx) {
          var services = (order.services || []).map(function (s) {
            return s.title || "";
          }).filter(Boolean).join(", ");

          return {
            "№": idx + 1,
            "Avtoraqam": order.vehicleNumber || "",
            "Model": order.vehicle || "",
            "Xizmatlar": services || "—",
            "Narx (so'm)": order.discountPrice != null ? Number(order.discountPrice) : Number(order.realPrice || 0),
            "Ishchi ulushi (so'm)": Number(order.workerShare || 0),
            "Boshlanish vaqti": formatDateTime(order.createdAt),
            "Tugash vaqti": formatDateTime(order.finishedAt)
          };
        });

        // Eng pastki qismiga "JAMI" qatorini qo'shish
        rows.push({
          "№": "",
          "Avtoraqam": "JAMI (" + orders.length + " ta buyurtma)",
          "Model": "",
          "Xizmatlar": "",
          "Narx (so'm)": totalRealPrice,
          "Ishchi ulushi (so'm)": totalWorkerShare,
          "Boshlanish vaqti": "",
          "Tugash vaqti": ""
        });

        var worksheet = window.XLSX.utils.json_to_sheet(rows);

        // Ustunlar kengligini chiroyli moslashtirish (JAMI yozuvi ham sig'ishi uchun)
        worksheet["!cols"] = [
          { wch: 6 },  // №
          { wch: 24 }, // Avtoraqam (JAMI matni sig'ishi uchun)
          { wch: 18 }, // Model
          { wch: 32 }, // Xizmatlar
          { wch: 18 }, // Narx
          { wch: 20 }, // Ishchi ulushi
          { wch: 20 }, // Boshlanish
          { wch: 20 }  // Tugash
        ];

        var workbook = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(workbook, worksheet, "Buyurtmalar");

        var dateStr = new Date().toISOString().slice(0, 10);
        window.XLSX.writeFile(workbook, "Buyurtmalar_" + dateStr + ".xlsx");

        if (window.notify) {
          window.notify("success", "Buyurtmalar Excel (.xlsx) formatida muvaffaqiyatli yuklandi");
        }
        return;
      } catch (err) {
        console.error("XLSX bilan yuklashda xatolik, CSV zaxira usuliga o'tilmoqda:", err);
      }
    }

    // 2. Zaxira usul: UTF-8 BOM bilan CSV formatida yuklab berish
    exportOrdersToCsv(orders, totalRealPrice, totalWorkerShare);
  }

  function exportOrdersToCsv(orders, totalRealPrice, totalWorkerShare) {
    var headers = ["№", "Avtoraqam", "Model", "Xizmatlar", "Narx (so'm)", "Ishchi ulushi (so'm)", "Boshlanish", "Tugash"];
    var csvRows = [headers.join(";")];

    orders.forEach(function (order, idx) {
      var services = (order.services || []).map(function (s) { return s.title; }).join(", ");
      var row = [
        idx + 1,
        '"' + (order.vehicleNumber || "").replace(/"/g, '""') + '"',
        '"' + (order.vehicle || "").replace(/"/g, '""') + '"',
        '"' + services.replace(/"/g, '""') + '"',
        order.discountPrice != null ? order.discountPrice : (order.realPrice || 0),
        order.workerShare || 0,
        '"' + formatDateTime(order.createdAt) + '"',
        '"' + formatDateTime(order.finishedAt) + '"'
      ];
      csvRows.push(row.join(";"));
    });

    // Jami qatori
    csvRows.push([
      '""',
      '"JAMI (' + orders.length + ' ta buyurtma)"',
      '""',
      '""',
      totalRealPrice || 0,
      totalWorkerShare || 0,
      '""',
      '""'
    ].join(";"));

    var csvContent = "\uFEFF" + csvRows.join("\r\n");
    var blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    var dateStr = new Date().toISOString().slice(0, 10);
    a.download = "Buyurtmalar_" + dateStr + ".csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (window.notify) {
      window.notify("success", "Buyurtmalar Excel (CSV) formatida yuklab olindi");
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     8. TOP 5 KPI KARTALARI (0-4) BOSILGANDA SERVERGA SO'ROV
     ═══════════════════════════════════════════════════════════════════════════ */
  function initStatCards() {
    var cards = document.querySelectorAll("[data-stat-card]");
    var chartTitle = document.getElementById("chartHeaderTitle");

    if (!cards.length) return;

    cards.forEach(function (card) {
      card.addEventListener("click", function () {
        var cardVal = parseInt(card.getAttribute("data-stat-card"), 10);
        if (isNaN(cardVal)) return;

        cards.forEach(function (c) { c.classList.remove("is-selected"); });
        card.classList.add("is-selected");

        window.DashboardState.selectedCondition = cardVal;

        // Grafik sarlavhasini yangilash
        var theme = CONDITION_THEMES[cardVal];
        if (chartTitle && theme) {
          chartTitle.textContent = theme.title;
        }

        // Card bosilganda ham dashboard statistikalariga, ham diagrammaga so'rov yuboriladi
        loadDashboardStats();
        loadDashboardDiagram();
      });
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     9. OYLIK / YILLIK DAVR FILTRI VA MOS SANA INPUTLARI
     Faqat dinamik chartdagi sanani tanlaganda FAQAT /api/orders/diagram ga so'rov ketadi!
     ═══════════════════════════════════════════════════════════════════════════ */
  function initPeriodFilter() {
    var btnMonthly = document.getElementById("periodMonthlyBtn");
    var btnYearly = document.getElementById("periodYearlyBtn");
    var monthBox = document.getElementById("monthPickerBox");
    var yearBox = document.getElementById("yearPickerBox");
    var monthInput = document.getElementById("chartMonthInput");
    var yearInput = document.getElementById("chartYearInput");
    var chartSubtitle = document.getElementById("chartHeaderSubtitle");

    if (!btnMonthly || !btnYearly) return;

    function switchToMonthly() {
      btnMonthly.classList.add("is-active");
      btnYearly.classList.remove("is-active");

      if (monthBox) {
        monthBox.classList.remove("hidden");
        monthBox.style.display = "inline-flex";
      }
      if (yearBox) {
        yearBox.classList.add("hidden");
        yearBox.style.display = "none";
      }

      window.DashboardState.isMonthly = true;
      if (monthInput && monthInput.value) {
        window.DashboardState.selectedMonth = monthInput.value;
      }

      if (chartSubtitle) {
        var mText = monthInput && monthInput.value ? formatMonthDisplay(monthInput.value) : "Oylik";
        chartSubtitle.textContent = mText + " bo'yicha ko'rsatkichlar";
      }

      // FAQAT getDashboardDiagram ga so'rov yuboriladi!
      loadDashboardDiagram();
    }

    function switchToYearly() {
      btnYearly.classList.add("is-active");
      btnMonthly.classList.remove("is-active");

      if (monthBox) {
        monthBox.classList.add("hidden");
        monthBox.style.display = "none";
      }
      if (yearBox) {
        yearBox.classList.remove("hidden");
        yearBox.style.display = "inline-flex";
      }

      window.DashboardState.isMonthly = false;
      if (yearInput && yearInput.value) {
        window.DashboardState.selectedYear = parseInt(yearInput.value, 10);
      }

      if (chartSubtitle) {
        var yText = yearInput && yearInput.value ? yearInput.value : "2026";
        chartSubtitle.textContent = yText + "-yil umumiy ko'rsatkichlari";
      }

      // FAQAT getDashboardDiagram ga so'rov yuboriladi!
      loadDashboardDiagram();
    }

    btnMonthly.addEventListener("click", switchToMonthly);
    btnYearly.addEventListener("click", switchToYearly);

    if (monthInput) {
      monthInput.addEventListener("change", function () {
        window.DashboardState.selectedMonth = monthInput.value;
        if (chartSubtitle) {
          var mText = formatMonthDisplay(monthInput.value);
          chartSubtitle.textContent = mText + " bo'yicha ko'rsatkichlar";
        }
        // FAQAT getDashboardDiagram ga so'rov yuboriladi!
        loadDashboardDiagram();
      });
    }

    if (yearInput) {
      yearInput.addEventListener("change", function () {
        window.DashboardState.selectedYear = parseInt(yearInput.value, 10);
        if (chartSubtitle) {
          chartSubtitle.textContent = yearInput.value + "-yil umumiy ko'rsatkichlari";
        }
        // FAQAT getDashboardDiagram ga so'rov yuboriladi!
        loadDashboardDiagram();
      });
    }
  }

  function formatMonthDisplay(monthStr) {
    if (!monthStr || monthStr.indexOf("-") === -1) return monthStr;
    var parts = monthStr.split("-");
    var y = parts[0];
    var m = parseInt(parts[1], 10);
    var uzMonths = [
      "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun",
      "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"
    ];
    var mName = uzMonths[m - 1] || monthStr;
    return mName + " " + y;
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     10. SANA ORALIG'I FILTRI (DATE RANGE PICKER & PRESETS)
     Sana o'zgarganda /api/orders/dashboard ga so'rov yuboriladi
     ═══════════════════════════════════════════════════════════════════════════ */
  function initDateRangeFilter() {
    var startInput = document.getElementById("dateRangeStart");
    var endInput = document.getElementById("dateRangeEnd");
    var resetBtn = document.getElementById("resetDateRangeBtn");
    var presetChips = document.querySelectorAll(".quick-date-chip");
    var filterStatusText = document.getElementById("filterStatusText");

    if (!startInput || !endInput) return;

    // Sana o'zgarganda
    startInput.addEventListener("change", function () {
      if (endInput.value && startInput.value > endInput.value) {
        endInput.value = startInput.value;
      }
      setActivePreset(null);
      syncAndFetch();
    });

    endInput.addEventListener("change", function () {
      if (startInput.value && endInput.value < startInput.value) {
        startInput.value = endInput.value;
      }
      setActivePreset(null);
      syncAndFetch();
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        startInput.value = "2026-01-01";
        endInput.value = "2026-12-31";
        applyPreset("all");
      });
    }

    presetChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var preset = chip.getAttribute("data-preset");
        applyPreset(preset);
      });
    });

    function setActivePreset(presetName) {
      presetChips.forEach(function (c) {
        if (c.getAttribute("data-preset") === presetName) {
          c.classList.add("is-active");
        } else {
          c.classList.remove("is-active");
        }
      });
      window.DashboardState.dateRange.preset = presetName;
    }

    function applyPreset(preset) {
      var now = new Date();
      var start = new Date();
      var end = new Date();

      switch (preset) {
        case "today":
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case "7days":
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
          end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case "30days":
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
          end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case "this_month":
          start = new Date(now.getFullYear(), now.getMonth(), 1);
          end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
          break;
        case "this_year":
          start = new Date(now.getFullYear(), 0, 1);
          end = new Date(now.getFullYear(), 11, 31);
          break;
        case "all":
        default:
          start = new Date(2026, 0, 1);
          end = new Date(2026, 11, 31);
          break;
      }

      startInput.value = formatDateForInput(start);
      endInput.value = formatDateForInput(end);

      setActivePreset(preset);
      syncAndFetch();
    }

    function syncAndFetch() {
      window.DashboardState.dateRange.start = startInput.value;
      window.DashboardState.dateRange.end = endInput.value;

      if (filterStatusText) {
        if (startInput.value && endInput.value) {
          filterStatusText.textContent = formatDisplayDate(startInput.value) + " — " + formatDisplayDate(endInput.value);
        } else {
          filterStatusText.textContent = "Barcha sanalar";
        }
      }

      loadDashboardStats();
    }

    function formatDateForInput(d) {
      var year = d.getFullYear();
      var month = String(d.getMonth() + 1).padStart(2, "0");
      var day = String(d.getDate()).padStart(2, "0");
      return year + "-" + month + "-" + day;
    }

    function formatDisplayDate(val) {
      if (!val || val.indexOf("-") === -1) return val;
      var parts = val.split("-");
      return parts[2] + "." + parts[1] + "." + parts[0];
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     11. JONLI QIDIRUV (ORDERS SEARCH)
     ═══════════════════════════════════════════════════════════════════════════ */
  function initOrdersSearch() {
    var searchInput = document.getElementById("ordersSearchInput");
    if (!searchInput) return;

    var debounceTimer = null;
    searchInput.addEventListener("input", function () {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        applySearchFilter();
      }, 200);
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     12. TAKTIL KARTA FIZIKASI (FLUID.SPRING)
     ═══════════════════════════════════════════════════════════════════════════ */
  function initFluidCardPhysics() {
    if (!Fluid || !Fluid.spring) return;

    var cards = document.querySelectorAll(".stat-card");
    cards.forEach(function (card) {
      card.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;

        var startVal = 1;
        var startVel = 0;

        if (card.scaleSpring) {
          startVal = card.scaleSpring.value;
          startVel = card.scaleSpring.velocity;
          card.scaleSpring.stop();
        }

        if (card.releaseFn) {
          window.removeEventListener("pointerup", card.releaseFn);
          window.removeEventListener("pointercancel", card.releaseFn);
        }

        card.scaleSpring = Fluid.spring({
          from: startVal,
          velocity: startVel,
          damping: 1.0,
          response: 0.16,
          onUpdate: function (v) {
            card.style.scale = String(v);
          }
        });
        card.scaleSpring.to(0.965);

        var release = function () {
          var curVal = card.scaleSpring ? card.scaleSpring.value : 0.965;
          var curVel = card.scaleSpring ? card.scaleSpring.velocity : 0;
          if (card.scaleSpring) card.scaleSpring.stop();

          card.scaleSpring = Fluid.spring({
            from: curVal,
            velocity: curVel,
            damping: 0.65,
            response: 0.32,
            onUpdate: function (v) {
              card.style.scale = String(v);
            },
            onRest: function () {
              card.style.removeProperty("scale");
            }
          });
          card.scaleSpring.to(1);

          window.removeEventListener("pointerup", release);
          window.removeEventListener("pointercancel", release);
          card.releaseFn = null;
        };

        card.releaseFn = release;
        window.addEventListener("pointerup", release);
        window.addEventListener("pointercancel", release);
      });
    });

    var interactiveButtons = document.querySelectorAll(".quick-date-chip, .period-toggle-btn");
    interactiveButtons.forEach(function (btn) {
      btn.addEventListener("pointerdown", function () {
        if (Fluid.spring) {
          Fluid.spring({
            from: 1,
            damping: 1,
            response: 0.14,
            onUpdate: function (v) { btn.style.scale = String(v); }
          }).to(0.93);
        }
      });
      var btnRelease = function () {
        if (Fluid.spring) {
          Fluid.spring({
            from: 0.93,
            damping: 0.6,
            response: 0.3,
            onUpdate: function (v) { btn.style.scale = String(v); },
            onRest: function () { btn.style.removeProperty("scale"); }
          }).to(1);
        }
      };
      btn.addEventListener("pointerup", btnRelease);
      btn.addEventListener("pointerleave", btnRelease);
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     13. FILIAL TANLASH DROPDOWN
     ═══════════════════════════════════════════════════════════════════════════ */
  function initBranchDropdown() {
    var dropdownBtn = document.getElementById("branchDropdownBtn");
    var dropdownMenu = document.getElementById("branchDropdownMenu");
    var selectedText = document.getElementById("selectedBranchText");
    var dropdownIcon = document.getElementById("branchDropdownIcon");

    if (!dropdownBtn || !dropdownMenu) return;

    dropdownBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      var isOpen = !dropdownMenu.classList.contains("hidden");
      if (isOpen) {
        dropdownMenu.classList.add("hidden");
        if (dropdownIcon) dropdownIcon.classList.remove("rotate-180");
      } else {
        dropdownMenu.classList.remove("hidden");
        if (dropdownIcon) dropdownIcon.classList.add("rotate-180");
      }
    });

    dropdownMenu.addEventListener("click", function (e) {
      var item = e.target.closest("[data-branch]");
      if (!item) return;
      var branchName = item.getAttribute("data-branch");
      if (selectedText) selectedText.textContent = branchName;
      dropdownMenu.classList.add("hidden");
      if (dropdownIcon) dropdownIcon.classList.remove("rotate-180");
    });

    document.addEventListener("click", function (e) {
      if (!dropdownMenu.contains(e.target) && !dropdownBtn.contains(e.target)) {
        dropdownMenu.classList.add("hidden");
        if (dropdownIcon) dropdownIcon.classList.remove("rotate-180");
      }
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     14. YORDAMCHI FUNKSIYALAR (FORMATTER VA ESCAPER)
     ═══════════════════════════════════════════════════════════════════════════ */
  function formatMoney(val) {
    if (val == null) return "0";
    var num = Math.round(Number(val));
    if (isNaN(num)) return "0";
    return num.toLocaleString("ru-RU").replace(/,/g, " ");
  }

  function formatDateTime(val) {
    if (!val) return "—";
    if (Array.isArray(val)) {
      var y = val[0];
      var m = String(val[1]).padStart(2, "0");
      var d = String(val[2]).padStart(2, "0");
      var h = String(val[3] || 0).padStart(2, "0");
      var min = String(val[4] || 0).padStart(2, "0");
      return d + "." + m + "." + y + " " + h + ":" + min;
    }
    if (typeof val === "string") {
      var parts = val.split("T");
      var dateParts = parts[0].split("-");
      var timeParts = (parts[1] || "00:00").substring(0, 5);
      if (dateParts.length === 3) {
        return dateParts[2] + "." + dateParts[1] + "." + dateParts[0] + " " + timeParts;
      }
    }
    return String(val);
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     15. O'ZBEKISTON DAVLAT AVTORAQAMI HTML GENERATORI (1-TO-1 ORIGINAL)
     ═══════════════════════════════════════════════════════════════════════════ */
  window.renderUzLicensePlate = function (rawNumber) {
    if (!rawNumber) return '<span class="text-slate-500">—</span>';
    var clean = rawNumber.trim().toUpperCase();
    var region = "01";
    var body = clean;

    var regionMatch = clean.match(/^(\d{2})/);
    if (regionMatch) {
      region = regionMatch[1];
      body = clean.substring(2).trim();
    }

    var formattedBody = body;
    var stdMatch = body.replace(/\s+/g, "").match(/^([A-Z])(\d{3})([A-Z]{2})$/);
    if (stdMatch) {
      formattedBody = stdMatch[1] + " " + stdMatch[2] + " " + stdMatch[3];
    } else {
      var legalMatch = body.replace(/\s+/g, "").match(/^(\d{3})([A-Z]{3})$/);
      if (legalMatch) {
        formattedBody = legalMatch[1] + " " + legalMatch[2];
      }
    }

    return (
      '<div class="uz-plate" title="Davlat raqami: ' + region + ' ' + formattedBody + '">' +
        '<span class="uz-plate-dot"></span>' +
        '<span class="uz-plate-region">' + region + '</span>' +
        '<span class="uz-plate-divider"></span>' +
        '<span class="uz-plate-number">' + formattedBody + '</span>' +
        '<div class="uz-plate-flag-block">' +
          '<svg class="uz-plate-flag" viewBox="0 0 500 250">' +
            '<rect width="500" height="250" fill="#1EB53A"/>' +
            '<rect width="500" height="170" fill="#CE1126"/>' +
            '<rect width="500" height="160" fill="#FFFFFF"/>' +
            '<rect width="500" height="85" fill="#CE1126"/>' +
            '<rect width="500" height="80" fill="#0099B8"/>' +
            '<circle cx="70" cy="40" r="28" fill="#FFFFFF"/>' +
            '<circle cx="78" cy="40" r="24" fill="#0099B8"/>' +
            '<circle cx="115" cy="20" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="132" cy="20" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="149" cy="20" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="115" cy="40" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="132" cy="40" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="149" cy="40" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="115" cy="60" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="132" cy="60" r="4.5" fill="#FFFFFF"/>' +
            '<circle cx="149" cy="60" r="4.5" fill="#FFFFFF"/>' +
          '</svg>' +
          '<span class="uz-plate-uz">UZ</span>' +
        '</div>' +
        '<span class="uz-plate-dot"></span>' +
      '</div>'
    );
  };
})();
