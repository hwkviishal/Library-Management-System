const Book = require('../models/Book');
const BorrowRecord = require('../models/BorrowRecord');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const borrowBook = asyncHandler(async (req, res) => {
  const book = await Book.findOneAndUpdate(
    { _id: req.params.bookId, availableCopies: { $gt: 0 } },
    { $inc: { availableCopies: -1 } },
    { new: true, runValidators: true }
  );
  if (!book) {
    const exists = await Book.exists({ _id: req.params.bookId });
    throw new ApiError(exists ? 409 : 404, exists ? 'No copies of this book are currently available.' : 'Book not found.');
  }

  let record;
  try {
    record = await BorrowRecord.create({ user: req.user._id, book: book._id });
  } catch (error) {
    await Book.updateOne({ _id: book._id }, { $inc: { availableCopies: 1 } });
    if (error.code === 11000) throw new ApiError(409, 'You already have this book borrowed.');
    throw error;
  }

  await record.populate([{ path: 'book' }, { path: 'user', select: 'name email role' }]);
  res.status(201).json({ success: true, message: 'Book borrowed.', data: { record } });
});

const returnBook = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.recordId, status: 'BORROWED' };
  if (req.user.role !== 'ADMIN') filter.user = req.user._id;

  const record = await BorrowRecord.findOneAndUpdate(
    filter,
    { $set: { status: 'RETURNED', returnDate: new Date() } },
    { new: true }
  );
  if (!record) throw new ApiError(404, 'Active borrowing record not found, or it does not belong to you.');

  const result = await Book.updateOne(
    { _id: record.book },
    { $inc: { availableCopies: 1 } }
  );
  if (!result.matchedCount) {
    await BorrowRecord.updateOne(
      { _id: record._id, status: 'RETURNED' },
      { $set: { status: 'BORROWED', returnDate: null } }
    );
    throw new ApiError(409, 'The associated book no longer exists; the return could not be completed.');
  }

  await record.populate([{ path: 'book' }, { path: 'user', select: 'name email role' }]);
  res.status(200).json({ success: true, message: 'Book returned.', data: { record } });
});

const myHistory = asyncHandler(async (req, res) => {
  const records = await BorrowRecord.find({ user: req.user._id })
    .populate('book')
    .sort({ borrowDate: -1 });
  res.status(200).json({ success: true, data: { records } });
});

const allRecords = asyncHandler(async (req, res) => {
  const records = await BorrowRecord.find()
    .populate('book')
    .populate('user', 'name email role')
    .sort({ borrowDate: -1 });
  res.status(200).json({ success: true, data: { records } });
});

module.exports = { borrowBook, returnBook, myHistory, allRecords };
