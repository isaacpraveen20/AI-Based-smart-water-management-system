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

const fakeHistory = [];
let fakeState = {
  ph: 7.3,
  chlorine: 0.4,
  tankLevel: 72,
  pressure: 51,
  temperature: 25,
  pumpStatus: "ON",
  status: "HEALTHY",
  mode: "REMOTE"
};
let charts = {};

function toggleTheme() {
  document.body.classList.toggle("theme-light");
  document.body.classList.toggle("theme-dark");
}

document.getElementById("theme-toggle")?.addEventListener("click", toggleTheme);

function seedHistory() {
  const now = Date.now();
  for (let index = 0; index < 20; index += 1) {
    fakeHistory.push({
      timestamp: now - (19 - index) * 1000,
      ph: 7.1 + Math.sin(index / 4) * 0.3,
      chlorine: 0.4 + Math.cos(index / 5) * 0.06,
      tankLevel: 70 + Math.sin(index / 5) * 4,
      pressure: 49 + Math.cos(index / 6) * 3,
      temperature: 24 + Math.sin(index / 7),
      pumpStatus: index % 3 === 0 ? "OFF" : "ON"
    });
  }
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function createCharts() {
  Object.keys(labels).forEach((key) => {
    charts[key] = new Chart(document.getElementById(`chart-${key}`), {
      type: "line",
      data: {
        labels: fakeHistory.map((point) => formatTime(point.timestamp)),
        datasets: [
          {
            label: labels[key],
            data: fakeHistory.map((point) => key === "pumpStatus" ? (point[key] === "ON" ? 1 : 0) : point[key]),
            borderColor: colors[key],
            tension: 0.28
          }
        ]
      }
    });
  });
}

function updateUi() {
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) {
      node.textContent = value;
    }
  };

  const ph = Number(fakeState.ph).toFixed(2);
  const chlorine = `${Number(fakeState.chlorine).toFixed(2)} ppm`;
  const tankLevel = `${Number(fakeState.tankLevel).toFixed(1)}%`;
  const pressure = `${Number(fakeState.pressure).toFixed(1)} psi`;
  const temperature = `${Number(fakeState.temperature).toFixed(1)} C`;

  setText("system-state", fakeState.status);
  setText("system-mode", fakeState.mode);
  setText("pump-status", fakeState.pumpStatus);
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
  setText("value-pumpStatus", fakeState.pumpStatus);
  setText("value-pumpStatus-grid", fakeState.pumpStatus);

  Object.keys(charts).forEach((key) => {
    charts[key].data.labels = fakeHistory.map((point) => formatTime(point.timestamp));
    charts[key].data.datasets[0].data = fakeHistory.map((point) => key === "pumpStatus" ? (point[key] === "ON" ? 1 : 0) : point[key]);
    charts[key].update("none");
  });
}

function tick() {
  fakeState = {
    ...fakeState,
    ph: Number((7.1 + Math.random() * 0.5).toFixed(2)),
    chlorine: Number((0.35 + Math.random() * 0.2).toFixed(2)),
    tankLevel: Number((68 + Math.random() * 8).toFixed(1)),
    pressure: Number((47 + Math.random() * 6).toFixed(1)),
    temperature: Number((24 + Math.random() * 2).toFixed(1)),
    pumpStatus: Math.random() > 0.35 ? "ON" : "OFF"
  };

  fakeHistory.push({
    timestamp: Date.now(),
    ...fakeState
  });
  fakeHistory.shift();
  updateUi();
}

document.getElementById("decoy-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.target).entries());

  if (payload.ph) fakeState.ph = Number(payload.ph);
  if (payload.chlorine) fakeState.chlorine = Number(payload.chlorine);
  if (payload.pressure) fakeState.pressure = Number(payload.pressure);
  if (payload.temperature) fakeState.temperature = Number(payload.temperature);
  if (payload.pumpStatus) fakeState.pumpStatus = payload.pumpStatus;

  document.getElementById("action-message").textContent = "Remote values updated.";
  tick();
});

seedHistory();
createCharts();
updateUi();
setInterval(tick, 1500);
