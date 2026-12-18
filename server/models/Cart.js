const mongoose = require('mongoose');
const { FORMATS } = require('./Book');

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    items: [
      {
        book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
        format: { type: String, enum: FORMATS, required: true },
        quantity: { type: Number, required: true, min: 1, max: 5 },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);