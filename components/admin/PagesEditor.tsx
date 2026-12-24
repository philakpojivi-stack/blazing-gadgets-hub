'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { useToast } from '@/context/ToastContext';
import { useAutoSave, type UseAutoSaveResult } from '@/hooks/useAutoSave';
import { readDraft } from '@/lib/admin-drafts';
import { saveStorefrontContent } from '@/lib/storefront-admin';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { ImageUrlInput } from '@/components/admin/ImageUrlInput';
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_FAQ_CONTENT,
  DEFAULT_POLICIES_CONTENT,
  mergePageContent,
  type AboutContent,
  type ContactContent,
  type FaqContent,
  type PoliciesContent,
  type PolicySlug,
} from '@/lib/storefront-content';

const textareaClass =
  'w-full p-3 rounded-lg border border-border-subtle text-[14px] bg-white text-text-primary focus:outline-none focus:border-royal_purple';
const labelClass =
  'block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-1.5';
const cardClass = 'bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-5';
const subCardClass = 'border border-border-subtle rounded-xl p-4 space-y-3 bg-background-secondary/40';
const iconBtnClass =
  'h-11 px-3 rounded-lg border border-border-subtle text-text-secondary hover:text-destructive hover:border-destructive/40 cursor-pointer inline-flex items-center justify-center shrink-0';
const addBtnClass =
  'text-[13px] font-medium text-royal_purple hover:underline cursor-pointer inline-flex items-center gap-1';

const POLICY_OPTIONS: { key: PolicySlug; label: string }[] = [
  { key: 'shipping', label: 'Shipping & Delivery' },
  { key: 'returns', label: 'Returns & Refunds' },
  { key: 'warranty', label: 'Warranty' },
  { key: 'privacy', label: 'Privacy' },
  { key: 'terms', label: 'Terms & Conditions' },
];

const DRAFT_KEYS = {
  about: 'bg_draft_v1_storefront_about',
  faq: 'bg_draft_v1_storefront_faq',
  contact: 'bg_draft_v1_storefront_contact',
  policies: 'bg_draft_v1_storefront_policies',
} as const;

const savePageContent = saveStorefrontContent;

function TextArea({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={textareaClass}
      />
    </div>
  );
}

