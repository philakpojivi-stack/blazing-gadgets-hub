'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw, ShoppingBag } from 'lucide-react';

/**
 * Global error boundary for the storefront — catches render/data errors so a
 * broken page still gives the shopper a clear way out instead of a dead screen.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[storefront error]', error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background px-5 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-white p-7 text-center shadow-card">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-warning">
          <AlertTriangle className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-display text-[22px] font-extrabold text-text-primary">
          Something went wrong on this page
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-text-secondary">
          Your cart and account are safe. Try again, or head back to the store to keep shopping.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-royal_purple px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-royal_purple/90 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-white px-5 text-[13.5px] font-semibold text-text-primary transition-colors hover:border-royal_purple/40"
          >
            <Home className="h-4 w-4" />
            Go to homepage
          </Link>
        </div>

        <Link
          href="/products"
          className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-royal_purple hover:underline"
        >
          <ShoppingBag className="h-4 w-4" />
          Browse all products
        </Link>
      </div>
    </div>
  );
}
