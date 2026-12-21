'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion, useAnimation } from 'framer-motion';
import type { CartItem } from '@/types';

interface FlyingGhost {
  id: string;
  image: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, 'id'>, sourceElement?: HTMLElement | null) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  subtotal: number;
  itemCount: number;
  cartIconRef: React.RefObject<HTMLButtonElement>;
  cartBadgeControls: ReturnType<typeof useAnimation>;
  showPlusOne: boolean;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);
const STORAGE_KEY = 'bgh_cart_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [ghost, setGhost] = useState<FlyingGhost | null>(null);
  const [showPlusOne, setShowPlusOne] = useState(false);

  const cartIconRef = useRef<HTMLButtonElement>(null);
  const cartBadgeControls = useAnimation();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setItems(JSON.parse(saved));
    } catch {
      // ignore invalid JSON
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items, hydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const triggerCartBounce = useCallback(async () => {
    setShowPlusOne(true);
    await cartBadgeControls.start({
      scale: [1, 1.3, 1],
      transition: { type: 'spring', stiffness: 400, damping: 15 },
    });
    setTimeout(() => setShowPlusOne(false), 900);
  }, [cartBadgeControls]);

  const addItem = useCallback(
    (newItem: Omit<CartItem, 'id'>, sourceElement?: HTMLElement | null) => {
      const compositeId = newItem.variantId
        ? `${newItem.productId}__${newItem.variantId}`
        : newItem.productId;

      setItems((prev) => {
        const existing = prev.find((i) => i.id === compositeId);
        if (existing) {
          return prev.map((i) =>
            i.id === compositeId
              ? { ...i, quantity: Math.min(i.maxStock || 99, i.quantity + newItem.quantity) }
              : i
          );
        }
        return [...prev, { ...newItem, id: compositeId }];
      });

      // Flying ghost image animation
      if (sourceElement && cartIconRef.current && typeof window !== 'undefined') {
        const srcRect = sourceElement.getBoundingClientRect();
        const dstRect = cartIconRef.current.getBoundingClientRect();
        const ghostId = `${Date.now()}`;
        setGhost({
          id: ghostId,
          image: newItem.image,
          startX: srcRect.left + srcRect.width / 2 - 40,
          startY: srcRect.top + srcRect.height / 2 - 40,
          endX: dstRect.left + dstRect.width / 2 - 12,
          endY: dstRect.top + dstRect.height / 2 - 12,
        });
        setTimeout(() => {
          setGhost(null);
          triggerCartBounce();
        }, 620);
      } else {
        triggerCartBounce();
      }
    },
    [triggerCartBounce]
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.min(item.maxStock || 99, quantity) }
          : item
      )
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        openCart,
        closeCart,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        subtotal,
        itemCount,
        cartIconRef,
        cartBadgeControls,
        showPlusOne,
      }}
    >
      {children}
      {/* Flying Ghost Image Overlay */}
      <AnimatePresence>
        {ghost && (
          <motion.div
            key={ghost.id}
            initial={{
              position: 'fixed',
              left: ghost.startX,
              top: ghost.startY,
              width: 80,
              height: 80,
              scale: 1,
              rotate: 0,
              opacity: 0.95,
              zIndex: 9999,
              pointerEvents: 'none',
            }}
            animate={{
              left: [ghost.startX, (ghost.startX + ghost.endX) / 2, ghost.endX],
              top: [ghost.startY, Math.min(ghost.startY, ghost.endY) - 90, ghost.endY],
              scale: [1, 0.65, 0.2],
              rotate: [0, 6, 10],
              opacity: [0.95, 0.9, 0],
            }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-lg overflow-hidden shadow-lg border border-black/10 bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ghost.image} alt="" className="w-full h-full object-cover" />
          </motion.div>
        )}
      </AnimatePresence>
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
