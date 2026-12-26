'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { SiteSettings } from '@/types';
import type { ContactContent } from '@/lib/storefront-content';
import { buildWhatsAppUrl } from '@/lib/utils';

interface ContactClientProps {
  settings: SiteSettings;
  content: ContactContent;
}

export function ContactClient({ settings, content }: ContactClientProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whatsappUrl = buildWhatsAppUrl(
    settings,
    `Hello ${settings.site_name}, I would like to make an enquiry.`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message, honeypot }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send message. Please try again.');
      } else {
        setSent(true);
      }
    } catch {
      setError('Could not send message. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p
              data-bg-field="eyebrow"
              className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-2"
            >
              {content.eyebrow}
            </p>
            <h1
              data-bg-field="title"
              className="font-display font-extrabold text-[32px] sm:text-[42px] leading-[1.1] tracking-tight text-text-primary mb-3"
            >
              {content.title}
            </h1>
            <p
              data-bg-field="intro"
              className="text-[15px] text-text-secondary leading-relaxed whitespace-pre-line"
            >
              {content.intro}
            </p>
          </div>

          <div className="space-y-3">
            {settings.contact_phone && (
              <a
                href={`tel:${settings.contact_phone}`}
                className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-white p-4 hover:border-royal_purple/30 transition-colors"
              >
                <span className="w-10 h-10 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center shrink-0">
                  <Phone className="w-[18px] h-[18px]" />
                </span>
                <span>
                  <span
                    data-bg-field="phoneCardLabel"
                    className="block text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    {content.phoneCardLabel}
                  </span>
                  <span className="block text-[15px] font-semibold text-text-primary mt-0.5">
                    {settings.contact_phone}
                  </span>
                </span>
              </a>
            )}

            {settings.whatsapp_number && whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-white p-4 hover:border-royal_purple/30 transition-colors"
              >
                <span className="w-10 h-10 rounded-xl bg-[#E8F7EE] text-[#178A45] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-[18px] h-[18px]" />
                </span>
                <span>
                  <span
                    data-bg-field="whatsappCardLabel"
                    className="block text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    {content.whatsappCardLabel}
                  </span>
                  <span className="block text-[15px] font-semibold text-text-primary mt-0.5">
                    {settings.whatsapp_number}
                  </span>
                </span>
              </a>
            )}

            {settings.contact_email && (
              <a
                href={`mailto:${settings.contact_email}`}
                className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-white p-4 hover:border-royal_purple/30 transition-colors"
              >
                <span className="w-10 h-10 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center shrink-0">
                  <Mail className="w-[18px] h-[18px]" />
                </span>
                <span className="min-w-0">
                  <span
                    data-bg-field="emailCardLabel"
                    className="block text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    {content.emailCardLabel}
                  </span>
                  <span className="block text-[15px] font-semibold text-text-primary mt-0.5 break-all">
                    {settings.contact_email}
                  </span>
                </span>
              </a>
            )}

            {settings.business_address && (
              <div className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-white p-4">
                <span className="w-10 h-10 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center shrink-0">
                  <MapPin className="w-[18px] h-[18px]" />
                </span>
                <span>
                  <span
                    data-bg-field="addressCardLabel"
                    className="block text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    {content.addressCardLabel}
                  </span>
                  <span className="block text-[15px] text-text-primary mt-0.5">
                    {settings.business_address}
                  </span>
                  {settings.business_hours && (
                    <span className="block text-[13px] text-text-secondary mt-0.5">
                      {settings.business_hours}
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 sm:p-8">
            {sent ? (
              <div className="py-12 text-center space-y-3">
                <CheckCircle2 className="w-11 h-11 text-success mx-auto" />
                <h2
                  data-bg-field="successTitle"
                  className="font-display font-extrabold text-[24px] text-text-primary"
                >
                  {content.successTitle}
                </h2>
                <p
                  data-bg-field="successBody"
                  className="text-[15px] text-text-secondary max-w-md mx-auto"
                >
                  {content.successBody}
                </p>
                <Link
                  href="/products"
                  data-bg-field="successLinkLabel"
                  className="inline-block pt-2 text-[14px] font-semibold text-royal_purple hover:underline"
                >
                  {content.successLinkLabel} →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2
                  data-bg-field="formTitle"
                  className="font-display font-bold text-[20px] text-text-primary mb-1"
                >
                  {content.formTitle}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Your Name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>
                <Input
                  label="Subject (optional)"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={150}
                />
                <div>
                  <label
                    htmlFor="contact-message"
                    data-bg-field="messageLabel"
                    className="block text-[13px] font-medium text-text-primary mb-1.5"
                  >
                    {content.messageLabel}
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={content.messagePlaceholder}
                    className="w-full p-3.5 rounded-xl border border-border-subtle text-[15px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
                  />
                </div>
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
                {error && (
                  <p role="alert" className="text-[13px] text-destructive font-medium">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={submitting}
                  data-bg-field="submitLabel"
                >
                  {content.submitLabel}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
