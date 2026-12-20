const express = require('express');
const {
  getCart,
  addItem,
  updateItem,
  removeItem,
  clearCart,
  mergeCart,
} = require('../controllers/cartController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getCart);
router.delete('/', clearCart);
router.post('/items', addItem);
router.put('/items', updateItem);
router.delete('/items/:bookId/:format', removeItem);
router.post('/merge', mergeCart);

module.exports = router;