const Log = require("../models/Log");

const SAFE_VALUES = {
  ph: 7,
  chlorine: 0.2,
  tankLevel: 65,
  pressure: 45,
  temperature: 22,
  pumpStatus: "OFF"
};

class ScadaEngine {
  constructor() {
    this.state = {
      ...SAFE_VALUES,
      status: "NORMAL",
      locked: false,
      alertActive: false,
      alertStartedAt: null,
      alertEndsAt: null,
      alertReason: "",
      mode: "LIVE",
      lastUpdatedBy: "system",
      countdownSeconds: 0
    };
    this.decoyState = {
      ph: 7.3,
      chlorine: 0.4,
      tankLevel: 72,
      pressure: 51,
      temperature: 25,
      pumpStatus: "ON",
      status: "HEALTHY"
    };
    this.history = [];
    this.logs = [];
    this.userMeta = new Map();
    this.simulationTimer = null;
    this.deceptionVictims = new Set();
    this.pendingAlertTimer = null;
  }

  start(io) {
    this.io = io;
    this.seedHistory();
    this.persistLog("system", "SCADA engine initialized", "NORMAL", "Baseline simulation online");

    this.simulationTimer = setInterval(() => {
      this.runSimulationTick();
      this.broadcastState();
    }, 1000);
  }

  seedHistory() {
    const now = Date.now();
    for (let index = 14; index >= 0; index -= 1) {
      this.history.push({
        timestamp: now - index * 1000,
        ph: SAFE_VALUES.ph,
        chlorine: SAFE_VALUES.chlorine,
        tankLevel: SAFE_VALUES.tankLevel,
        pressure: SAFE_VALUES.pressure,
        temperature: SAFE_VALUES.temperature,
        pumpStatus: SAFE_VALUES.pumpStatus
      });
    }
  }

  registerSocket(userId, socketId, role) {
    this.userMeta.set(userId, {
      ...(this.userMeta.get(userId) || {}),
      socketId,
      role,
      lastEditAt: this.userMeta.get(userId)?.lastEditAt || 0
    });
  }

  unregisterSocket(userId) {
    if (this.userMeta.has(userId)) {
      const current = this.userMeta.get(userId);
      this.userMeta.set(userId, {
        ...current,
        socketId: null
      });
    }
  }

  getRecentLogs() {
    return this.logs.slice(0, 50);
  }

  getLogSnapshot() {
    return [...this.logs];
  }

  getFrontendState(role, userId) {
    const trapped = role === "hacker" && this.deceptionVictims.has(userId);
    const base = trapped
      ? {
          scada: this.decoyState,
          history: this.buildDecoyHistory(),
          decoy: true
        }
      : {
          scada: this.state,
          history: this.history.slice(-30),
          decoy: false
        };

    const alertVisible = !trapped && (role === "admin" || role === "operator") && this.state.alertActive;

    return {
      ...base,
      safeValues: SAFE_VALUES,
      alert: {
        active: alertVisible,
        reason: this.state.alertReason,
        endsAt: this.state.alertEndsAt,
        countdownSeconds: this.getCountdownSeconds()
      },
      freeze: !trapped && role === "operator" && this.state.alertActive,
      systemStatus: this.state.status,
      mode: this.state.mode
    };
  }

  buildDecoyHistory() {
    const now = Date.now();
    return Array.from({ length: 20 }).map((_, index) => ({
      timestamp: now - (19 - index) * 1000,
      ph: 7 + Math.sin(index / 3) * 0.4,
      chlorine: 0.3 + Math.cos(index / 4) * 0.08,
      tankLevel: 70 + Math.sin(index / 5) * 6,
      pressure: 50 + Math.sin(index / 6) * 4,
      temperature: 24 + Math.cos(index / 5) * 1.5,
      pumpStatus: index % 2 === 0 ? "ON" : "OFF"
    }));
  }

