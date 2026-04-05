const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const { defaultUsers } = require("../services/userService");
const { authLimiter } = require("../middleware/rateLimiter");
const { sanitizeText } = require("../utils/validators");

const router = express.Router();

router.post("/login", authLimiter, async (req, res) => {
  const username = sanitizeText(req.body.username).toLowerCase();
  const password = String(req.body.password || "");
  const portal = sanitizeText(req.body.portal).toLowerCase();

  let user = null;
  if (User.db && User.db.readyState === 1) {
    user = await User.findOne({ username });
  } else {
    user = defaultUsers.find((account) => account.username === username) || null;
  }

  if (!user) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  if (portal === "main" && user.role === "hacker") {
    return res.status(403).json({ message: "Access denied" });
  }

  if (portal === "hacker" && user.role !== "hacker") {
    return res.status(403).json({ message: "Access denied" });
  }

  const matches = user.password.startsWith("$2")
    ? await bcrypt.compare(password, user.password)
    : password === user.password;
  if (!matches) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = jwt.sign(
    {
      userId: String(user._id),
      username: user.username,
      role: user.role
    },
    process.env.JWT_SECRET || "super-secret-scada-key",
    { expiresIn: "30m" }
  );

  return res.json({
    token,
    role: user.role,
    username: user.username
  });
});

module.exports = router;
