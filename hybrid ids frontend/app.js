import { fetchStats, fetchAlerts, fetchTraffic, fetchLogs } from "./api.js";

let state = {
  page: "dashboard",
  alertFilter: "all",
  logsFilter: "all",
  allAlerts: [],
  allLogs: [],
  trafficChart: null,
};

function navigateTo(page) {
  state.page = page;

  document.querySelectorAll(".nav-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.page === page);
  });

  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  const target = document.getElementById(`view-${page}`);
  if (target) target.classList.add("active");

  renderCurrentView();
}

function startClock() {
  const el = document.getElementById("topbar-time");
  function tick() {
    el.textContent = new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
  }
  tick();
  setInterval(tick, 1000);
}

function initChart() {
  const ctx = document.getElementById("traffic-chart").getContext("2d");
  state.trafficChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "Packets",
        data: [],
        borderColor: "#38bdf8",
        backgroundColor: "rgba(56,189,248,0.06)",
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: "#38bdf8",
        fill: true,
        tension: 0.35,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1e293b",
          borderColor: "#334155",
          borderWidth: 1,
          titleColor: "#e2e8f0",
          bodyColor: "#94a3b8",
          padding: 10,
        }
      },
      scales: {
        x: {
          grid: { color: "rgba(51,65,85,0.5)", drawBorder: false },
          ticks: { color: "#64748b", font: { family: "'JetBrains Mono', monospace", size: 10 } },
        },
        y: {
          grid: { color: "rgba(51,65,85,0.5)", drawBorder: false },
          ticks: { color: "#64748b", font: { family: "'JetBrains Mono', monospace", size: 10 } },
          beginAtZero: true,
        }
      }
    }
  });
}

function fmtTime(ts) {
  if (!ts) return "—";
  try {
    const d = new Date(ts);
    return d.toLocaleString("en-GB", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit"
    });
  } catch { return ts; }
}

function methodClass(method) {
  return (method || "").toLowerCase() === "anomaly" ? "anom" : "sig";
}
function badgeClass(method) {
  return (method || "").toLowerCase() === "anomaly" ? "badge-anom" : "badge-sig";
}
function tableDetClass(method) {
  return (method || "").toLowerCase() === "anomaly" ? "det-anom" : "det-sig";
}

function renderStats(data) {
  if (!data) {
    ["stat-traffic","stat-alerts","stat-sig","stat-anom"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = "—";
    });
    return;
  }
  setVal("stat-traffic", fmt(data.totalTraffic));
  setVal("stat-alerts",  fmt(data.totalAlerts));
  setVal("stat-sig",     fmt(data.signatureDetections));
  setVal("stat-anom",    fmt(data.anomalyDetections));
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "—";
}

function fmt(n) {
  if (n == null) return "—";
  return Number(n).toLocaleString();
}

function renderChart(data) {
  if (!state.trafficChart) return;
  if (!data || (Array.isArray(data) && data.length === 0)) return;

  let labels, values;

  if (Array.isArray(data)) {
    labels = data.map(d => d.time || d.label || "");
    values = data.map(d => d.count ?? d.value ?? 0);
  } else {
    labels = data.labels || [];
    values = data.values || data.counts || [];
  }

  state.trafficChart.data.labels = labels;
  state.trafficChart.data.datasets[0].data = values;
  state.trafficChart.update("active");
}

function buildAlertItem(a) {
  const mc = methodClass(a.method);
  const bc = badgeClass(a.method);
  return `
    <div class="alert-item ${mc}" data-method="${a.method || ""}">
      <div class="alert-top">
        <span class="alert-type">${esc(a.type) || "Unknown"}</span>
        <span class="alert-method-badge ${bc}">${esc(a.method) || "—"}</span>
      </div>
      <div class="alert-meta">
        <span>${esc(a.ip) || "—"}</span>
        <span>·</span>
        <span>${fmtTime(a.timestamp)}</span>
      </div>
    </div>`;
}

function renderRecentAlerts(alerts) {
  const container = document.getElementById("recent-alerts-list");
  if (!container) return;

  const filtered = filterByMethod(alerts, state.alertFilter);

  if (!filtered || filtered.length === 0) {
    container.innerHTML = `<div class="no-data">No data available</div>`;
    return;
  }
  container.innerHTML = filtered.slice(0, 20).map(buildAlertItem).join("");
}

