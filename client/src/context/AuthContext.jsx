import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setUnauthorizedHandler } from '../api/client';

const AUTH_STORAGE_KEY = 'auth';
const GUEST_CART_KEY = 'guestCart';

const AuthContext = createContext(null);

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.user) {
      return { token: parsed.token, user: parsed.user };
    }
    return { token: null, user: null };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStoredAuth);
  const navigate = useNavigate();

  const saveAuth = useCallback((nextAuth) => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
    setAuth(nextAuth);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setAuth({ token: null, user: null });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      navigate('/login', { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout, navigate]);

  const mergeGuestCart = useCallback(async (token) => {
    try {
      const raw = localStorage.getItem(GUEST_CART_KEY);
      if (!raw) return;
      const guestItems = JSON.parse(raw);
      if (!Array.isArray(guestItems) || guestItems.length === 0) return;

      const res = await api('/api/cart/merge', {
        method: 'POST',
        body: { items: guestItems },
        token,
      });

      localStorage.removeItem(GUEST_CART_KEY);
      window.dispatchEvent(new CustomEvent('cart:merged', { detail: res }));
    } catch {
      // Keep guestCart in localStorage on failure so nothing is lost
    }
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        token: null,
      });
      saveAuth({ token: data.token, user: data.user });
      await mergeGuestCart(data.token);
      return data;
    },
    [saveAuth, mergeGuestCart]
  );

  const register = useCallback(
    async (name, email, password) => {
      const data = await api('/api/auth/register', {
        method: 'POST',
        body: { name, email, password },
        token: null,
      });
      saveAuth({ token: data.token, user: data.user });
      await mergeGuestCart(data.token);
      return data;
    },
    [saveAuth, mergeGuestCart]
  );

  return (
    <AuthContext.Provider
      value={{
        token: auth.token,
        user: auth.user,
        isAuthenticated: Boolean(auth.token && auth.user),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
