import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  API_BASE_URL,
  CURRENCY_LABEL,
  LIBRARY_NAME,
  LIBRARY_TAG,
} from '../constants';

export default function CartPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const {
    items,
    totalItems,
    totalFee,
    mergeSkipped,
    clearMergeSkipped,
    updateItem,
    removeItem,
    clear,
  } = useCart();
  const navigate = useNavigate();

  const [guestBooks, setGuestBooks] = useState({});
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  // For guests, fetch book details for each bookId in guestCart
  useEffect(() => {
    if (isAuthenticated || items.length === 0) {
      setGuestBooks({});
      return;
    }

    let cancelled = false;
    async function loadGuestBooks() {
      setLoadingGuest(true);
      setError('');
      try {
        const uniqueIds = [...new Set(items.map((it) => it.bookId))];
        const entries = await Promise.all(
          uniqueIds.map(async (id) => {
            try {
              const data = await api(`/api/books/${encodeURIComponent(id)}`, {
                token: null,
              });
              return [id, data?.book || null];
            } catch {
              return [id, null];
            }
          })
        );
        if (!cancelled) {
          setGuestBooks(Object.fromEntries(entries));
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Could not load cart items.');
      } finally {
        if (!cancelled) setLoadingGuest(false);
      }
    }

    loadGuestBooks();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, items]);

  const resolvedLines = items.map((it) => {
    if (isAuthenticated) {
      const bookObj = it.book || {};
      const bookId = bookObj._id || it.bookId;
      const fee = Number(bookObj.rentalFee ?? it.rentalFee ?? 0);
      return {
        bookId,
        title: bookObj.title || it.title || 'Book',
        format: it.format,
        quantity: it.quantity,
        lineTotal: Number(it.lineTotal ?? fee * it.quantity),
      };
    }
    const b = guestBooks[it.bookId];
    const fee = Number(b?.rentalFee ?? 0);
    return {
      bookId: it.bookId,
      title: b?.title || 'Loading...',
      format: it.format,
      quantity: it.quantity,
      lineTotal: fee * it.quantity,
    };
  });

  const displayTotalFee = isAuthenticated
    ? totalFee
    : resolvedLines.reduce((sum, l) => sum + l.lineTotal, 0);

  async function handleQuantity(bookId, format, nextQty) {
    const key = `${bookId}:${format}`;
    setBusyKey(key);
    setError('');
    try {
      await updateItem(bookId, format, nextQty);
    } catch (err) {
      setError(err.message || 'Could not update quantity.');
    } finally {
      setBusyKey('');
    }
  }

  async function handleRemove(bookId, format) {
    const key = `${bookId}:${format}`;
    setBusyKey(key);
    setError('');
    try {
      await removeItem(bookId, format);
    } catch (err) {
      setError(err.message || 'Could not remove item.');
    } finally {
      setBusyKey('');
    }
  }

  async function handleClear() {
    setBusyKey('clear');
    setError('');
    try {
      await clear();
    } catch (err) {
      setError(err.message || 'Could not clear cart.');
    } finally {
      setBusyKey('');
    }
  }

  function handleCheckout() {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: '/cart' } } });
      return;
    }
    navigate('/checkout');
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
          <Link to="/orders" className="lbl">
            Orders
          </Link>
          {isAuthenticated ? (
            <>
              <span className="lbl">{user?.name?.split(' ')[0] || 'Account'}</span>
              <button type="button" className="box" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <Link to="/login" className="lbl">
              Login
            </Link>
          )}
        </nav>
      </header>

      <main className="catalogue-main">
        <div className="catalogue-header">
          <h1 className="plain-title">Rental Cart</h1>
          <span className="lbl form-muted">{totalItems} items</span>
        </div>

        {mergeSkipped.length > 0 && (
          <div className="cart-notice" role="status">
            <div>
              <p className="lbl" style={{ margin: '0 0 6px' }}>
                Some guest cart items were skipped:
              </p>
              <ul className="cart-notice-list">
                {mergeSkipped.map((s, idx) => (
                  <li key={idx}>
                    {typeof s === 'string' ? s : s.reason || s.message || JSON.stringify(s)}
                  </li>
                ))}
              </ul>
            </div>
            <button type="button" className="box" onClick={clearMergeSkipped}>
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <p className="form-error" role="alert" style={{ marginBottom: 16 }}>
            {error}
          </p>
        )}

        {loadingGuest && <p className="lbl form-muted">Loading cart...</p>}

        {!loadingGuest && resolvedLines.length === 0 && (
          <div className="cart-empty">
            <p className="form-muted">Your rental cart is empty.</p>
            <Link to="/books" className="box">
              Browse books
            </Link>
          </div>
        )}

        {resolvedLines.length > 0 && (
          <>
            <ul className="cart-list">
              {resolvedLines.map((line) => {
                const key = `${line.bookId}:${line.format}`;
                const busy = busyKey === key || busyKey === 'clear';
                return (
                  <li key={key} className="cart-line">
                    <Link to={`/books/${line.bookId}`} className="cart-thumb-link">
                      <img
                        src={`${API_BASE_URL}/api/books/${line.bookId}/cover`}
                        alt={`${line.title} cover`}
                        className="book-thumb"
                      />
                    </Link>

                    <div className="cart-line-info">
                      <Link
                        to={`/books/${line.bookId}`}
                        className="catalogue-card-title"
                      >
                        {line.title}
                      </Link>
                      <span className="lbl form-muted">{line.format}</span>
                      <span className="cart-line-fee">
                        {CURRENCY_LABEL} {line.lineTotal}
                      </span>
                    </div>

                    <div className="cart-line-controls">
                      <div className="detail-stepper" aria-label="Quantity">
                        <button
                          type="button"
                          className="box"
                          disabled={busy || line.quantity <= 1}
                          onClick={() =>
                            handleQuantity(line.bookId, line.format, line.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="lbl detail-qty">{line.quantity}</span>
                        <button
                          type="button"
                          className="box"
                          disabled={busy || line.quantity >= 5}
                          onClick={() =>
                            handleQuantity(line.bookId, line.format, line.quantity + 1)
                          }
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className="box"
                        disabled={busy}
                        onClick={() => handleRemove(line.bookId, line.format)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="cart-summary">
              <div className="cart-total">
                <span className="lbl form-muted">
                  Total {isAuthenticated ? '' : '(estimate)'}
                </span>
                <span className="cart-total-amount">
                  {CURRENCY_LABEL} {displayTotalFee}
                </span>
              </div>

              <div className="cart-summary-actions">
                <button
                  type="button"
                  className="box"
                  disabled={busyKey === 'clear'}
                  onClick={handleClear}
                >
                  Clear cart
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleCheckout}
                >
                  {isAuthenticated ? 'Checkout' : 'Log in to checkout'}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
