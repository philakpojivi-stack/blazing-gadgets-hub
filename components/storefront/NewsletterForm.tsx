'use client';

import React, { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

interface NewsletterFormProps {
  placeholder: string;
  buttonText: string;
  consentLabel: string;
  successText: string;
}

export function NewsletterForm({
  placeholder,
  buttonText,
  consentLabel,
  successText,
}: NewsletterFormProps) {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!consent) {
      setError('Please tick the consent box to subscribe.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), consent, honeypot, source: 'homepage' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not subscribe. Please try again.');
      } else {
        setSuccess(successText);
        setEmail('');
        setConsent(false);
      }
    } catch {
      setError('Could not subscribe. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-white/80 border border-royal_purple/15 p-5 text-left max-w-xl mx-auto lg:mx-0">
        <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" />
        <p
          data-bg-field="newsletter.successText"
          className="text-[14px] text-text-primary font-medium"
        >
          {success}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl mx-auto lg:mx-0 space-y-4 text-left">
      <div className="flex flex-col sm:flex-row gap-3">
        <label className="sr-only" htmlFor="newsletter-email">
          Email address
        </label>
        <input
          id="newsletter-email"
          data-bg-field="newsletter.placeholder"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={placeholder}
          autoComplete="email"
          className="flex-1 h-12 px-4 rounded-xl border border-royal_purple/20 bg-white text-[15px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
        />
        <input
          type="text"
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />
        <button
          type="submit"
          disabled={loading}
          data-bg-field="newsletter.buttonText"
          className="h-12 px-6 rounded-xl bg-royal_purple hover:bg-royal_purple-hover text-white text-[15px] font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {buttonText}
        </button>
      </div>
      <label
        data-bg-field="newsletter.consentLabel"
        className="flex items-start gap-2.5 text-[13px] text-text-secondary leading-snug cursor-pointer"
      >
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 w-4 h-4 rounded border-royal_purple/40 text-royal_purple focus:ring-royal_purple cursor-pointer"
        />
        <span>{consentLabel}</span>
      </label>
      {error && (
        <p role="alert" className="text-[13px] text-destructive font-medium">
          {error}
        </p>
      )}
    </form>
  );
}