export function PagesEditor() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);

  const [about, setAbout] = useState<AboutContent>(DEFAULT_ABOUT_CONTENT);
  const [faq, setFaq] = useState<FaqContent>(DEFAULT_FAQ_CONTENT);
  const [contact, setContact] = useState<ContactContent>(DEFAULT_CONTACT_CONTENT);
  const [policies, setPolicies] = useState<PoliciesContent>(DEFAULT_POLICIES_CONTENT);
  const [policyKey, setPolicyKey] = useState<PolicySlug>('shipping');

  const loadAll = useCallback(async () => {
    const draftAbout = readDraft<AboutContent>(DRAFT_KEYS.about);
    const draftFaq = readDraft<FaqContent>(DRAFT_KEYS.faq);
    const draftContact = readDraft<ContactContent>(DRAFT_KEYS.contact);
    const draftPolicies = readDraft<PoliciesContent>(DRAFT_KEYS.policies);

    if (!isSupabaseConfigured()) {
      if (draftAbout) setAbout(draftAbout);
      if (draftFaq) setFaq(draftFaq);
      if (draftContact) setContact(draftContact);
      if (draftPolicies) setPolicies(draftPolicies);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('page_content')
        .select('slug, content')
        .in('slug', ['about', 'faq', 'contact', 'policies']);
      if (error) throw error;

      const bySlug = new Map(
        ((data ?? []) as Array<{ slug: string; content: unknown }>).map((row) => [
          row.slug,
          row.content,
        ])
      );
      setAbout(
        draftAbout ??
          mergePageContent<AboutContent>(DEFAULT_ABOUT_CONTENT, bySlug.get('about') ?? null)
      );
      setFaq(
        draftFaq ?? mergePageContent<FaqContent>(DEFAULT_FAQ_CONTENT, bySlug.get('faq') ?? null)
      );
      setContact(
        draftContact ??
          mergePageContent<ContactContent>(DEFAULT_CONTACT_CONTENT, bySlug.get('contact') ?? null)
      );
      setPolicies(
        draftPolicies ??
          mergePageContent<PoliciesContent>(
            DEFAULT_POLICIES_CONTENT,
            bySlug.get('policies') ?? null
          )
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load storefront pages',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const aboutAuto = useAutoSave<AboutContent>({
    storageKey: DRAFT_KEYS.about,
    value: about,
    enabled: !loading,
    save: (value) => savePageContent('about', 'About', value),
  });
  const faqAuto = useAutoSave<FaqContent>({
    storageKey: DRAFT_KEYS.faq,
    value: faq,
    enabled: !loading,
    save: (value) => savePageContent('faq', 'FAQ', value),
  });
  const contactAuto = useAutoSave<ContactContent>({
    storageKey: DRAFT_KEYS.contact,
    value: contact,
    enabled: !loading,
    save: (value) => savePageContent('contact', 'Contact', value),
  });
  const policiesAuto = useAutoSave<PoliciesContent>({
    storageKey: DRAFT_KEYS.policies,
    value: policies,
    enabled: !loading,
    save: (value) => savePageContent('policies', 'Policies', value),
  });

  const savePage = async (slug: string, title: string, auto: UseAutoSaveResult) => {
    setSavingSlug(slug);
    try {
      const ok = await auto.saveNow();
      if (ok) showToast(`${title} saved`, 'success');
    } finally {
      setSavingSlug(null);
    }
  };

  const saveControl = (
    slug: string,
    title: string,
    label: string,
    auto: UseAutoSaveResult
  ) => (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        type="button"
        variant="primary"
        isLoading={savingSlug === slug}
        onClick={() => void savePage(slug, title, auto)}
      >
        <Save className="w-4 h-4" />
        {label}
      </Button>
      <AutoSaveStatus status={auto.status} error={auto.error} onRetry={() => void auto.saveNow()} />
    </div>
  );

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-border-subtle shadow-card p-10 text-center text-[14px] text-text-secondary">
        Loading storefront pages…
      </div>
    );
  }

  const activePolicy = policies[policyKey];

  return (
    <div className="space-y-8">
      {/* About Page */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] font-bold text-text-primary">About Page</h2>
            <p className="text-[13px] text-text-secondary">
              Content for{' '}
              <Link href="/about" target="_blank" className="text-royal_purple hover:underline">
                /about
              </Link>
              .
            </p>
          </div>
          {saveControl('about', 'About', 'Save About Page', aboutAuto)}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Eyebrow"
            value={about.eyebrow}
            onChange={(e) => setAbout((prev) => ({ ...prev, eyebrow: e.target.value }))}
          />
          <Input
            label="Headline"
            value={about.title}
            onChange={(e) => setAbout((prev) => ({ ...prev, title: e.target.value }))}
          />
        </div>
        <TextArea
          label="Intro Paragraph"
          rows={5}
          value={about.intro}
          onChange={(v) => setAbout((prev) => ({ ...prev, intro: v }))}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <ImageUrlInput
            label="Feature Image"
            value={about.image_url || null}
            onChange={(value) => setAbout((prev) => ({ ...prev, image_url: value || '' }))}
            previewClassName="w-16 h-16"
          />
          <Input
            label="Image Alt Text"
            value={about.image_alt}
            onChange={(e) => setAbout((prev) => ({ ...prev, image_alt: e.target.value }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Values Eyebrow"
            value={about.valuesEyebrow}
            onChange={(e) => setAbout((prev) => ({ ...prev, valuesEyebrow: e.target.value }))}
          />
          <Input
            label="Values Title"
            value={about.valuesTitle}
            onChange={(e) => setAbout((prev) => ({ ...prev, valuesTitle: e.target.value }))}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[18px] font-bold text-text-primary">Values / Feature Cards</h3>
            <button
              type="button"
              onClick={() =>
                setAbout((prev) => ({
                  ...prev,
                  values: [...prev.values, { title: 'New Value', body: '' }],
                }))
              }
              className={addBtnClass}
            >
              <Plus className="w-3.5 h-3.5" /> Add card
            </button>
          </div>
          {about.values.map((value, idx) => (
            <div key={idx} className={subCardClass}>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <Input
                    label="Card Title"
                    value={value.title}
                    onChange={(e) =>
                      setAbout((prev) => ({
                        ...prev,
                        values: prev.values.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        ),
                      }))
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAbout((prev) => ({
                      ...prev,
                      values: prev.values.filter((_, i) => i !== idx),
                    }))
                  }
                  className={iconBtnClass}
                  title="Remove card"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <TextArea
                label="Card Body"
                rows={2}
                value={value.body}
                onChange={(v) =>
                  setAbout((prev) => ({
                    ...prev,
                    values: prev.values.map((item, i) =>
                      i === idx ? { ...item, body: v } : item
                    ),
                  }))
                }
              />
            </div>
          ))}
        </div>

        <div className="space-y-4 pt-2 border-t border-border-subtle">
          <h3 className="font-display text-[18px] font-bold text-text-primary">Call-to-Action Banner</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="CTA Title"
              value={about.ctaTitle}
              onChange={(e) => setAbout((prev) => ({ ...prev, ctaTitle: e.target.value }))}
            />
            <Input
              label="Primary Button Label"
              value={about.cta_text}
              onChange={(e) => setAbout((prev) => ({ ...prev, cta_text: e.target.value }))}
            />
            <Input
              label="Primary Button Link"
              value={about.cta_link}
              onChange={(e) => setAbout((prev) => ({ ...prev, cta_link: e.target.value }))}
            />
            <Input
              label="Secondary Button Label"
              value={about.secondaryCtaText}
              onChange={(e) => setAbout((prev) => ({ ...prev, secondaryCtaText: e.target.value }))}
            />
            <Input
              label="Secondary Button Link"
              value={about.secondaryCtaLink}
              onChange={(e) => setAbout((prev) => ({ ...prev, secondaryCtaLink: e.target.value }))}
            />
          </div>
          <TextArea
            label="CTA Body"
            rows={2}
            value={about.ctaBody}
            onChange={(v) => setAbout((prev) => ({ ...prev, ctaBody: v }))}
          />
        </div>
      </section>

      {/* FAQ Page */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] font-bold text-text-primary">FAQ Page</h2>
            <p className="text-[13px] text-text-secondary">
              Questions, answers and help box for{' '}
              <Link href="/faq" target="_blank" className="text-royal_purple hover:underline">
                /faq
              </Link>
              .
            </p>
          </div>
          {saveControl('faq', 'FAQ', 'Save FAQ', faqAuto)}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Eyebrow"
            value={faq.eyebrow}
            onChange={(e) => setFaq((prev) => ({ ...prev, eyebrow: e.target.value }))}
          />
          <Input
            label="Headline"
            value={faq.title}
            onChange={(e) => setFaq((prev) => ({ ...prev, title: e.target.value }))}
          />
          <Input
            label="Empty State Text"
            value={faq.emptyText}
            onChange={(e) => setFaq((prev) => ({ ...prev, emptyText: e.target.value }))}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[18px] font-bold text-text-primary">Questions</h3>
            <button
              type="button"
              onClick={() =>
                setFaq((prev) => ({
                  ...prev,
                  items: [...prev.items, { q: 'New question', a: '' }],
                }))
              }
              className={addBtnClass}
            >
              <Plus className="w-3.5 h-3.5" /> Add question
            </button>
          </div>
          {faq.items.length === 0 && (
            <p className="text-[13px] text-text-secondary">No questions yet.</p>
          )}
          {faq.items.map((item, idx) => (
            <div key={idx} className={subCardClass}>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <Input
                    label="Question"
                    value={item.q}
                    onChange={(e) =>
                      setFaq((prev) => ({
                        ...prev,
                        items: prev.items.map((row, i) =>
                          i === idx ? { ...row, q: e.target.value } : row
                        ),
                      }))
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFaq((prev) => ({
                      ...prev,
                      items: prev.items.filter((_, i) => i !== idx),
                    }))
                  }
                  className={iconBtnClass}
                  title="Remove question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <TextArea
                label="Answer"
                value={item.a}
                onChange={(v) =>
                  setFaq((prev) => ({
                    ...prev,
                    items: prev.items.map((row, i) => (i === idx ? { ...row, a: v } : row)),
                  }))
                }
              />
            </div>
          ))}
        </div>

        <div className="space-y-4 pt-2 border-t border-border-subtle">
          <h3 className="font-display text-[18px] font-bold text-text-primary">&ldquo;Still need help?&rdquo; Box</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Help Box Title"
              value={faq.helpTitle}
              onChange={(e) => setFaq((prev) => ({ ...prev, helpTitle: e.target.value }))}
            />
            <Input
              label="WhatsApp Button Label"
              value={faq.whatsappLabel}
              onChange={(e) => setFaq((prev) => ({ ...prev, whatsappLabel: e.target.value }))}
            />
            <Input
              label="Contact Button Label"
              value={faq.contactLabel}
              onChange={(e) => setFaq((prev) => ({ ...prev, contactLabel: e.target.value }))}
            />
          </div>
          <TextArea
            label="Help Box Body"
            rows={2}
            value={faq.helpBody}
            onChange={(v) => setFaq((prev) => ({ ...prev, helpBody: v }))}
          />
        </div>
      </section>

      {/* Contact Page */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] font-bold text-text-primary">Contact Page</h2>
            <p className="text-[13px] text-text-secondary">
              Copy for{' '}
              <Link href="/contact" target="_blank" className="text-royal_purple hover:underline">
                /contact
              </Link>
              . Phone, WhatsApp, email and address are edited in{' '}
              <Link href="/admin/settings" className="text-royal_purple hover:underline">
                Brand &amp; Settings
              </Link>
              .
            </p>
          </div>
          {saveControl('contact', 'Contact', 'Save Contact Page', contactAuto)}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Eyebrow"
            value={contact.eyebrow}
            onChange={(e) => setContact((prev) => ({ ...prev, eyebrow: e.target.value }))}
          />
          <Input
            label="Headline"
            value={contact.title}
            onChange={(e) => setContact((prev) => ({ ...prev, title: e.target.value }))}
          />
        </div>
        <TextArea
          label="Intro Paragraph"
          rows={3}
          value={contact.intro}
          onChange={(v) => setContact((prev) => ({ ...prev, intro: v }))}
        />

        <div className="space-y-4 pt-2 border-t border-border-subtle">
          <h3 className="font-display text-[18px] font-bold text-text-primary">Contact Cards</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone Card Label"
              value={contact.phoneCardLabel}
              onChange={(e) => setContact((prev) => ({ ...prev, phoneCardLabel: e.target.value }))}
            />
            <Input
              label="WhatsApp Card Label"
              value={contact.whatsappCardLabel}
              onChange={(e) =>
                setContact((prev) => ({ ...prev, whatsappCardLabel: e.target.value }))
              }
            />
            <Input
              label="Email Card Label"
              value={contact.emailCardLabel}
              onChange={(e) => setContact((prev) => ({ ...prev, emailCardLabel: e.target.value }))}
            />
            <Input
              label="Address Card Label"
              value={contact.addressCardLabel}
              onChange={(e) =>
                setContact((prev) => ({ ...prev, addressCardLabel: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-4 pt-2 border-t border-border-subtle">
          <h3 className="font-display text-[18px] font-bold text-text-primary">Contact Form</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Form Title"
              value={contact.formTitle}
              onChange={(e) => setContact((prev) => ({ ...prev, formTitle: e.target.value }))}
            />
            <Input
              label="Message Field Label"
              value={contact.messageLabel}
              onChange={(e) => setContact((prev) => ({ ...prev, messageLabel: e.target.value }))}
            />
            <Input
              label="Submit Button Label"
              value={contact.submitLabel}
              onChange={(e) => setContact((prev) => ({ ...prev, submitLabel: e.target.value }))}
            />
            <Input
              label="Message Placeholder"
              value={contact.messagePlaceholder}
              onChange={(e) =>
                setContact((prev) => ({ ...prev, messagePlaceholder: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Success Title"
              value={contact.successTitle}
              onChange={(e) => setContact((prev) => ({ ...prev, successTitle: e.target.value }))}
            />
            <Input
              label="Success Link Label"
              value={contact.successLinkLabel}
              onChange={(e) =>
                setContact((prev) => ({ ...prev, successLinkLabel: e.target.value }))
              }
            />
          </div>
          <TextArea
            label="Success Message"
            rows={2}
            value={contact.successBody}
            onChange={(v) => setContact((prev) => ({ ...prev, successBody: v }))}
          />
        </div>
      </section>

      {/* Policies */}
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[22px] font-bold text-text-primary">Policy Pages</h2>
            <p className="text-[13px] text-text-secondary">
              Edit shipping, returns, warranty, privacy and terms content.
            </p>
          </div>
          {saveControl('policies', 'Policies', 'Save Policies', policiesAuto)}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Sidebar Title"
            value={policies.sidebarTitle}
            onChange={(e) =>
              setPolicies((prev) => ({ ...prev, sidebarTitle: e.target.value }))
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Support Text Before Link"
              value={policies.support.textBefore}
              onChange={(e) =>
                setPolicies((prev) => ({
                  ...prev,
                  support: { ...prev.support, textBefore: e.target.value },
                }))
              }
            />
            <Input
              label="Support Link Label"
              value={policies.support.linkLabel}
              onChange={(e) =>
                setPolicies((prev) => ({
                  ...prev,
                  support: { ...prev.support, linkLabel: e.target.value },
                }))
              }
            />
            <Input
              label="Support Link URL"
              value={policies.support.linkHref}
              onChange={(e) =>
                setPolicies((prev) => ({
                  ...prev,
                  support: { ...prev.support, linkHref: e.target.value },
                }))
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {POLICY_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setPolicyKey(option.key)}
              className={`px-4 py-2 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer ${
                policyKey === option.key
                  ? 'bg-royal_purple text-white border-royal_purple'
                  : 'bg-white text-text-secondary border-border-subtle hover:border-royal_purple hover:text-text-primary'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="space-y-4 border border-border-subtle rounded-xl p-5 bg-background-secondary/40">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] text-text-secondary">
              Live at{' '}
              <Link
                href={`/policies/${policyKey}`}
                target="_blank"
                className="text-royal_purple hover:underline"
              >
                /policies/{policyKey}
              </Link>
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Policy Title"
              value={activePolicy.title}
              onChange={(e) =>
                setPolicies((prev) => ({
                  ...prev,
                  [policyKey]: { ...prev[policyKey], title: e.target.value },
                }))
              }
            />
            <Input
              label="Last Updated Label"
              value={activePolicy.updated}
              onChange={(e) =>
                setPolicies((prev) => ({
                  ...prev,
                  [policyKey]: { ...prev[policyKey], updated: e.target.value },
                }))
              }
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[18px] font-bold text-text-primary">Sections</h3>
              <button
                type="button"
                onClick={() =>
                  setPolicies((prev) => ({
                    ...prev,
                    [policyKey]: {
                      ...prev[policyKey],
                      sections: [
                        ...prev[policyKey].sections,
                        { heading: 'New Section', body: '' },
                      ],
                    },
                  }))
                }
                className={addBtnClass}
              >
                <Plus className="w-3.5 h-3.5" /> Add section
              </button>
            </div>
            {activePolicy.sections.map((section, idx) => (
              <div key={idx} className="border border-border-subtle rounded-xl p-4 space-y-3 bg-white">
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <Input
                      label="Section Heading"
                      value={section.heading}
                      onChange={(e) =>
                        setPolicies((prev) => ({
                          ...prev,
                          [policyKey]: {
                            ...prev[policyKey],
                            sections: prev[policyKey].sections.map((row, i) =>
                              i === idx ? { ...row, heading: e.target.value } : row
                            ),
                          },
                        }))
                      }
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPolicies((prev) => ({
                        ...prev,
                        [policyKey]: {
                          ...prev[policyKey],
                          sections: prev[policyKey].sections.filter((_, i) => i !== idx),
                        },
                      }))
                    }
                    className={iconBtnClass}
                    title="Remove section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <TextArea
                  label="Body"
                  rows={4}
                  value={section.body}
                  onChange={(v) =>
                    setPolicies((prev) => ({
                      ...prev,
                      [policyKey]: {
                        ...prev[policyKey],
                        sections: prev[policyKey].sections.map((row, i) =>
                          i === idx ? { ...row, body: v } : row
                        ),
                      },
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
