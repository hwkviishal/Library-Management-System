const mongoose = require('mongoose');
const User = require('../models/User');
const Book = require('../models/Book');
const BorrowRecord = require('../models/BorrowRecord');

async function connectDB() {
  const { MONGODB_URI } = process.env;
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured. Add it to your .env file.');
  }
  if (!/^mongodb(?:\+srv)?:\/\//.test(MONGODB_URI)) {
    throw new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://.');
  }
  if (/<[^>]+>/.test(MONGODB_URI)) {
    throw new Error('MONGODB_URI still contains an angle-bracket placeholder. Replace it with your MongoDB Atlas connection details.');
  }

  await mongoose.connect(MONGODB_URI);
  await Promise.all([User.init(), Book.init(), BorrowRecord.init()]);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
}

module.exports = connectDB;
