function sanitizeText(value) {
  return String(value || "")
    .replace(/[<>]/g, "")
    .trim();
}

function sanitizeNumber(value, min, max, fallback) {
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, parsed));
}

function validateScadaUpdate(body) {
  const update = {};

  if (body.ph !== undefined) {
    update.ph = sanitizeNumber(body.ph, 0, 14, 7);
  }

  if (body.chlorine !== undefined) {
    update.chlorine = sanitizeNumber(body.chlorine, 0, 5, 0.2);
  }

  if (body.pressure !== undefined) {
    update.pressure = sanitizeNumber(body.pressure, 0, 100, 45);
  }

  if (body.temperature !== undefined) {
    update.temperature = sanitizeNumber(body.temperature, 0, 100, 22);
  }

  if (body.tankLevel !== undefined) {
    update.tankLevel = sanitizeNumber(body.tankLevel, 0, 100, 65);
  }

  if (body.pumpStatus !== undefined) {
    update.pumpStatus = body.pumpStatus === "ON" ? "ON" : "OFF";
  }

  return update;
}

module.exports = {
  sanitizeText,
  validateScadaUpdate
};
