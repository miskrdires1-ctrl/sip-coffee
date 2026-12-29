"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2 } from "lucide-react";
import { cartCount, cartSubtotal, makeCartKey, sanitizeCart, type CartInput, type CartItem } from "@/lib/cart";
import { getCopy, type Copy, type Lang } from "@/lib/i18n";

const STORAGE_KEY = "sip_cart_v1";

type CartContextValue = {
  lang: Lang;
  t: Copy;
  items: CartItem[];
  hydrated: boolean;
  count: number;
  subtotal: number;
  add: (input: CartInput) => void;
  remove: (key: string) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}

export function CartProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = useMemo(() => getCopy(lang), [lang]);
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(sanitizeCart(JSON.parse(raw)));
    } catch {
      /* corrupted storage is ignored */
    }
    setHydrated(true);
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage may be full or blocked */
    }
  }, [items, hydrated]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      try {
        setItems(e.newValue ? sanitizeCart(JSON.parse(e.newValue)) : []);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const add = useCallback(
    (input: CartInput) => {
      const key = makeCartKey(input);
      const qty = Math.min(99, Math.max(1, Math.round(input.quantity ?? 1)));
      const instructions = (input.instructions ?? "").trim().slice(0, 300);
      setItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) =>
            i.key === key
              ? {
                  ...i,
                  quantity: Math.min(99, i.quantity + qty),
                  instructions: instructions || i.instructions,
                }
              : i,
          );
        }
        return [...prev, { ...input, key, quantity: qty, instructions }];
      });
      showToast(t.cart.addedToast);
    },
    [showToast, t],
  );

  const remove = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setItems((prev) =>
      qty <= 0
        ? prev.filter((i) => i.key !== key)
        : prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(99, Math.round(qty)) } : i)),
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const value = useMemo<CartContextValue>(
    () => ({
      lang,
      t,
      items,
      hydrated,
      count: cartCount(items),
      subtotal: cartSubtotal(items),
      add,
      remove,
      setQty,
      clear,
      drawerOpen,
      openDrawer,
      closeDrawer,
    }),
    [lang, t, items, hydrated, add, remove, setQty, clear, drawerOpen, openDrawer, closeDrawer],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-3 rounded-full border border-forest-700/40 bg-forest-900 px-4 py-2.5 text-sm font-medium text-cream-50 shadow-xl animate-fade-up"
        >
          <CheckCircle2 size={16} className="text-gold-400" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => {
              setToast(null);
              setDrawerOpen(true);
            }}
            className="rounded-full bg-gold-400 px-3 py-1 text-xs font-semibold text-forest-950 hover:bg-gold-300"
          >
            {t.cart.viewCart}
          </button>
        </div>
      )}
    </CartContext.Provider>
  );
}
