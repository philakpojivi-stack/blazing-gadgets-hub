'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, ImageIcon, Search, X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { getStorefrontCategoryGroups } from '@/lib/categories';
import type { Category } from '@/types';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  currencySymbol?: string;
  currencyCode?: string;
  categories?: Category[];
}

interface SearchProduct {
  id: string;
  title: string;
  slug: string;
  price: number;
  originalPrice: number | null;
  image: string | null;
  category: string | null;
  availability: string;
}

interface SearchCategory {
  id: string;
  name: string;
  slug: string;
}

const RECENT_KEY = 'bgh_recent_searches';

export function SearchModal({
  isOpen,
  onClose,
  currencySymbol = '₦',
  currencyCode = 'NGN',
  categories = [],
}: SearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchProduct[]>([]);
  const [matchedCategories, setMatchedCategories] = useState<SearchCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();
    try {
      const saved = localStorage.getItem(RECENT_KEY);
      if (saved) setRecent(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, [isOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (!q) {
      setResults([]);
      setMatchedCategories([]);
      setSearched(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        setResults(Array.isArray(data.products) ? data.products : []);
        setMatchedCategories(Array.isArray(data.categories) ? data.categories : []);
        setSearched(true);
      } catch {
        setResults([]);
        setMatchedCategories([]);
        setSearched(true);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, isOpen]);

  const saveRecent = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recent.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const goToSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    saveRecent(clean);
    onClose();
    router.push(`/products?q=${encodeURIComponent(clean)}`);
  };

  const topCategories = getStorefrontCategoryGroups(categories).slice(0, 6);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20 sm:pt-28">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-text-primary/45 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Search products"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-2xl bg-white rounded-2xl shadow-card-hover border border-border-subtle overflow-hidden max-h-[75vh] flex flex-col"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                goToSearch(query);
              }}
              className="flex items-center gap-3 px-5 py-4 border-b border-border-subtle"
            >
              <Search className="w-5 h-5 text-text-secondary shrink-0" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products, brands or categories..."
                className="flex-1 text-[15px] text-text-primary bg-transparent outline-none placeholder:text-text-secondary/70"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="p-1.5 rounded-lg text-text-secondary hover:bg-soft_lavender_grey cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            <div className="overflow-y-auto p-4">
              {!query.trim() && (
                <div className="space-y-5">
                  {recent.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary mb-2 px-1">
                        Recent searches
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {recent.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => setQuery(term)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-soft_lavender_grey text-[13px] text-text-primary hover:bg-royal_purple-soft cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5 text-text-secondary" />
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {topCategories.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary mb-2 px-1">
                        Browse categories
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {topCategories.map((cat) => (
                          <Link
                            key={cat.id}
                            href={`/products?category=${cat.slug}`}
                            onClick={onClose}
                            className="px-3 py-2.5 rounded-xl bg-soft_lavender_grey/70 text-[13px] font-medium text-text-primary hover:bg-royal_purple-soft hover:text-royal_purple transition-colors"
                          >
                            {cat.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-royal_purple-soft/60 p-4 flex items-center justify-between gap-4">
                    <p className="text-[13px] text-text-secondary">
                      Can&apos;t find what you need? Browse the full catalogue.
                    </p>
                    <Link
                      href="/products"
                      onClick={onClose}
                      className="shrink-0 text-[13px] font-semibold text-royal_purple hover:underline"
                    >
                      Shop all →
                    </Link>
                  </div>
                </div>
              )}

              {query.trim() && loading && !searched && (
                <div className="space-y-3 py-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-16 rounded-xl skeleton-shimmer" />
                  ))}
                </div>
              )}

              {query.trim() && searched && (
                <div className="space-y-4">
                  {matchedCategories.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {matchedCategories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/products?category=${cat.slug}`}
                          onClick={onClose}
                          className="px-3 py-1.5 rounded-full bg-royal_purple-soft text-royal_purple text-[12px] font-semibold hover:bg-royal_purple hover:text-white transition-colors"
                        >
                          Category: {cat.name}
                        </Link>
                      ))}
                    </div>
                  )}

                  {results.length === 0 ? (
                    <div className="py-6 text-center space-y-4">
                      <div className="w-12 h-12 rounded-full bg-soft_lavender_grey flex items-center justify-center mx-auto">
                        <Search className="w-5 h-5 text-text-secondary" />
                      </div>
                      <div>
                        <p className="font-display font-bold text-[16px]">
                          No results for &ldquo;{query.trim()}&rdquo;
                        </p>
                        <p className="text-[13px] text-text-secondary mt-1">
                          Try a different keyword, or explore these recommendations.
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        {topCategories.slice(0, 4).map((cat) => (
                          <Link
                            key={cat.id}
                            href={`/products?category=${cat.slug}`}
                            onClick={onClose}
                            className="px-3 py-1.5 rounded-full bg-soft_lavender_grey text-[12px] font-medium hover:bg-royal_purple-soft"
                          >
                            {cat.name}
                          </Link>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => goToSearch(query)}
                        className="text-[13px] font-semibold text-royal_purple hover:underline cursor-pointer"
                      >
                        Search full catalogue for &ldquo;{query.trim()}&rdquo; →
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {results.map((p) => (
                        <Link
                          key={p.id}
                          href={`/products/${p.slug}`}
                          onClick={() => {
                            saveRecent(query);
                            onClose();
                          }}
                          className="flex items-center gap-3 p-2 rounded-xl hover:bg-soft_lavender_grey transition-colors"
                        >
                          <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-soft_lavender_grey shrink-0 flex items-center justify-center">
                            {p.image ? (
                              <Image src={p.image} alt={p.title} fill sizes="56px" className="object-cover" />
                            ) : (
                              <ImageIcon className="w-5 h-5 text-text-secondary/50" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[14px] font-semibold text-text-primary line-clamp-1">{p.title}</p>
                            <p className="text-[12px] text-text-secondary">{p.category || 'Product'}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[14px] font-bold">{formatCurrency(p.price, currencySymbol, currencyCode)}</p>
                            {p.originalPrice && (
                              <p className="text-[11px] text-text-secondary line-through">
                                {formatCurrency(p.originalPrice, currencySymbol, currencyCode)}
                              </p>
                            )}
                          </div>
                        </Link>
                      ))}
                      <button
                        type="button"
                        onClick={() => goToSearch(query)}
                        className="w-full text-center py-2.5 text-[13px] font-semibold text-royal_purple hover:underline cursor-pointer"
                      >
                        View all results for &ldquo;{query.trim()}&rdquo; →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