  runSimulationTick() {
    if (!this.state.locked && !this.state.alertActive) {
      this.state.tankLevel = this.clamp(this.state.tankLevel + this.randomBetween(-0.6, 0.8), 35, 92);
      this.state.pressure = this.clamp(this.state.pressure + this.randomBetween(-1.2, 1.2), 35, 60);
      this.state.temperature = this.clamp(this.state.temperature + this.randomBetween(-0.3, 0.4), 18, 30);
      this.state.ph = this.clamp(this.state.ph + this.randomBetween(-0.05, 0.05), 6.6, 7.4);
      this.state.chlorine = this.clamp(this.state.chlorine + this.randomBetween(-0.03, 0.03), 0.1, 0.5);

      if (this.state.tankLevel < 50) {
        this.state.pumpStatus = "ON";
      } else if (this.state.tankLevel > 80) {
        this.state.pumpStatus = "OFF";
      }
    }

    if (this.state.alertActive) {
      this.state.countdownSeconds = this.getCountdownSeconds();
    }

    this.recordHistory(this.state);
  }

  randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value.toFixed(2))));
  }

  recordHistory(snapshot) {
    this.history.push({
      timestamp: Date.now(),
      ph: snapshot.ph,
      chlorine: snapshot.chlorine,
      tankLevel: snapshot.tankLevel,
      pressure: snapshot.pressure,
      temperature: snapshot.temperature,
      pumpStatus: snapshot.pumpStatus
    });

    if (this.history.length > 120) {
      this.history.shift();
    }
  }

  async applyUserUpdate(user, update) {
    const userData = this.userMeta.get(user.userId) || { lastEditAt: 0 };
    const now = Date.now();

    if (this.deceptionVictims.has(user.userId)) {
      return {
        decoy: true,
        redirect: "/decoy"
      };
    }

    if (this.state.locked || (this.state.alertActive && user.role === "operator")) {
      return {
        blocked: true,
        message: "System is locked while defense is active."
      };
    }

    const previous = { ...this.state };
    Object.assign(this.state, update, { lastUpdatedBy: user.role });
    this.state.mode = "MANUAL";

    const detection = this.evaluateAnomaly(previous, this.state, now - userData.lastEditAt);
    this.userMeta.set(user.userId, {
      ...userData,
      lastEditAt: now
    });

    await this.persistLog(user.role, "SCADA values updated", this.state.status, JSON.stringify(update));
    this.recordHistory(this.state);
    this.broadcastState();

    if (detection.anomaly) {
      if (user.role === "hacker") {
        return this.activateDeception(user, detection.reason);
      }

      await this.triggerAlert(detection.reason, user.role);
      return {
        anomaly: true,
        message: detection.reason
      };
    }

    return {
      success: true,
      state: this.getFrontendState(user.role, user.userId)
    };
  }

  evaluateAnomaly(previous, current, elapsedMs) {
    const rules = [];

    if (current.ph < 5 || current.ph > 9) {
      rules.push("pH out of safe range");
    }
    if (current.chlorine > 2.5) {
      rules.push("Chlorine spike detected");
    }
    if (current.pressure < 20 || current.pressure > 70) {
      rules.push("Pressure unsafe");
    }
    if (current.temperature > 40 || current.temperature < 5) {
      rules.push("Temperature anomaly");
    }
    if (Math.abs(current.ph - previous.ph) > 1.5 || Math.abs(current.pressure - previous.pressure) > 12) {
      rules.push("Abnormal operational spike");
    }
    if (elapsedMs > 0 && elapsedMs < 2000) {
      rules.push("Rapid successive edits detected");
    }

    return {
      anomaly: rules.length > 0,
      reason: rules.join(", ")
    };
  }

  async activateDeception(user, reason) {
    this.deceptionVictims.add(user.userId);
    await this.persistLog("ai", "Hacker isolated into decoy SCADA", "DECEPTION", `${user.username}: ${reason}`);

    const socketId = this.userMeta.get(user.userId)?.socketId;
    if (socketId && this.io) {
      this.io.to(socketId).emit("decoy:redirect", {
        redirect: "/decoy"
      });
    }

    await this.triggerAlert(`Suspicious hacker activity blocked: ${reason}`, "hacker");

    return {
      decoy: true,
      redirect: "/decoy"
    };
  }

  async triggerAlert(reason, actorRole) {
    if (this.state.alertActive) {
      return;
    }

    this.state.alertActive = true;
    this.state.alertStartedAt = Date.now();
    this.state.alertEndsAt = Date.now() + 30000;
    this.state.alertReason = reason;
    this.state.countdownSeconds = 30;
    this.state.status = "ALERT";
    this.state.locked = actorRole === "hacker";

    await this.persistLog("system", "Critical alert triggered", "ALERT", reason);
    this.broadcastState();
    this.io.to("admin").emit("alert:critical", this.getFrontendState("admin"));
    this.io.to("operator").emit("alert:critical", this.getFrontendState("operator"));
    console.log(`[SMS MOCK] Critical alert: ${reason}`);

    clearTimeout(this.pendingAlertTimer);
    this.pendingAlertTimer = setTimeout(async () => {
      if (this.state.alertActive) {
        await this.activateSafeMode("AI auto-control engaged after 30 second timeout");
      }
    }, 30000);
  }

  getCountdownSeconds() {
    if (!this.state.alertEndsAt) {
      return 0;
    }

    return Math.max(0, Math.ceil((this.state.alertEndsAt - Date.now()) / 1000));
  }

  async activateSafeMode(source) {
    clearTimeout(this.pendingAlertTimer);
    Object.assign(this.state, SAFE_VALUES, {
      locked: true,
      alertActive: false,
      alertStartedAt: null,
      alertEndsAt: null,
      alertReason: "",
      countdownSeconds: 0,
      status: "SAFE_MODE",
      mode: "SAFE_MODE",
      lastUpdatedBy: source
    });
    this.recordHistory(this.state);
    await this.persistLog("ai", "SAFE MODE activated", "SAFE_MODE", source);
    this.broadcastState();
  }

  async resetSystem() {
    clearTimeout(this.pendingAlertTimer);
    Object.assign(this.state, SAFE_VALUES, {
      locked: false,
      alertActive: false,
      alertStartedAt: null,
      alertEndsAt: null,
      alertReason: "",
      countdownSeconds: 0,
      status: "NORMAL",
      mode: "LIVE",
      lastUpdatedBy: "admin"
    });
    this.deceptionVictims.clear();
    await this.persistLog("admin", "System reset", "NORMAL", "All simulated states restored");
    this.broadcastState();
  }

  async clearLogs() {
    this.logs = [];
    try {
      await Log.deleteMany({});
    } catch (error) {
      console.error("Failed to clear DB logs", error.message);
    }
    await this.persistLog("admin", "Logs cleared", this.state.status, "Audit stream reset");
    this.broadcastLogs();
  }

  broadcastState() {
    if (!this.io) {
      return;
    }

    this.io.to("admin").emit("scada:update", this.getFrontendState("admin"));
    this.io.to("operator").emit("scada:update", this.getFrontendState("operator"));

    this.userMeta.forEach((meta, userId) => {
      if (meta.role === "hacker" && meta.socketId) {
        this.io.to(meta.socketId).emit("scada:update", this.getFrontendState("hacker", userId));
      }
    });

    this.broadcastLogs();
  }

  broadcastLogs() {
    if (this.io) {
      this.io.emit("logs:update", this.getRecentLogs());
    }
  }

  async persistLog(role, action, systemStatus, details = "") {
    const entry = {
      timestamp: new Date(),
      role,
      action,
      systemStatus,
      details
    };

    this.logs.unshift(entry);
    if (this.logs.length > 200) {
      this.logs.pop();
    }

    try {
      await Log.create(entry);
    } catch (error) {
      console.error("Log persistence skipped", error.message);
    }
  }
}

module.exports = new ScadaEngine();
