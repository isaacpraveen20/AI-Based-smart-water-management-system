const express = require("express");

const { authenticate, authorize } = require("../middleware/authMiddleware");
const { createLogPdf } = require("../services/pdfService");

module.exports = function logRoutes(scadaEngine) {
  const router = express.Router();

  router.get("/", authenticate, authorize("admin"), (req, res) => {
    res.json(scadaEngine.getLogSnapshot());
  });

  router.delete("/", authenticate, authorize("admin"), async (req, res) => {
    await scadaEngine.clearLogs();
    res.json({ success: true });
  });

  router.get("/download-pdf", authenticate, authorize("admin"), (req, res) => {
    const pdfBuffer = createLogPdf(scadaEngine.getLogSnapshot());
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=scada-security-logs.pdf");
    res.send(pdfBuffer);
  });

  return router;
};
