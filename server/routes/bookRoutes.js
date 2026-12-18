const express = require('express');
const {
  getBooks,
  getBookById,
  getBookCover,
  createBook,
  updateBookCover,
} = require('../controllers/bookController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/', getBooks);
router.get('/:id', getBookById);
router.get('/:id/cover', getBookCover);

router.post('/', protect, adminOnly, upload.single('cover'), createBook);
router.put('/:id/cover', protect, adminOnly, upload.single('cover'), updateBookCover);

module.exports = router;