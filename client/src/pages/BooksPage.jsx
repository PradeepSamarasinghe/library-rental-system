import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  API_BASE_URL,
  CURRENCY_LABEL,
  LIBRARY_NAME,
  LIBRARY_TAG,
} from '../constants';

const CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const FORMATS = ['Hardcover', 'Paperback', 'E-Book'];
const PAGE_LIMIT = 10;

function spineHue(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 360;
}

function BookThumb({ book }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const hue = spineHue(book._id || book.title || '');
    return (
      <div
        className="book-thumb book-thumb--fallback"
        style={{ backgroundColor: `hsl(${hue}, 42%, 30%)` }}
        aria-hidden="true"
      >
        <span className="book-thumb-fallback-title">{book.title}</span>
      </div>
    );
  }

  return (
    <img
      src={`${API_BASE_URL}/api/books/${book._id}/cover`}
      alt={`${book.title} cover`}
      className="book-thumb"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function BooksPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const format = searchParams.get('format') || '';
  const available = searchParams.get('available') === 'true';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [books, setBooks] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    async function loadBooks() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        if (category) params.set('category', category);
        if (format) params.set('format', format);
        params.set('available', available ? 'true' : 'all');
        params.set('page', String(page));
        params.set('limit', String(PAGE_LIMIT));

        const data = await api(`/api/books?${params.toString()}`, { token: null });
        if (cancelled) return;
        setBooks(data.books || []);
        setTotalPages(Math.max(1, data.totalPages || 1));
        setTotal(data.total || 0);
      } catch (err) {
        if (cancelled) return;
        setError(err.message || 'Could not load books.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadBooks();
    return () => {
      cancelled = true;
    };
  }, [search, category, format, available, page]);

  function updateQuery(updates) {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === '' || val === false || val === null || val === undefined) {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    });
    setSearchParams(next);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateQuery({ search: searchInput.trim(), page: 1 });
  }

  function handleReset() {
    setSearchInput('');
    setSearchParams({});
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
          <h1 className="plain-title">Books</h1>
          {!loading && !error && (
            <span className="lbl form-muted">{total} titles</span>
          )}
        </div>

        <form className="catalogue-filters" onSubmit={handleSearchSubmit}>
          <div className="form-field catalogue-search">
            <label htmlFor="books-search" className="lbl">
              Search
            </label>
            <div className="catalogue-search-row">
              <input
                id="books-search"
                type="search"
                className="form-input"
                placeholder="Title or author"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <button type="submit" className="btn-primary">
                Search
              </button>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="books-category" className="lbl">
              Category
            </label>
            <select
              id="books-category"
              className="form-input"
              value={category}
              onChange={(e) => updateQuery({ category: e.target.value, page: 1 })}
            >
              <option value="">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="books-format" className="lbl">
              Format
            </label>
            <select
              id="books-format"
              className="form-input"
              value={format}
              onChange={(e) => updateQuery({ format: e.target.value, page: 1 })}
            >
              <option value="">All formats</option>
              {FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt}
                </option>
              ))}
            </select>
          </div>

          <label className="catalogue-checkbox">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) =>
                updateQuery({ available: e.target.checked ? 'true' : '', page: 1 })
              }
            />
            <span className="lbl">Available only</span>
          </label>

          {(search || category || format || available) && (
            <button type="button" className="box" onClick={handleReset}>
              Clear
            </button>
          )}
        </form>

        {loading && <p className="lbl form-muted">Loading books...</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && books.length === 0 && (
          <p className="form-muted">No books match your filters.</p>
        )}

        {!loading && !error && books.length > 0 && (
          <>
            <ul className="catalogue-grid">
              {books.map((book) => (
                <li key={book._id} className="catalogue-card">
                  <Link to={`/books/${book._id}`} className="catalogue-card-link">
                    <BookThumb book={book} />
                  </Link>
                  <div className="catalogue-card-body">
                    <span className="lbl form-muted">{book.category}</span>
                    <Link to={`/books/${book._id}`} className="catalogue-card-title">
                      {book.title}
                    </Link>
                    <p className="catalogue-card-author">{book.author}</p>
                    <p className="catalogue-card-meta">
                      {CURRENCY_LABEL} {book.rentalFee}
                    </p>
                    <div className="catalogue-formats">
                      {(book.formats || []).map((f) => (
                        <span
                          key={f.format}
                          className={`box ${f.availableCopies === 0 ? 'is-empty' : ''}`}
                        >
                          {f.format} ({f.availableCopies})
                        </span>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <nav className="catalogue-pagination" aria-label="Pagination">
              <button
                type="button"
                className="box"
                disabled={page <= 1}
                onClick={() => updateQuery({ page: page - 1 })}
              >
                Previous
              </button>
              <span className="lbl">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="box"
                disabled={page >= totalPages}
                onClick={() => updateQuery({ page: page + 1 })}
              >
                Next
              </button>
            </nav>
          </>
        )}
      </main>
    </div>
  );
}
