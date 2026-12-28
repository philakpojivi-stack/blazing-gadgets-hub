'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, RefreshCcw, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { OrderContent } from '@/lib/storefront-content';

interface VerifyPaymentButtonProps {
  orderNumber: string;
  token: string;
  provider: string;
  content: OrderContent;
}

export function VerifyPaymentButton({ orderNumber, token, provider, content }: VerifyPaymentButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not verify payment.');
      } else if (
        data.status === 'paid' ||
        data.status === 'already_paid' ||
        data.status === 'upfront_paid'
      ) {
        setMessage(
          data.status === 'upfront_paid'
            ? data.message || 'Delivery fee confirmed. The balance is due on delivery.'
            : content.verifyConfirmedMessage
        );
        router.refresh();
      } else {
        setMessage(
          data.message ||
            `${content.verifyPendingMessage} (${provider === 'paystack' ? 'Paystack' : 'Flutterwave'})`
        );
      }
    } catch {
      setError('Could not verify payment right now. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <Button variant="primary" onClick={handleVerify} disabled={loading}>
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCcw className="w-4 h-4" />}
        {loading ? content.verifyChecking : content.verifyButton}
      </Button>
      {message && (
        <p role="status" className="text-[13px] text-text-secondary leading-relaxed">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-[13px] text-destructive font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

interface BankTransferFormProps {
  orderNumber: string;
  token: string;
  content: OrderContent;
}

export function BankTransferForm({ orderNumber, token, content }: BankTransferFormProps) {
  const router = useRouter();
  const [payerName, setPayerName] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders/bank-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber,
          token,
          payerName,
          transferReference,
          proofUrl,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit transfer details.');
      } else {
        setSubmitted(true);
        router.refresh();
      }
    } catch {
      setError('Could not submit transfer details. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-[13px] text-emerald-900 leading-relaxed">
          <p className="font-semibold">{content.bankReceivedTitle}</p>
          <p>
            {content.bankReceivedBody}{' '}
            <span className="font-semibold">{orderNumber}</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <p className="text-[13px] font-semibold text-text-primary">{content.bankFormTitle}</p>
      <div>
        <label htmlFor="bt-payer" className="block text-[12px] font-medium text-text-primary mb-1">
          {content.bankPayerLabel}
        </label>
        <input
          id="bt-payer"
          type="text"
          value={payerName}
          onChange={(e) => setPayerName(e.target.value)}
          maxLength={120}
          placeholder={content.bankPayerPlaceholder}
          className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px] focus:outline-none focus:border-royal_purple"
        />
      </div>
      <div>
        <label htmlFor="bt-ref" className="block text-[12px] font-medium text-text-primary mb-1">
          {content.bankRefLabel} <span className="text-destructive">*</span>
        </label>
        <input
          id="bt-ref"
          type="text"
          required
          minLength={3}
          value={transferReference}
          onChange={(e) => setTransferReference(e.target.value)}
          maxLength={160}
          placeholder={content.bankRefPlaceholder}
          className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px] focus:outline-none focus:border-royal_purple"
        />
      </div>
      <div>
        <label htmlFor="bt-proof" className="block text-[12px] font-medium text-text-primary mb-1">
          {content.bankProofLabel}
        </label>
        <input
          id="bt-proof"
          type="url"
          value={proofUrl}
          onChange={(e) => setProofUrl(e.target.value)}
          maxLength={500}
          placeholder={content.bankProofPlaceholder}
          className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px] focus:outline-none focus:border-royal_purple"
        />
        <p className="text-[11px] text-text-secondary mt-1">{content.bankProofNote}</p>
      </div>
      <div>
        <label htmlFor="bt-note" className="block text-[12px] font-medium text-text-primary mb-1">
          {content.bankNoteLabel}
        </label>
        <textarea
          id="bt-note"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={content.bankNotePlaceholder}
          className="w-full px-3 py-2 rounded-lg border border-border-subtle text-[13px] focus:outline-none focus:border-royal_purple"
        />
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-destructive font-medium">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" isLoading={submitting}>
        <Send className="w-4 h-4" /> {content.bankSubmitLabel}
      </Button>
    </form>
  );
}
