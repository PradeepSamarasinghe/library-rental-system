import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { CURRENCY_LABEL, LIBRARY_NAME, LIBRARY_TAG } from '../constants';

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function OrdersPage() {
  const { user, logout } = useAuth();
  const { totalItems } = useCart();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadOrders() {
      setLoading(true);
      setError('');
      try {
        const data = await api('/api/orders');
        if (!cancelled) {
          setOrders(data?.orders || data || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load orders.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, []);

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
          <span className="lbl">{user?.name?.split(' ')[0] || 'Account'}</span>
          <button type="button" className="box" onClick={logout}>
            Log out
          </button>
        </nav>
      </header>

      <main className="catalogue-main">
        <h1 className="plain-title">My Orders</h1>

        {loading && <p className="lbl form-muted">Loading orders...</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="cart-empty">
            <p className="form-muted">You have no orders yet.</p>
            <Link to="/books" className="box">
              Browse books
            </Link>
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <ul className="cart-list">
            {orders.map((ord) => (
              <li
                key={ord._id}
                className="cart-line"
                style={{ flexDirection: 'column', alignItems: 'stretch' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <span className="lbl" style={{ color: 'var(--cobalt)' }}>
                    Order #{ord._id}
                  </span>
                  <span className="cart-line-fee">
                    {CURRENCY_LABEL} {ord.totalFee}
                  </span>
                </div>

                <div className="lbl form-muted" style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                  <span>Rented: {formatDate(ord.orderDate)}</span>
                  <span>Due: {formatDate(ord.dueDate)}</span>
                </div>

                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13 }}>
                  {(ord.items || []).map((it, idx) => {
                    const title = it.book?.title || it.title || 'Book';
                    return (
                      <li key={idx}>
                        {title} — {it.format} × {it.quantity}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
