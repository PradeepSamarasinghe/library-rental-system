const Book = require('../models/Book');
const { getBucket, uploadFile, deleteFile } = require('../utils/gridfs');

const { CATEGORIES, FORMATS } = Book;

const httpError = (status, message) => Object.assign(new Error(message), { status });
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/books?search=&category=&format=&available=&page=1&limit=10
const getBooks = async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const { search, category, format, available } = req.query;
  const filter = {};

  if (search !== undefined) {
    if (typeof search !== 'string') throw httpError(400, 'Invalid search value');
    const term = search.trim().slice(0, 100);
    if (term) {
      const regex = new RegExp(escapeRegex(term), 'i');
      filter.$or = [{ title: regex }, { author: regex }, { description: regex }];
    }
  }

  if (category) {
    if (!CATEGORIES.includes(category)) {
      throw httpError(400, `Category must be one of: ${CATEGORIES.join(', ')}`);
    }
    filter.category = category;
  }

  if (format && !FORMATS.includes(format)) {
    throw httpError(400, `Format must be one of: ${FORMATS.join(', ')}`);
  }

  if (available && !['true', 'all'].includes(available)) {
    throw httpError(400, 'available must be "true" or "all"');
  }
  const onlyAvailable = available === 'true';

  if (format && onlyAvailable) {
    filter.formats = { $elemMatch: { format, availableCopies: { $gt: 0 } } };
  } else if (format) {
    filter['formats.format'] = format;
  } else if (onlyAvailable) {
    filter['formats.availableCopies'] = { $gt: 0 };
  }

  const [books, total] = await Promise.all([
    Book.find(filter)
      .sort({ title: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Book.countDocuments(filter),
  ]);

  res.json({
    books,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
};

// GET /api/books/:id
const getBookById = async (req, res) => {
  const book = await Book.findById(req.params.id);
  if (!book) throw httpError(404, 'Book not found');
  res.json({ book });
};

// GET /api/books/:id/cover
const getBookCover = async (req, res) => {
  const book = await Book.findById(req.params.id).select('coverImage');
  if (!book || !book.coverImage) throw httpError(404, 'Cover not found');

  const bucket = getBucket();
  const [file] = await bucket.find({ _id: book.coverImage }).toArray();
  if (!file) throw httpError(404, 'Cover not found');

  res.set('Content-Type', file.contentType || 'application/octet-stream');
  res.set('Cache-Control', 'public, max-age=86400');

  bucket
    .openDownloadStream(file._id)
    .on('error', () => res.destroy())
    .pipe(res);
};

// POST /api/books  (admin, multipart/form-data)
const createBook = async (req, res) => {
  const { title, author, description, category, rentalFee } = req.body || {};
  let { formats } = req.body || {};

  if (typeof formats === 'string') {
    try {
      formats = JSON.parse(formats);
    } catch {
      throw httpError(400, 'formats must be valid JSON');
    }
  }

  const book = new Book({ title, author, description, category, formats, rentalFee });
  await book.validate();

  if (req.file) book.coverImage = await uploadFile(req.file);

  try {
    await book.save();
  } catch (error) {
    if (book.coverImage) await deleteFile(book.coverImage);
    throw error;
  }

  res.status(201).json({ book });
};

// PUT /api/books/:id/cover  (admin, multipart/form-data)
const updateBookCover = async (req, res) => {
  if (!req.file) throw httpError(400, 'Cover image file is required (field name: cover)');

  const book = await Book.findById(req.params.id);
  if (!book) throw httpError(404, 'Book not found');

  const oldCoverId = book.coverImage;
  book.coverImage = await uploadFile(req.file);
  await book.save();

  if (oldCoverId) await deleteFile(oldCoverId);

  res.json({ book });
};

module.exports = { getBooks, getBookById, getBookCover, createBook, updateBookCover };