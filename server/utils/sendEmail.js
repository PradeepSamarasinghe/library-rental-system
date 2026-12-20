const nodemailer = require('nodemailer');

let transporter;

const getTransporter = () => {
  if (!process.env.SMTP_HOST) throw new Error('SMTP is not configured');
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatDate = (date) =>
  new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

const sendRentalConfirmation = async (user, order) => {
  const currency = process.env.CURRENCY || 'LKR';
  const money = (n) => `${currency} ${n.toFixed(2)}`;

  const rows = order.items
    .map(
      (i) => `<tr>
        <td style="padding:6px 10px;border:1px solid #ddd">${escapeHtml(i.title)}</td>
        <td style="padding:6px 10px;border:1px solid #ddd">${escapeHtml(i.format)}</td>
        <td style="padding:6px 10px;border:1px solid #ddd;text-align:center">${i.quantity}</td>
        <td style="padding:6px 10px;border:1px solid #ddd;text-align:right">${money(i.fee * i.quantity)}</td>
      </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px">
      <h2>Rental confirmation</h2>
      <p>Hi ${escapeHtml(user.name)}, your rental was successful.</p>
      <p><strong>Order ID:</strong> ${order._id}<br>
         <strong>Rental date:</strong> ${formatDate(order.orderDate)}<br>
         <strong>Due date:</strong> ${formatDate(order.dueDate)}</p>
      <table style="border-collapse:collapse;width:100%">
        <thead><tr style="background:#f3f3f3">
          <th style="padding:6px 10px;border:1px solid #ddd;text-align:left">Book</th>
          <th style="padding:6px 10px;border:1px solid #ddd;text-align:left">Format</th>
          <th style="padding:6px 10px;border:1px solid #ddd">Qty</th>
          <th style="padding:6px 10px;border:1px solid #ddd;text-align:right">Fee</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="font-size:16px"><strong>Total rental fee: ${money(order.totalFee)}</strong></p>
      <p>Please return the books by the due date.</p>
    </div>`;

  const text = [
    'Rental confirmation',
    `Order ID: ${order._id}`,
    `Rental date: ${formatDate(order.orderDate)}`,
    `Due date: ${formatDate(order.dueDate)}`,
    '',
    ...order.items.map((i) => `${i.title} (${i.format}) x${i.quantity} - ${money(i.fee * i.quantity)}`),
    '',
    `Total rental fee: ${money(order.totalFee)}`,
  ].join('\n');

  const info = await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: user.email,
    subject: `Rental confirmation - Order ${order._id}`,
    text,
    html,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) console.log('Email preview:', previewUrl);
};

module.exports = { sendRentalConfirmation };