import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { ensureStoreExists } from '../lib/posService';
import type { CartItem, Client, Invoice, Product, StoreConfig } from '../types/pos';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface PosContextValue {
  user: User | null;
  authReady: boolean;
  storeReady: boolean;
  store: StoreConfig | null;
  products: Product[];
  clients: Client[];
  invoices: Invoice[];
  cart: CartItem[];
  selectedClientId: string;
  setSelectedClientId: (clientId: string) => void;
  addToCart: (product: Product, qty?: number) => { ok: boolean; reason?: string };
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: number) => void;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [storeReady, setStoreReady] = useState(false);
  const [store, setStore] = useState<StoreConfig | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setStore(null);
        setStoreReady(false);
        setProducts([]);
        setClients([]);
        setInvoices([]);
        setCart([]);
        setSelectedClientId('');
        return;
      }
      try {
        const cfg = await ensureStoreExists(nextUser.uid);
        setStore(cfg);
        setStoreReady(true);
      } catch (err) {
        console.error('Error initializing store:', err);
        setStoreReady(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  // Live store config subscription
  useEffect(() => {
    if (!authReady || !uid || !storeReady) return;
    const path = `stores/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'stores', uid),
      (snap) => {
        if (snap.exists()) {
          setStore(snap.data() as StoreConfig);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      },
    );
    return unsub;
  }, [authReady, uid, storeReady]);

  // Live products subscription
  useEffect(() => {
    if (!authReady || !uid || !storeReady) return;
    const path = `stores/${uid}/products`;
    const q = query(collection(db, 'stores', uid, 'products'), where('ownerId', '==', uid), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setProducts(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [authReady, uid, storeReady]);

  // Live clients subscription
  useEffect(() => {
    if (!authReady || !uid || !storeReady) return;
    const path = `stores/${uid}/clients`;
    const q = query(collection(db, 'stores', uid, 'clients'), where('ownerId', '==', uid), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Client, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setClients(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [authReady, uid, storeReady]);

  // Live invoices subscription
  useEffect(() => {
    if (!authReady || !uid || !storeReady) return;
    const path = `stores/${uid}/invoices`;
    const q = query(collection(db, 'stores', uid, 'invoices'), where('ownerId', '==', uid), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setInvoices(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [authReady, uid, storeReady]);

  // Keep cart products synchronized with live inventory prices/stock
  useEffect(() => {
    if (products.length === 0) return;
    setCart((prev) =>
      prev
        .map((item) => {
          const fresh = products.find((p) => p.id === item.product.id);
          if (!fresh || fresh.stock <= 0) return null;
          return {
            product: fresh,
            quantity: Math.min(item.quantity, fresh.stock),
          };
        })
        .filter((x): x is CartItem => x !== null),
    );
  }, [products]);

  const addToCart = useCallback(
    (product: Product, qty = 1): { ok: boolean; reason?: string } => {
      if (product.stock <= 0) {
        return { ok: false, reason: `${product.name} está agotado.` };
      }
      let exceeded = false;
      setCart((prev) => {
        const existing = prev.find((i) => i.product.id === product.id);
        if (existing) {
          const nextQty = existing.quantity + qty;
          if (nextQty > product.stock) {
            exceeded = true;
            return prev;
          }
          return prev.map((i) =>
            i.product.id === product.id ? { ...i, product, quantity: Number(nextQty.toFixed(2)) } : i,
          );
        }
        if (qty > product.stock) {
          exceeded = true;
          return prev;
        }
        return [...prev, { product, quantity: Number(qty.toFixed(2)) }];
      });
      if (exceeded) {
        return { ok: false, reason: `Stock insuficiente para ${product.name} (disponible: ${product.stock}).` };
      }
      return { ok: true };
    },
    [],
  );

  const updateCartQty = useCallback((productId: string, qty: number) => {
    if (!Number.isFinite(qty) || qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) => {
        if (i.product.id !== productId) return i;
        const clamped = Math.min(qty, i.product.stock);
        return { ...i, quantity: Number(clamped.toFixed(2)) };
      }),
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setSelectedClientId('');
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión.';
      notify('error', msg);
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const value = useMemo<PosContextValue>(
    () => ({
      user,
      authReady,
      storeReady,
      store,
      products,
      clients,
      invoices,
      cart,
      selectedClientId,
      setSelectedClientId,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      signInWithGoogle,
      signOutUser,
      toasts,
      notify,
      dismissToast,
    }),
    [
      user,
      authReady,
      storeReady,
      store,
      products,
      clients,
      invoices,
      cart,
      selectedClientId,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      signInWithGoogle,
      signOutUser,
      toasts,
      notify,
      dismissToast,
    ],
  );

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePos() {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used within PosProvider');
  return ctx;
}
