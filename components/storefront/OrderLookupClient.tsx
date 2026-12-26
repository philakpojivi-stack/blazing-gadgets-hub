'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { OrderContent } from '@/lib/storefront-content';

export function OrderLookupClient({ content }: { content: OrderContent }) {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: orderNumber.trim(), email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || content.lookupNotFoundError);
        setLoading(false);
        return;
      }
      router.push(
        `/order-confirmation/${encodeURIComponent(data.orderNumber)}?token=${encodeURIComponent(
          data.publicToken
        )}`
      );
    } catch {
      setError('Could not look up your order right now. Please try again.');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 sm:p-8 space-y-4">
      <Input
        label={content.lookupOrderLabel}
        data-bg-field="lookupOrderLabel"
        required
        placeholder={content.lookupOrderPlaceholder}
        value={orderNumber}
        onChange={(e) => setOrderNumber(e.target.value)}
        autoComplete="off"
      />
      <Input
        label={content.lookupEmailLabel}
        data-bg-field="lookupEmailLabel"
        type="email"
        required
        placeholder={content.lookupEmailPlaceholder}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
      />
      {error && (
        <p role="alert" className="text-[13px] text-destructive font-medium">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading} data-bg-field="lookupButton">
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
        {loading ? content.lookupLoading : content.lookupButton}
      </Button>
      <p data-bg-field="lookupPrivacyNote" className="text-[12px] text-text-secondary leading-relaxed">{content.lookupPrivacyNote}</p>
    </form>
  );
}
