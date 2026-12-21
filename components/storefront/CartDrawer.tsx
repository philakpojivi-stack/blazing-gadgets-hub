'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingCart, Trash2, X, ImageIcon } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';

interface CartDrawerProps {
  currencySymbol?: string;
  currencyCode?: string;
}

export function CartDrawer({ currencySymbol = '₦', currencyCode = 'NGN' }: CartDrawerProps) {
  const { items, isOpen, closeCart, removeItem, updateQuantity, subtotal, itemCount } = useCart();

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeCart}
            className="fixed inset-0 bg-text-primary/40 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: [0.25, 0.1, 0.25, 1] }}
            className="relative z-10 h-full w-full max-w-md bg-white shadow-2xl flex flex-col"
            aria-label="Shopping cart"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
              <h2 className="font-display text-[18px] font-bold text-text-primary">
                Your Cart {itemCount > 0 && <span className="text-text-secondary font-medium">({itemCount})</span>}
              </h2>
              <button
                type="button"
                onClick={closeCart}
                aria-label="Close cart"
                className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-soft_lavender_grey cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
                <div className="w-16 h-16 rounded-full bg-soft_lavender_grey flex items-center justify-center mb-4">
                  <ShoppingCart className="w-7 h-7 text-royal_purple" />
                </div>
                <h3 className="font-display text-[19px] font-bold mb-2">Your cart is empty</h3>
                <p className="text-[14px] text-text-secondary mb-6">
                  Discover practical gadgets for everyday life.
                </p>
                <Link href="/products" onClick={closeCart}>
                  <Button variant="primary">Start Shopping</Button>
                </Link>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                  {items.map((item) => (
                    <div key={item.id} className="flex gap-3.5">
                      <Link
                        href={`/products/${item.slug}`}
                        onClick={closeCart}
                        className="relative w-20 h-20 rounded-xl overflow-hidden bg-soft_lavender_grey shrink-0 flex items-center justify-center"
                      >
                        {item.image ? (
                          <Image src={item.image} alt={item.title} fill sizes="80px" className="object-cover" />
                        ) : (
                          <ImageIcon className="w-6 h-6 text-text-secondary/50" />
                        )}
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/products/${item.slug}`}
                            onClick={closeCart}
                            className="text-[14px] font-semibold text-text-primary hover:text-royal_purple line-clamp-2"
                          >
                            {item.title}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="p-1 text-text-secondary hover:text-destructive cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        {item.variantLabel && (
                          <p className="text-[12px] text-text-secondary mt-0.5">{item.variantLabel}</p>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <div className="inline-flex items-center border border-border-subtle rounded-lg">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-[13px] font-semibold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              aria-label="Increase quantity"
                              className="w-8 h-8 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-[14px] font-bold">
                            {formatCurrency(item.price * item.quantity, currencySymbol, currencyCode)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-border-subtle px-5 py-4 space-y-3 bg-white">
                  <div className="flex items-center justify-between text-[15px]">
                    <span className="text-text-secondary">Subtotal</span>
                    <span className="font-bold">{formatCurrency(subtotal, currencySymbol, currencyCode)}</span>
                  </div>
                  <p className="text-[12px] text-text-secondary">
                    Delivery is calculated at checkout based on your location.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <Link href="/cart" onClick={closeCart}>
                      <Button variant="outline" className="w-full">View Cart</Button>
                    </Link>
                    <Link href="/checkout" onClick={closeCart}>
                      <Button variant="primary" className="w-full">Checkout</Button>
                    </Link>
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
