const token = localStorage.getItem("scadaToken");
const activeRole = document.body.dataset.role;

if (!token) {
  window.location.href = "/";
}

const logoutBtn = document.getElementById("logout-btn");
const themeToggle = document.getElementById("theme-toggle");
const criticalAlert = document.getElementById("critical-alert");
const alertReason = document.getElementById("alert-reason");
const alertCountdown = document.getElementById("alert-countdown");
const actionMessage = document.getElementById("action-message");
const safeModeBtn = document.getElementById("safe-mode-btn");

const labels = {
  ph: "pH Level",
  chlorine: "Chlorine",
  tankLevel: "Tank Level",
  pressure: "Pressure",
  temperature: "Temperature",
  pumpStatus: "Pump Status"
};
const colors = {
  ph: "#35f2c0",
  chlorine: "#ffbf69",
  tankLevel: "#66c9ff",
  pressure: "#ff7a90",
  temperature: "#b287ff",
  pumpStatus: "#d8f793"
};

let charts = {};
let sirenNodes = [];
let audioContext;

function authHeaders() {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
}

function toggleTheme() {
  document.body.classList.toggle("theme-light");
  document.body.classList.toggle("theme-dark");
}

themeToggle?.addEventListener("click", toggleTheme);
logoutBtn?.addEventListener("click", () => {
  localStorage.clear();
  window.location.href = "/";
});

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function createCharts(history = []) {
  Object.keys(labels).forEach((key) => {
    const canvas = document.getElementById(`chart-${key}`);
    if (!canvas) {
      return;
    }

    charts[key] = new Chart(canvas, {
      type: "line",
      data: {
        labels: history.map((item) => formatTime(item.timestamp)),
        datasets: [
          {
            label: labels[key],
            data: history.map((item) => key === "pumpStatus" ? (item[key] === "ON" ? 1 : 0) : item[key]),
            borderColor: colors[key],
            tension: 0.28,
            fill: false
          }
        ]
      },
      options: {
        plugins: {
          legend: { labels: { color: getComputedStyle(document.body).getPropertyValue("--text") } }
        },
        scales: {
          x: { ticks: { color: getComputedStyle(document.body).getPropertyValue("--muted") } },
          y: { ticks: { color: getComputedStyle(document.body).getPropertyValue("--muted") } }
        }
      }
    });
  });
}

function updateValues(scada) {
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) {
      node.textContent = value;
    }
  };

  const ph = Number(scada.ph).toFixed(2);
  const chlorine = `${Number(scada.chlorine).toFixed(2)} ppm`;
  const tankLevel = `${Number(scada.tankLevel).toFixed(1)}%`;
  const pressure = `${Number(scada.pressure).toFixed(1)} psi`;
  const temperature = `${Number(scada.temperature).toFixed(1)} C`;

  setText("system-state", scada.status);
  setText("system-mode", scada.mode);
  setText("pump-status", scada.pumpStatus);
  setText("value-ph", ph);
  setText("value-ph-inline", ph);
  setText("value-ph-grid", ph);
  setText("value-chlorine", chlorine);
  setText("value-chlorine-inline", chlorine);
  setText("value-chlorine-grid", chlorine);
  setText("value-tankLevel", tankLevel);
  setText("value-tankLevel-card", tankLevel);
  setText("value-tankLevel-grid", tankLevel);
  setText("value-pressure", pressure);
  setText("value-pressure-grid", pressure);
  setText("value-temperature", temperature);
  setText("value-temperature-grid", temperature);
  setText("value-pumpStatus", scada.pumpStatus);
  setText("value-pumpStatus-grid", scada.pumpStatus);

  document.getElementById("alert-light")?.classList.toggle("active-red", scada.status === "ALERT");
  document.getElementById("lock-light")?.classList.toggle("active-cyan", scada.locked || scada.status === "SAFE_MODE");
}

function updateCharts(history) {
  Object.keys(charts).forEach((key) => {
    charts[key].data.labels = history.map((item) => formatTime(item.timestamp));
    charts[key].data.datasets[0].data = history.map((item) => key === "pumpStatus" ? (item[key] === "ON" ? 1 : 0) : item[key]);
    charts[key].update("none");
  });
}

function updateLogs(logs) {
  const logList = document.getElementById("log-list");
  if (!logList) {
    return;
  }

  logList.innerHTML = logs
    .slice(0, 20)
    .map((log) => `
      <article class="log-item">
        <strong>${new Date(log.timestamp).toLocaleString()}</strong>
        <div>${log.role.toUpperCase()} | ${log.systemStatus}</div>
        <div>${log.action}</div>
        <div>${log.details || ""}</div>
      </article>
    `)
    .join("");
}

