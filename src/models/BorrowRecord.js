const mongoose = require('mongoose');

const borrowRecordSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true, index: true },
    borrowDate: { type: Date, required: true, default: Date.now },
    returnDate: { type: Date, default: null },
    status: { type: String, enum: ['BORROWED', 'RETURNED'], default: 'BORROWED', required: true }
  },
  { timestamps: true }
);

borrowRecordSchema.index(
  { user: 1, book: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'BORROWED' } }
);

module.exports = mongoose.model('BorrowRecord', borrowRecordSchema);
