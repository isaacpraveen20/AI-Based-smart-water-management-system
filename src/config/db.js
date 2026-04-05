const mongoose = require("mongoose");

module.exports = async function connectDb() {
  const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/secure_scada";

  try {
    await mongoose.connect(mongoUri);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed", error.message);
  }
};