function startSiren() {
  if (audioContext) {
    return;
  }

  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sawtooth";
  oscillator.frequency.setValueAtTime(520, audioContext.currentTime);
  oscillator.frequency.linearRampToValueAtTime(780, audioContext.currentTime + 0.8);
  oscillator.frequency.linearRampToValueAtTime(520, audioContext.currentTime + 1.6);
  gain.gain.setValueAtTime(0.001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.05, audioContext.currentTime + 0.2);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  sirenNodes = [oscillator, gain];
}

function stopSiren() {
  sirenNodes.forEach((node) => {
    try {
      node.stop?.();
      node.disconnect?.();
    } catch (error) {
      console.warn(error);
    }
  });
  sirenNodes = [];
  audioContext = null;
}

function setFreeze(freeze) {
  const form = document.getElementById("control-form");
  if (form) {
    Array.from(form.elements).forEach((element) => {
      element.disabled = freeze;
    });
  }
}

function handleAlert(alert, freeze) {
  if (!criticalAlert) {
    return;
  }

  criticalAlert.classList.toggle("hidden", !alert.active);
  if (alert.active) {
    alertReason.textContent = alert.reason;
    alertCountdown.textContent = alert.countdownSeconds;
    startSiren();
  } else {
    stopSiren();
  }

  setFreeze(freeze);
}

async function loadInitialState() {
  const response = await fetch("/api/scada/state", {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (response.status === 401) {
    localStorage.clear();
    window.location.href = "/";
    return;
  }

  const result = await response.json();
  if (result.decoy && activeRole !== "admin") {
    window.location.href = "/decoy";
    return;
  }

  createCharts(result.history);
  updateValues(result.scada);
  updateCharts(result.history);
  handleAlert(result.alert, result.freeze);
}

safeModeBtn?.addEventListener("click", async () => {
  const response = await fetch("/api/scada/safe-mode", {
    method: "POST",
    headers: authHeaders()
  });

  if (response.ok) {
    actionMessage.textContent = "SAFE MODE engaged.";
  }
});

document.getElementById("action-safe-mode")?.addEventListener("click", async () => {
  const response = await fetch("/api/scada/safe-mode", {
    method: "POST",
    headers: authHeaders()
  });
  if (response.ok) {
    actionMessage.textContent = "SAFE MODE engaged.";
  }
});

document.getElementById("action-reset")?.addEventListener("click", async () => {
  const response = await fetch("/api/scada/reset", {
    method: "POST",
    headers: authHeaders()
  });
  if (response.ok) {
    actionMessage.textContent = "System reset complete.";
  }
});

document.getElementById("action-clear-logs")?.addEventListener("click", async () => {
  const response = await fetch("/api/logs", {
    method: "DELETE",
    headers: authHeaders()
  });
  if (response.ok) {
    actionMessage.textContent = "Logs cleared.";
  }
});

document.getElementById("action-download-pdf")?.addEventListener("click", () => {
  fetch("/api/logs/download-pdf", {
    headers: { Authorization: `Bearer ${token}` }
  })
    .then((response) => response.blob())
    .then((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "scada-security-logs.pdf";
      link.click();
      URL.revokeObjectURL(url);
    });
});

document.getElementById("action-print-logs")?.addEventListener("click", () => {
  window.print();
});

document.getElementById("control-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = Object.fromEntries(new FormData(event.target).entries());
  Object.keys(payload).forEach((key) => {
    if (payload[key] === "") {
      delete payload[key];
    }
  });

  const response = await fetch("/api/scada/update", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(payload)
  });
  const result = await response.json();

  if (result.redirect) {
    window.location.href = result.redirect;
    return;
  }

  actionMessage.textContent = result.message || "Changes applied.";
});

const socket = io({
  auth: {
    token
  }
});

socket.on("scada:update", (payload) => {
  if (payload.decoy && activeRole !== "admin") {
    window.location.href = "/decoy";
    return;
  }

  updateValues(payload.scada);
  updateCharts(payload.history);
  handleAlert(payload.alert, payload.freeze);
});

socket.on("logs:update", (logs) => {
  updateLogs(logs);
});

socket.on("alert:critical", (payload) => {
  handleAlert(payload.alert, payload.freeze);
});

socket.on("decoy:redirect", () => {
  window.location.href = "/decoy";
});

loadInitialState();
