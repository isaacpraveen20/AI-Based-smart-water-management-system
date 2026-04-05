const jwt = require("jsonwebtoken");

function extractToken(header) {
  if (!header || !header.startsWith("Bearer ")) {
    return null;
  }

  return header.split(" ")[1];
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET || "super-secret-scada-key");
}

function authenticate(req, res, next) {
  const token = extractToken(req.headers.authorization);

  if (!token) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    req.user = verifyToken(token);
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    return next();
  };
}

function authSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Authentication required"));
    }

    socket.user = verifyToken(token);
    return next();
  } catch (error) {
    return next(new Error("Invalid or expired token"));
  }
}

module.exports = {
  authenticate,
  authorize,
  authSocket
};
