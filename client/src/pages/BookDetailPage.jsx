import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  API_BASE_URL,
  CURRENCY_LABEL,
  LIBRARY_NAME,
  LIBRARY_TAG,
  RENTAL_DAYS,
} from '../constants';

function spineHue(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 360;
}

export default function BookDetailPage() {
  const { id } = useParams();
  const { isAuthenticated, user, logout } = useAuth();
  const { totalItems, addItem } = useCart();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [coverErr, setCoverErr] = useState(false);

  const [selectedFormat, setSelectedFormat] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      setCoverErr(false);
      setResult(null);
      try {
        const data = await api(`/api/books/${encodeURIComponent(id)}`, {
          token: null,
        });
        if (cancelled) return;
        const b = data?.book || null;
        setBook(b);
        const firstAvail = (b?.formats || []).find((f) => f.availableCopies > 0);
        setSelectedFormat(firstAvail ? firstAvail.format : '');
        setQuantity(1);
      } catch (err) {
        if (cancelled) return;
        setError(err.message || 'Could not load book.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const formats = book?.formats || [];
  const availableFormats = formats.filter((f) => f.availableCopies > 0);
  const activeFmtObj = formats.find((f) => f.format === selectedFormat);
  const maxQty = activeFmtObj
    ? Math.min(5, Math.max(1, activeFmtObj.availableCopies))
    : 1;

  async function handleAdd(e) {
    e.preventDefault();
    if (!book || !selectedFormat || submitting) return;
    setSubmitting(true);
    setResult(null);
    try {
      await addItem(book._id, selectedFormat, quantity);
      setResult({ ok: true, message: 'ADDED.' });
    } catch (err) {
      setResult({ ok: false, message: err.message || 'Could not add to cart.' });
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
        <div style={{ marginBottom: 24 }}>
          <Link to="/books" className="box">
            ← Back to books
          </Link>
        </div>

        {loading && <p className="lbl form-muted">Loading book...</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && book && (
          <div className="book-detail-grid">
            <div className="book-detail-cover">
              {coverErr ? (
                <div
                  className="book-detail-fallback"
                  style={{ backgroundColor: `hsl(${spineHue(book._id || '')}, 42%, 30%)` }}
                >
                  {book.title}
                </div>
              ) : (
                <img
                  src={`${API_BASE_URL}/api/books/${book._id}/cover`}
                  alt={`${book.title} cover`}
                  onError={() => setCoverErr(true)}
                />
              )}
            </div>

            <div className="book-detail-info">
              <span className="lbl" style={{ color: 'var(--cobalt)' }}>
                {book.author}
              </span>
              <h1 className="plain-title" style={{ margin: 0 }}>
                {book.title}
              </h1>
              <span className="lbl form-muted">
                {book.category} / {formats.map((f) => f.format.toUpperCase()).join(' · ')}
              </span>

              <p className="detail-desc">{book.description}</p>
              <p className="detail-note">
                Rental fee {CURRENCY_LABEL} {book.rentalFee} per copy. Return within{' '}
                {RENTAL_DAYS} days of checkout.
              </p>

              <form className="detail-form" onSubmit={handleAdd}>
                <div className="detail-formats" role="group" aria-label="Format">
                  {formats.map((f) => {
                    const out = f.availableCopies <= 0;
                    const active = selectedFormat === f.format;
                    return (
                      <button
                        key={f.format}
                        type="button"
                        disabled={out}
                        className={`box detail-fmt-btn ${active ? 'is-selected' : ''} ${
                          out ? 'is-out' : ''
                        }`}
                        onClick={() => {
                          setSelectedFormat(f.format);
                          setQuantity((q) =>
                            Math.min(q, Math.min(5, Math.max(1, f.availableCopies)))
                          );
                        }}
                      >
                        {out
                          ? `${f.format} — OUT OF STOCK`
                          : `${f.format} (${f.availableCopies} left)`}
                      </button>
                    );
                  })}
                </div>

                <div className="detail-actions">
                  <div className="detail-stepper" aria-label="Quantity">
                    <button
                      type="button"
                      className="box"
                      disabled={quantity <= 1 || availableFormats.length === 0}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="lbl detail-qty">{quantity}</span>
                    <button
                      type="button"
                      className="box"
                      disabled={quantity >= maxQty || availableFormats.length === 0}
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="btn-primary detail-add-btn"
                    disabled={availableFormats.length === 0 || submitting}
                  >
                    {submitting ? 'ADDING...' : 'ADD TO RENTAL CART'}
                  </button>
                </div>

                {result && (
                  <p
                    className={`lbl detail-result ${
                      result.ok ? 'is-ok' : 'is-err'
                    }`}
                    role="status"
                  >
                    {result.message}{' '}
                    {result.ok && (
                      <Link to="/cart" className="form-link">
                        VIEW CART
                      </Link>
                    )}
                  </p>
                )}
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
