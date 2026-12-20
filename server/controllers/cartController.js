const Book = require('../models/Book');
const {
  MAX_QTY,
  httpError,
  parseKey,
  parseItem,
  getAvailableCopies,
  assertStock,
  getOrCreateCart,
  buildCartResponse,
} = require('../utils/cartHelpers');

const findLine = (cart, bookId, format) =>
  cart.items.find((item) => item.book.equals(bookId) && item.format === format);

// GET /api/cart
const getCart = async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  res.json({ cart: await buildCartResponse(cart) });
};

// POST /api/cart/items   { bookId, format, quantity }
const addItem = async (req, res) => {
  const { bookId, format, quantity } = parseItem(req.body);

  const book = await Book.findById(bookId);
  const cart = await getOrCreateCart(req.user._id);

  const line = findLine(cart, bookId, format);
  const newQuantity = (line ? line.quantity : 0) + quantity;

  if (newQuantity > MAX_QTY) {
    throw httpError(400, `You can rent at most ${MAX_QTY} copies of the same book and format`);
  }
  assertStock(book, format, newQuantity);

  if (line) {
    line.quantity = newQuantity;
  } else {
    cart.items.push({ book: bookId, format, quantity });
  }
  await cart.save();

  res.status(201).json({ cart: await buildCartResponse(cart) });
};

// PUT /api/cart/items   { bookId, format, quantity }
const updateItem = async (req, res) => {
  const { bookId, format, quantity } = parseItem(req.body);

  const cart = await getOrCreateCart(req.user._id);
  const line = findLine(cart, bookId, format);
  if (!line) throw httpError(404, 'Item not found in your cart');

  const book = await Book.findById(bookId);
  assertStock(book, format, quantity);

  line.quantity = quantity;
  await cart.save();

  res.json({ cart: await buildCartResponse(cart) });
};

// DELETE /api/cart/items/:bookId/:format
const removeItem = async (req, res) => {
  const { bookId, format } = parseKey(req.params.bookId, req.params.format);

  const cart = await getOrCreateCart(req.user._id);
  const before = cart.items.length;
  cart.items = cart.items.filter((item) => !(item.book.equals(bookId) && item.format === format));

  if (cart.items.length === before) throw httpError(404, 'Item not found in your cart');
  await cart.save();

  res.json({ cart: await buildCartResponse(cart) });
};

// DELETE /api/cart
const clearCart = async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  await cart.save();
  res.json({ cart: await buildCartResponse(cart) });
};

// POST /api/cart/merge   { items: [{ bookId, format, quantity }] }
const mergeCart = async (req, res) => {
  const { items } = req.body || {};
  if (!Array.isArray(items)) throw httpError(400, 'items must be an array');
  if (items.length > 50) throw httpError(400, 'Too many items to merge');

  const parsed = [];
  const skipped = [];
  items.forEach((raw, index) => {
    try {
      parsed.push(parseItem(raw));
    } catch (error) {
      skipped.push({ index, reason: error.message });
    }
  });

  const ids = [...new Set(parsed.map((p) => p.bookId))];
  const books = await Book.find({ _id: { $in: ids } });
  const bookMap = new Map(books.map((b) => [String(b._id), b]));

  const cart = await getOrCreateCart(req.user._id);

  for (const p of parsed) {
    const book = bookMap.get(p.bookId);
    if (!book) {
      skipped.push({ bookId: p.bookId, reason: 'Book not found' });
      continue;
    }

    const available = getAvailableCopies(book, p.format);
    if (available === null) {
      skipped.push({ bookId: p.bookId, reason: `Not offered in ${p.format}` });
      continue;
    }
    if (available < 1) {
      skipped.push({ bookId: p.bookId, reason: 'Out of stock' });
      continue;
    }

    const line = findLine(cart, p.bookId, p.format);
    const finalQuantity = Math.min((line ? line.quantity : 0) + p.quantity, MAX_QTY, available);

    if (line) {
      line.quantity = finalQuantity;
    } else {
      cart.items.push({ book: p.bookId, format: p.format, quantity: finalQuantity });
    }
  }

  await cart.save();
  res.json({ cart: await buildCartResponse(cart), skipped });
};

module.exports = { getCart, addItem, updateItem, removeItem, clearCart, mergeCart };