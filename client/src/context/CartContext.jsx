import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const GUEST_CART_KEY = 'guestCart';
const CartContext = createContext(null);

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalFee, setTotalFee] = useState(0);
  const [mergeSkipped, setMergeSkipped] = useState([]);

  const syncGuestSummary = useCallback((guestItems) => {
    setItems(guestItems);
    setTotalItems(guestItems.reduce((sum, it) => sum + (it.quantity || 0), 0));
    setTotalFee(0);
  }, []);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      syncGuestSummary(readGuestCart());
      return;
    }
    try {
      const data = await api('/api/cart');
      const cart = data?.cart || { items: [], totalItems: 0, totalFee: 0 };
      setItems(cart.items || []);
      setTotalItems(cart.totalItems || 0);
      setTotalFee(cart.totalFee || 0);
    } catch {
      // 401 is handled by api(); keep current state on transient errors
    }
  }, [isAuthenticated, syncGuestSummary]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    function onMerged(e) {
      const res = e.detail || {};
      const cart = res.cart || { items: [], totalItems: 0, totalFee: 0 };
      setItems(cart.items || []);
      setTotalItems(cart.totalItems || 0);
      setTotalFee(cart.totalFee || 0);
      setMergeSkipped(Array.isArray(res.skipped) ? res.skipped : []);
    }
    window.addEventListener('cart:merged', onMerged);
    return () => window.removeEventListener('cart:merged', onMerged);
  }, []);

  const clearMergeSkipped = useCallback(() => {
    setMergeSkipped([]);
  }, []);

  const addItem = useCallback(
    async (bookId, format, quantity = 1) => {
      if (isAuthenticated) {
        const data = await api('/api/cart/items', {
          method: 'POST',
          body: { bookId, format, quantity },
        });
        const cart = data?.cart || { items: [], totalItems: 0, totalFee: 0 };
        setItems(cart.items || []);
        setTotalItems(cart.totalItems || 0);
        setTotalFee(cart.totalFee || 0);
        return cart;
      }

      const current = readGuestCart();
      const idx = current.findIndex(
        (it) => it.bookId === bookId && it.format === format
      );
      if (idx >= 0) {
        current[idx] = {
          ...current[idx],
          quantity: Math.min(5, current[idx].quantity + quantity),
        };
      } else {
        current.push({ bookId, format, quantity: Math.min(5, Math.max(1, quantity)) });
      }
      writeGuestCart(current);
      syncGuestSummary(current);
      return { items: current };
    },
    [isAuthenticated, syncGuestSummary]
  );

  const updateItem = useCallback(
    async (bookId, format, quantity) => {
      if (isAuthenticated) {
        const data = await api('/api/cart/items', {
          method: 'PUT',
          body: { bookId, format, quantity },
        });
        const cart = data?.cart || { items: [], totalItems: 0, totalFee: 0 };
        setItems(cart.items || []);
        setTotalItems(cart.totalItems || 0);
        setTotalFee(cart.totalFee || 0);
        return cart;
      }

      const current = readGuestCart().map((it) =>
        it.bookId === bookId && it.format === format
          ? { ...it, quantity: Math.min(5, Math.max(1, quantity)) }
          : it
      );
      writeGuestCart(current);
      syncGuestSummary(current);
      return { items: current };
    },
    [isAuthenticated, syncGuestSummary]
  );

  const removeItem = useCallback(
    async (bookId, format) => {
      if (isAuthenticated) {
        const data = await api(
          `/api/cart/items/${encodeURIComponent(bookId)}/${encodeURIComponent(format)}`,
          { method: 'DELETE' }
        );
        const cart = data?.cart || { items: [], totalItems: 0, totalFee: 0 };
        setItems(cart.items || []);
        setTotalItems(cart.totalItems || 0);
        setTotalFee(cart.totalFee || 0);
        return cart;
      }

      const current = readGuestCart().filter(
        (it) => !(it.bookId === bookId && it.format === format)
      );
      writeGuestCart(current);
      syncGuestSummary(current);
      return { items: current };
    },
    [isAuthenticated, syncGuestSummary]
  );

  const clear = useCallback(async () => {
    if (isAuthenticated) {
      await api('/api/cart', { method: 'DELETE' });
      setItems([]);
      setTotalItems(0);
      setTotalFee(0);
      return;
    }
    localStorage.removeItem(GUEST_CART_KEY);
    syncGuestSummary([]);
  }, [isAuthenticated, syncGuestSummary]);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        totalFee,
        mergeSkipped,
        clearMergeSkipped,
        addItem,
        updateItem,
        removeItem,
        clear,
        refresh,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