function renderAlertsView(alerts) {
  const container = document.getElementById("alerts-view-list");
  if (!container) return;

  const filtered = filterByMethod(alerts, state.alertFilter);

  if (!filtered || filtered.length === 0) {
    container.innerHTML = `<div class="no-data">No data available</div>`;
    return;
  }
  container.innerHTML = filtered.map(buildAlertItem).join("");
}

function renderLogs(logs) {
  const tbody = document.querySelector("#logs-table tbody");
  if (!tbody) return;

  const filtered = filterByMethod(logs, state.logsFilter);

  if (!filtered || filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="no-data">No data available</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(row => `
    <tr>
      <td>${fmtTime(row.timestamp)}</td>
      <td>${esc(row.ip) || "—"}</td>
      <td>${row.port ?? "—"}</td>
      <td>${esc(row.protocol) || "—"}</td>
      <td class="${tableDetClass(row.method)}">${esc(row.method) || "—"}</td>
    </tr>`).join("");
}

function renderLogsView(logs) {
  const tbody = document.querySelector("#logs-view-table tbody");
  if (!tbody) return;

  const filtered = filterByMethod(logs, state.logsFilter);

  if (!filtered || filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="no-data">No data available</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(row => `
    <tr>
      <td>${fmtTime(row.timestamp)}</td>
      <td>${esc(row.ip) || "—"}</td>
      <td>${row.port ?? "—"}</td>
      <td>${esc(row.protocol) || "—"}</td>
      <td class="attack-type">${esc(row.type) || "—"}</td>
      <td class="${tableDetClass(row.method)}">${esc(row.method) || "—"}</td>
    </tr>`).join("");
}

function filterByMethod(items, filter) {
  if (!Array.isArray(items)) return [];
  if (filter === "all") return items;
  return items.filter(i => (i.method || "").toLowerCase() === filter.toLowerCase());
}

function esc(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function refresh() {
  setRefreshing(true);

  const [stats, alerts, traffic, logs] = await Promise.all([
    fetchStats(),
    fetchAlerts(),
    fetchTraffic(),
    fetchLogs(),
  ]);

  if (Array.isArray(alerts)) state.allAlerts = alerts;
  if (Array.isArray(logs))   state.allLogs   = logs;

  renderStats(stats);
  renderChart(traffic);

  renderCurrentView();

  setRefreshing(false);
}

function renderCurrentView() {
  switch (state.page) {
    case "dashboard":
      renderRecentAlerts(state.allAlerts);
      renderLogs(state.allLogs);
      break;
    case "alerts":
      renderAlertsView(state.allAlerts);
      break;
    case "logs":
      renderLogsView(state.allLogs);
      break;
  }
}

function setRefreshing(on) {
  const indicator = document.getElementById("refresh-indicator");
  if (indicator) indicator.classList.toggle("refreshing", on);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.textContent = theme === "dark" ? "🌙" : "☀️";
  localStorage.setItem("ids-theme", theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(current === "dark" ? "light" : "dark");
}

function initTheme() {
  const saved = localStorage.getItem("ids-theme") || "dark";
  applyTheme(saved);
}

function wireFilters(groupSelector, onFilter) {
  document.querySelectorAll(groupSelector).forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(groupSelector).forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      onFilter(btn.dataset.filter);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();

  const themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

  startClock();

  initChart();

  document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", () => navigateTo(item.dataset.page));
  });

  wireFilters("#recent-alerts-filters .filter-btn", (f) => {
    state.alertFilter = f;
    renderRecentAlerts(state.allAlerts);
  });

  wireFilters("#alerts-view-filters .filter-btn", (f) => {
    state.alertFilter = f;
    renderAlertsView(state.allAlerts);
  });

  wireFilters("#logs-filters .filter-btn", (f) => {
    state.logsFilter = f;
    renderLogs(state.allLogs);
  });

  wireFilters("#logs-view-filters .filter-btn", (f) => {
    state.logsFilter = f;
    renderLogsView(state.allLogs);
  });

  navigateTo("dashboard");
  refresh();

  setInterval(refresh, 5000);
});
