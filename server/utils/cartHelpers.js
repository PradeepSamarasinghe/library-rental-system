const Book = require('../models/Book');
const Cart = require('../models/Cart');

const { FORMATS } = Book;
const MAX_QTY = 5;
const ID_PATTERN = /^[a-f\d]{24}$/i;

const httpError = (status, message) => Object.assign(new Error(message), { status });
const round2 = (n) => Math.round(n * 100) / 100;

const parseKey = (bookId, format) => {
  if (typeof bookId !== 'string' || !ID_PATTERN.test(bookId)) {
    throw httpError(400, 'Invalid book id');
  }
  if (!FORMATS.includes(format)) {
    throw httpError(400, `Format must be one of: ${FORMATS.join(', ')}`);
  }
  return { bookId: bookId.toLowerCase(), format };
};

const parseItem = (raw) => {
  const { bookId, format, quantity } = raw || {};
  const key = parseKey(bookId, format);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
    throw httpError(400, `Quantity must be a whole number between 1 and ${MAX_QTY}`);
  }
  return { ...key, quantity };
};

const getAvailableCopies = (book, format) => {
  const entry = book.formats.find((f) => f.format === format);
  return entry ? entry.availableCopies : null;
};

const assertStock = (book, format, quantity) => {
  if (!book) throw httpError(404, 'Book not found');
  const available = getAvailableCopies(book, format);
  if (available === null) {
    throw httpError(400, `"${book.title}" is not offered in ${format}`);
  }
  if (available < quantity) {
    throw httpError(
      409,
      available === 0
        ? `"${book.title}" (${format}) is out of stock`
        : `Only ${available} copies of "${book.title}" (${format}) are available`
    );
  }
};

const getOrCreateCart = (userId) =>
  Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { items: [] } },
    { upsert: true, new: true }
  );

const buildCartResponse = async (cart) => {
  await cart.populate('items.book', 'title author rentalFee formats');

  const validItems = cart.items.filter((item) => item.book);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  const items = validItems.map((item) => {
    const { book } = item;
    return {
      bookId: book._id,
      title: book.title,
      author: book.author,
      format: item.format,
      quantity: item.quantity,
      rentalFee: book.rentalFee,
      lineTotal: round2(book.rentalFee * item.quantity),
      availableCopies: getAvailableCopies(book, item.format) ?? 0,
      coverUrl: `/api/books/${book._id}/cover`,
    };
  });

  return {
    items,
    totalItems: items.reduce((sum, i) => sum + i.quantity, 0),
    totalFee: round2(items.reduce((sum, i) => sum + i.lineTotal, 0)),
  };
};

module.exports = {
  MAX_QTY,
  httpError,
  round2,
  parseKey,
  parseItem,
  getAvailableCopies,
  assertStock,
  getOrCreateCart,
  buildCartResponse,
};