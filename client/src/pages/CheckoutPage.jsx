import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  CURRENCY_LABEL,
  LIBRARY_NAME,
  LIBRARY_TAG,
  RENTAL_DAYS,
} from '../constants';

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function CheckoutPage() {
  const { user, logout } = useAuth();
  const { items, totalItems, totalFee, refresh } = useCart();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isConflict, setIsConflict] = useState(false);
  const [order, setOrder] = useState(null);

  async function handleConfirm() {
    setSubmitting(true);
    setError('');
    setIsConflict(false);
    try {
      const data = await api('/api/orders', { method: 'POST' });
      setOrder(data?.order || data);
      await refresh();
    } catch (err) {
      setError(err.message || 'Could not complete checkout.');
      if (err.status === 409) {
        setIsConflict(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="plain-page">
      <header className="plain-topbar">
        <Link to="/" className="plain-brand">
          <span className="lbl">{LIBRARY_NAME}</span>
          <span className="plain-brand-line" aria-hidden="true" />
          <span className="lbl">{LIBRARY_TAG}</span>
        </Link>
        <nav className="plain-nav" aria-label="Primary">
          <Link to="/books" className="lbl">
            Books
          </Link>
          <Link to="/cart" className="lbl">
            Cart ({totalItems})
          </Link>
          <Link to="/orders" className="lbl">
            Orders
          </Link>
          <span className="lbl">{user?.name?.split(' ')[0] || 'Account'}</span>
          <button type="button" className="box" onClick={logout}>
            Log out
          </button>
        </nav>
      </header>

      <main className="catalogue-main">
        <h1 className="plain-title">Checkout</h1>

        {order ? (
          <div className="cart-notice" style={{ flexDirection: 'column', gap: 12 }}>
            <span className="lbl" style={{ color: 'var(--cobalt)' }}>
              Rental confirmed
            </span>
            <p style={{ margin: 0 }}>
              <strong>Order ID:</strong> {order._id}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Rental date:</strong> {formatDate(order.orderDate)}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Due date:</strong> {formatDate(order.dueDate)}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Total fee:</strong> {CURRENCY_LABEL} {order.totalFee}
            </p>
            <p style={{ margin: 0 }}>
              <strong>Confirmation email:</strong>{' '}
              {order.emailSent ? 'Sent' : 'Not sent'}
            </p>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <Link to="/orders" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center' }}>
                View my orders
              </Link>
              <Link to="/books" className="box" style={{ height: 44 }}>
                Browse books
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="cart-empty">
            <p className="form-muted">Your rental cart is empty.</p>
            <Link to="/books" className="box">
              Browse books
            </Link>
          </div>
        ) : (
          <div className="form-stack" style={{ maxWidth: 640 }}>
            <ul className="cart-list">
              {items.map((it) => {
                const bookObj = it.book || {};
                const bookId = bookObj._id || it.bookId;
                const title = bookObj.title || it.title || 'Book';
                const fee = Number(bookObj.rentalFee ?? it.rentalFee ?? 0);
                const lineTotal = Number(it.lineTotal ?? fee * it.quantity);
                return (
                  <li key={`${bookId}:${it.format}`} className="cart-line">
                    <div className="cart-line-info">
                      <span className="catalogue-card-title">{title}</span>
                      <span className="lbl form-muted">
                        {it.format} × {it.quantity}
                      </span>
                    </div>
                    <span className="cart-line-fee">
                      {CURRENCY_LABEL} {lineTotal}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="cart-summary">
              <div className="cart-total">
                <span className="lbl form-muted">Total fee</span>
                <span className="cart-total-amount">
                  {CURRENCY_LABEL} {totalFee}
                </span>
              </div>
            </div>

            <p className="detail-note">
              Mock checkout, no payment is taken. Due date is {RENTAL_DAYS} days after
              checkout.
            </p>

            {error && (
              <div role="alert">
                <p className="form-error">{error}</p>
                {isConflict && (
                  <p style={{ marginTop: 8 }}>
                    <Link to="/cart" className="form-link">
                      Return to cart
                    </Link>
                  </p>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <button
                type="button"
                className="btn-primary"
                disabled={submitting}
                onClick={handleConfirm}
              >
                {submitting ? 'Confirming...' : 'Confirm rental'}
              </button>
              <Link to="/cart" className="box" style={{ height: 44 }}>
                Back to cart
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
