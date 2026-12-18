const mongoose = require('mongoose');
const Book = require('../models/Book');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const { httpError, round2 } = require('../utils/cartHelpers');
const { sendRentalConfirmation } = require('../utils/sendEmail');

const RENTAL_DAYS = 14;

// POST /api/orders   (mock checkout, no payment)
const checkout = async (req, res) => {
  let order;
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: req.user._id }).session(session);
      if (!cart || cart.items.length === 0) throw httpError(400, 'Your cart is empty');

      const lines = [];
      let totalFee = 0;

      for (const item of cart.items) {
        const book = await Book.findById(item.book).session(session);
        if (!book) throw httpError(409, 'A book in your cart is no longer available');

        const result = await Book.updateOne(
          {
            _id: item.book,
            formats: {
              $elemMatch: { format: item.format, availableCopies: { $gte: item.quantity } },
            },
          },
          { $inc: { 'formats.$.availableCopies': -item.quantity } },
          { session }
        );

        if (result.modifiedCount !== 1) {
          throw httpError(409, `Not enough copies of "${book.title}" (${item.format}) are available`);
        }

        lines.push({
          book: book._id,
          title: book.title,
          format: item.format,
          quantity: item.quantity,
          fee: book.rentalFee,
        });
        totalFee += book.rentalFee * item.quantity;
      }

      const orderDate = new Date();
      const dueDate = new Date(orderDate);
      dueDate.setDate(dueDate.getDate() + RENTAL_DAYS);

      [order] = await Order.create(
        [{ user: req.user._id, items: lines, totalFee: round2(totalFee), orderDate, dueDate }],
        { session }
      );

      await Cart.updateOne({ _id: cart._id }, { $set: { items: [] } }, { session });
    });
  } finally {
    await session.endSession();
  }

  let emailSent = false;
  try {
    await sendRentalConfirmation(req.user, order);
    await Order.updateOne({ _id: order._id }, { $set: { emailSent: true } });
    emailSent = true;
  } catch (error) {
    console.error('Confirmation email failed:', error.message);
  }

  res.status(201).json({
    order: { ...order.toObject(), emailSent },
    message: emailSent
      ? 'Rental confirmed. A confirmation email has been sent.'
      : 'Rental confirmed, but the confirmation email could not be sent.',
  });
};

// GET /api/orders
const getMyOrders = async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ orderDate: -1 });
  res.json({ orders });
};

// GET /api/orders/:id
const getOrderById = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw httpError(404, 'Order not found');
  res.json({ order });
};

module.exports = { checkout, getMyOrders, getOrderById };