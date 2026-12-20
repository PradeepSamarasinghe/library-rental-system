import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import BooksPage from './pages/BooksPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import AdminNewBookPage from './pages/AdminNewBookPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import { LIBRARY_NAME, LIBRARY_TAG } from './constants';

function Stage1HomePlaceholder() {
  const { isAuthenticated, user, logout } = useAuth();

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
      <main className="plain-main">
        <h1 className="plain-title">{LIBRARY_NAME}</h1>
        <p className="form-muted">
          Stage 1 scaffold is ready. Use the navigation above to test login, registration, and
          protected routes.
        </p>
      </main>
    </div>
  );
}

function ProtectedOrdersPlaceholder() {
  const { user, logout } = useAuth();
  return (
    <div className="plain-page">
      <header className="plain-topbar">
        <Link to="/" className="plain-brand">
          <span className="lbl">{LIBRARY_NAME}</span>
          <span className="plain-brand-line" aria-hidden="true" />
          <span className="lbl">{LIBRARY_TAG}</span>
        </Link>
        <nav className="plain-nav" aria-label="Primary">
          <Link to="/" className="lbl">
            Home
          </Link>
          <button type="button" className="box" onClick={logout}>
            Log out
          </button>
        </nav>
      </header>
      <main className="plain-main">
        <h1 className="plain-title">My Orders</h1>
        <p className="form-muted">Signed in as {user?.email}.</p>
      </main>
    </div>
  );
}


export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <div className="paper-grain" aria-hidden="true" />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/books" element={<BooksPage />} />

            <Route path="/cart" element={<CartPage />} />
            <Route
              path="/checkout"
              element={
                <ProtectedRoute>
                  <CheckoutPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute>
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/books/new"
              element={
                <ProtectedRoute>
                  <AdminNewBookPage />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="*"
              element={
                <div className="plain-page">
                  <main className="plain-main">
                    <h1 className="plain-title">Page not found</h1>
                    <p className="form-muted">The page you requested does not exist.</p>
                    <Link to="/" className="box" style={{ marginTop: 12 }}>
                      Back to home
                    </Link>
                  </main>
                </div>
              }
            />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
