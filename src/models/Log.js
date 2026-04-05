const mongoose = require("mongoose");

const logSchema = new mongoose.Schema(
  {
    timestamp: {
      type: Date,
      default: Date.now
    },
    role: {
      type: String,
      enum: ["admin", "operator", "hacker", "system", "ai"],
      required: true
    },
    action: {
      type: String,
      required: true
    },
    systemStatus: {
      type: String,
      required: true
    },
    details: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Log", logSchema);
