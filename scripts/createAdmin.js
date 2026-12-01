require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const connectDB = require('../src/config/db');

async function createAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, JWT_SECRET } = process.env;
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to a secret of at least 32 characters.');
  }
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8 || ADMIN_PASSWORD.length > 72) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of 8 to 72 characters in .env.');
  }

  await connectDB();
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email }).select('+password');
  if (existing) {
    existing.name = ADMIN_NAME.trim();
    existing.password = ADMIN_PASSWORD;
    existing.role = 'ADMIN';
    await existing.save();
    console.log(`Admin account updated for ${email}`);
  } else {
    await User.create({ name: ADMIN_NAME.trim(), email, password: ADMIN_PASSWORD, role: 'ADMIN' });
    console.log(`Admin account created for ${email}`);
  }
}

createAdmin()
  .catch((error) => {
    console.error(`Admin setup failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
