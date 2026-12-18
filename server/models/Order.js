const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    title: { type: String, required: true },
    format: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    fee: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    totalFee: { type: Number, required: true, min: 0 },
    orderDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, orderDate: -1 });

module.exports = mongoose.model('Order', orderSchema);