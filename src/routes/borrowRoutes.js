const express = require('express');
const { borrowBook, returnBook, myHistory, allRecords } = require('../controllers/borrowController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/my-history', myHistory);
router.get('/all', authorize('ADMIN'), allRecords);
router.post('/:bookId', borrowBook);
router.put('/return/:recordId', returnBook);

module.exports = router;
