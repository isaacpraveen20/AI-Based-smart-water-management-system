const express = require("express");

const { authenticate, authorize } = require("../middleware/authMiddleware");
const { updateLimiter } = require("../middleware/rateLimiter");
const { validateScadaUpdate } = require("../utils/validators");

module.exports = function scadaRoutes(io, scadaEngine) {
  const router = express.Router();

  router.get("/state", authenticate, authorize("admin", "operator", "hacker"), (req, res) => {
    res.json(scadaEngine.getFrontendState(req.user.role, req.user.userId));
  });

  router.post("/update", authenticate, authorize("operator", "hacker"), updateLimiter, async (req, res) => {
    const update = validateScadaUpdate(req.body);
    const result = await scadaEngine.applyUserUpdate(req.user, update);

    if (result.blocked) {
      return res.status(423).json(result);
    }

    return res.json(result);
  });

  router.post("/safe-mode", authenticate, authorize("admin"), async (req, res) => {
    await scadaEngine.activateSafeMode("Admin SAFE MODE command");
    res.json({ success: true });
  });

  router.post("/reset", authenticate, authorize("admin"), async (req, res) => {
    await scadaEngine.resetSystem();
    res.json({ success: true });
  });

  return router;
};
