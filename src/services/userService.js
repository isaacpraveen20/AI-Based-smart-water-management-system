const bcrypt = require("bcryptjs");
const User = require("../models/User");

const defaultUsers = [
  { username: "admin", password: "Admin@123", role: "admin", hidden: false },
  { username: "operator", password: "Operator@123", role: "operator", hidden: false },
  { username: "hacker", password: "Shadow@123", role: "hacker", hidden: true }
];

async function ensureSeedUsers() {
  if (!User.db || User.db.readyState !== 1) {
    return;
  }

  for (const account of defaultUsers) {
    const exists = await User.findOne({ username: account.username });
    if (exists) {
      continue;
    }

    const hashedPassword = await bcrypt.hash(account.password, 10);
    await User.create({
      username: account.username,
      password: hashedPassword,
      role: account.role,
      hidden: account.hidden
    });
  }
}

module.exports = {
  defaultUsers,
  ensureSeedUsers
};
