const express = require('express');
const { listBooks, getBook, createBook, updateBook, deleteBook } = require('../controllers/bookController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.get('/', listBooks);
router.get('/:id', getBook);
router.post('/', authenticate, authorize('ADMIN'), createBook);
router.put('/:id', authenticate, authorize('ADMIN'), updateBook);
router.delete('/:id', authenticate, authorize('ADMIN'), deleteBook);

module.exports = router;
