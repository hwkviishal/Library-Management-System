const Book = require('../models/Book');
const BorrowRecord = require('../models/BorrowRecord');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { requireFields, rejectUnknownFields, text, positiveInteger } = require('../utils/validation');

const bookFields = ['title', 'author', 'isbn', 'category', 'description', 'totalCopies'];

function cleanBookInput(body, creating) {
  rejectUnknownFields(body, bookFields);
  if (creating) requireFields(body, ['title', 'author', 'isbn', 'category', 'totalCopies']);

  const book = {};
  for (const field of ['title', 'author', 'isbn', 'category', 'description']) {
    if (body[field] !== undefined) {
      const max = field === 'description' ? 2000 : field === 'title' ? 160 : field === 'author' ? 120 : field === 'isbn' ? 32 : 80;
      if (field === 'description' && body[field] === '') book[field] = '';
      else book[field] = text(body[field], field, max);
    }
  }
  if (body.totalCopies !== undefined) book.totalCopies = positiveInteger(body.totalCopies, 'totalCopies', false);
  if (!creating && Object.keys(book).length === 0) throw new ApiError(400, 'Provide at least one field to update.');
  return book;
}

const listBooks = asyncHandler(async (req, res) => {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new ApiError(400, 'page must be a positive integer; limit must be between 1 and 100.');
  }

  const filter = {};
  if (req.query.search !== undefined) {
    if (typeof req.query.search !== 'string' || req.query.search.trim().length > 100) {
      throw new ApiError(400, 'search must be a string of at most 100 characters.');
    }
    const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expression = new RegExp(escaped, 'i');
    filter.$or = [{ title: expression }, { author: expression }, { category: expression }];
  }

  const [books, total] = await Promise.all([
    Book.find(filter).sort({ title: 1 }).skip((page - 1) * limit).limit(limit),
    Book.countDocuments(filter)
  ]);
  res.status(200).json({
    success: true,
    data: { books, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
  });
});

const getBook = asyncHandler(async (req, res) => {
  const book = await Book.findById(req.params.id);
  if (!book) throw new ApiError(404, 'Book not found.');
  res.status(200).json({ success: true, data: { book } });
});

const createBook = asyncHandler(async (req, res) => {
  const input = cleanBookInput(req.body, true);
  const book = await Book.create({ ...input, availableCopies: input.totalCopies });
  res.status(201).json({ success: true, message: 'Book created.', data: { book } });
});

const updateBook = asyncHandler(async (req, res) => {
  const input = cleanBookInput(req.body, false);
  const book = await Book.findById(req.params.id);
  if (!book) throw new ApiError(404, 'Book not found.');

  if (input.totalCopies !== undefined) {
    const currentlyBorrowed = book.totalCopies - book.availableCopies;
    if (input.totalCopies < currentlyBorrowed) {
      throw new ApiError(400, `totalCopies cannot be less than the ${currentlyBorrowed} currently borrowed copy/copies.`);
    }
    const updatedBook = await Book.findOneAndUpdate(
      { _id: book._id, totalCopies: book.totalCopies, availableCopies: book.availableCopies },
      { $set: { ...input, availableCopies: input.totalCopies - currentlyBorrowed } },
      { new: true, runValidators: true }
    );
    if (!updatedBook) {
      throw new ApiError(409, 'Book copy counts changed during this update. Reload the book and try again.');
    }
    return res.status(200).json({ success: true, message: 'Book updated.', data: { book: updatedBook } });
  }

  Object.assign(book, input);
  await book.save();
  res.status(200).json({ success: true, message: 'Book updated.', data: { book } });
});

const deleteBook = asyncHandler(async (req, res) => {
  const book = await Book.findById(req.params.id);
  if (!book) throw new ApiError(404, 'Book not found.');
  if (await BorrowRecord.exists({ book: book._id, status: 'BORROWED' })) {
    throw new ApiError(409, 'This book cannot be deleted while copies are borrowed.');
  }
  await book.deleteOne();
  res.status(200).json({ success: true, message: 'Book deleted.' });
});

module.exports = { listBooks, getBook, createBook, updateBook, deleteBook };
