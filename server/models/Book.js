const mongoose = require('mongoose');

const CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const FORMATS = ['Hardcover', 'Paperback', 'E-Book'];

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true },
    author: { type: String, required: [true, 'Author is required'], trim: true },
    description: { type: String, required: [true, 'Description is required'], trim: true },
    category: {
      type: String,
      enum: { values: CATEGORIES, message: `Category must be one of: ${CATEGORIES.join(', ')}` },
      required: [true, 'Category is required'],
    },
    formats: {
      type: [
        {
          format: { type: String, enum: FORMATS, required: true },
          availableCopies: { type: Number, required: true, min: 0, default: 0 },
          _id: false,
        },
      ],
      validate: {
        validator: (v) => v.length > 0 && new Set(v.map((f) => f.format)).size === v.length,
        message: 'Provide at least one format, with no duplicate formats',
      },
    },
    rentalFee: { type: Number, min: 0, default: 250 },
    coverImage: { type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true }
);

bookSchema.index({ category: 1 });

const Book = mongoose.model('Book', bookSchema);
Book.CATEGORIES = CATEGORIES;
Book.FORMATS = FORMATS;

module.exports = Book;