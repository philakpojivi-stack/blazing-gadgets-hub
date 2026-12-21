import React from 'react';
import Link from 'next/link';
import { Compass, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center py-16">
      <div className="w-16 h-16 rounded-2xl bg-royal_purple-soft text-royal_purple flex items-center justify-center mb-6">
        <Compass className="w-8 h-8" />
      </div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-2">
        404 — Page Not Found
      </p>
      <h1 className="font-display font-extrabold text-[32px] sm:text-[44px] tracking-tight text-text-primary mb-3">
        We couldn&apos;t find that page
      </h1>
      <p className="text-[15px] text-text-secondary max-w-md mb-8 leading-relaxed">
        The page or product you are looking for may have moved, sold out, or is no longer available.
        Try browsing our shop or heading back home.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 h-12 px-6 rounded-xl bg-royal_purple hover:bg-royal_purple-hover text-white text-[14px] font-semibold transition-colors"
        >
          <Home className="w-4 h-4" />
          Back to Home
        </Link>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 h-12 px-6 rounded-xl border border-border-subtle bg-white text-text-primary hover:border-royal_purple/40 text-[14px] font-semibold transition-colors"
        >
          Browse Products
        </Link>
      </div>
    </div>
  );
}
