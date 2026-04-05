require("dotenv").config();

const connectDb = require("../config/db");
const { ensureSeedUsers } = require("../services/userService");

async function run() {
  await connectDb();
  await ensureSeedUsers();
  console.log("Seed users ready");
  process.exit(0);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
