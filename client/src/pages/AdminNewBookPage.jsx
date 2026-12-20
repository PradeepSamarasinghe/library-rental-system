import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { LIBRARY_NAME, LIBRARY_TAG } from '../constants';

const CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const DEFAULT_FORMATS_JSON = JSON.stringify(
  [
    { format: 'Hardcover', availableCopies: 2 },
    { format: 'Paperback', availableCopies: 4 },
  ],
  null,
  2
);

export default function AdminNewBookPage() {
  const { user, logout } = useAuth();

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [rentalFee, setRentalFee] = useState('');
  const [formatsText, setFormatsText] = useState(DEFAULT_FORMATS_JSON);
  const [coverFile, setCoverFile] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdBook, setCreatedBook] = useState(null);

  if (user?.role !== 'admin') {
    return (
      <div className="plain-page">
        <header className="plain-topbar">
          <Link to="/" className="plain-brand">
            <span className="lbl">{LIBRARY_NAME}</span>
            <span className="plain-brand-line" aria-hidden="true" />
            <span className="lbl">{LIBRARY_TAG}</span>
          </Link>
        </header>
        <main className="plain-main">
          <h1 className="plain-title">Access denied</h1>
          <p className="form-muted">Admin privileges are required to view this page.</p>
          <Link to="/" className="box" style={{ marginTop: 12 }}>
            Back to home
          </Link>
        </main>
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setCreatedBook(null);

    try {
      JSON.parse(formatsText);
    } catch {
      setError('Formats must be valid JSON.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('author', author.trim());
    formData.append('description', description.trim());
    formData.append('category', category);
    formData.append('rentalFee', String(rentalFee));
    formData.append('formats', formatsText);
    if (coverFile) {
      formData.append('cover', coverFile);
    }

    setSubmitting(true);
    try {
      const data = await api('/api/books', {
        method: 'POST',
        body: formData,
      });
      setCreatedBook(data?.book || data);
      setTitle('');
      setAuthor('');
      setDescription('');
      setRentalFee('');
      setCoverFile(null);
    } catch (err) {
      setError(err.message || 'Could not create book.');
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
          <span className="lbl">{user?.name?.split(' ')[0] || 'Admin'}</span>
          <button type="button" className="box" onClick={logout}>
            Log out
          </button>
        </nav>
      </header>

      <main className="plain-main">
        <h1 className="plain-title">Add Book</h1>

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-field">
            <label htmlFor="book-title" className="lbl">
              Title
            </label>
            <input
              id="book-title"
              type="text"
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="book-author" className="lbl">
              Author
            </label>
            <input
              id="book-author"
              type="text"
              className="form-input"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="book-category" className="lbl">
              Category
            </label>
            <select
              id="book-category"
              className="form-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={submitting}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="book-fee" className="lbl">
              Rental Fee (LKR)
            </label>
            <input
              id="book-fee"
              type="number"
              min="0"
              className="form-input"
              value={rentalFee}
              onChange={(e) => setRentalFee(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="book-desc" className="lbl">
              Description
            </label>
            <textarea
              id="book-desc"
              className="form-input"
              style={{ height: 96, padding: 10 }}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="book-formats" className="lbl">
              Formats (JSON)
            </label>
            <textarea
              id="book-formats"
              className="form-input"
              style={{ height: 110, padding: 10, fontFamily: 'monospace', fontSize: 12 }}
              value={formatsText}
              onChange={(e) => setFormatsText(e.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="book-cover" className="lbl">
              Cover Image
            </label>
            <input
              id="book-cover"
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              disabled={submitting}
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {createdBook && (
            <p className="lbl" style={{ color: 'var(--cobalt)' }} role="status">
              Created "{createdBook.title}".{' '}
              <Link to="/books" className="form-link">
                View catalogue
              </Link>
            </p>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create book'}
          </button>
        </form>
      </main>
    </div>
  );
}
