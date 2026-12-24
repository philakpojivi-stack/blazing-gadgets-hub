'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { useToast } from '@/context/ToastContext';
import { useAutoSave } from '@/hooks/useAutoSave';
import { readDraft } from '@/lib/admin-drafts';
import { saveStorefrontContent } from '@/lib/storefront-admin';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  DEFAULT_FOOTER_CONTENT,
  mergePageContent,
  type FooterContent,
  type NavLinkItem,
} from '@/lib/storefront-content';

const DRAFT_KEY = 'bg_draft_v1_storefront_footer';

const textareaClass =
  'w-full p-3 rounded-lg border border-border-subtle text-[14px] bg-white text-text-primary focus:outline-none focus:border-royal_purple';
const labelClass =
  'block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-1.5';
const iconBtnClass =
  'h-11 px-3 rounded-lg border border-border-subtle text-text-secondary hover:text-destructive hover:border-destructive/40 cursor-pointer inline-flex items-center justify-center shrink-0';
const addBtnClass =
  'text-[13px] font-medium text-royal_purple hover:underline cursor-pointer inline-flex items-center gap-1';

function LinkListEditor({
  title,
  hint,
  links,
  onChange,
}: {
  title: string;
  hint: string;
  links: NavLinkItem[];
  onChange: (next: NavLinkItem[]) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-[18px] font-bold text-text-primary">{title}</h3>
          <p className="text-[12px] text-text-secondary">{hint}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange([...links, { label: 'New Link', href: '/products' }])}
          className={addBtnClass}
        >
          <Plus className="w-3.5 h-3.5" /> Add link
        </button>
      </div>
      {links.length === 0 && (
        <p className="text-[13px] text-text-secondary">No links yet.</p>
      )}
      {links.map((link, idx) => (
        <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="sm:w-56">
            <Input
              label="Label"
              value={link.label}
              onChange={(e) =>
                onChange(links.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)))
              }
            />
          </div>
          <div className="flex-1">
            <Input
              label="URL"
              value={link.href}
              onChange={(e) =>
                onChange(links.map((row, i) => (i === idx ? { ...row, href: e.target.value } : row)))
              }
            />
          </div>
          <button
            type="button"
            onClick={() => onChange(links.filter((_, i) => i !== idx))}
            className={iconBtnClass}
            title="Remove link"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function FooterEditor() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [content, setContent] = useState<FooterContent>(DEFAULT_FOOTER_CONTENT);

  const load = useCallback(async () => {
    const draft = readDraft<FooterContent>(DRAFT_KEY);
    if (!isSupabaseConfigured()) {
      if (draft) setContent(mergePageContent<FooterContent>(DEFAULT_FOOTER_CONTENT, draft));
      setLoading(false);
      return;
    }
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('page_content')
        .select('content')
        .eq('slug', 'footer')
        .maybeSingle();
      if (error) throw error;
      setContent(
        mergePageContent<FooterContent>(
          DEFAULT_FOOTER_CONTENT,
          draft ?? data?.content ?? null
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load footer content', 'error');
      if (draft) setContent(mergePageContent<FooterContent>(DEFAULT_FOOTER_CONTENT, draft));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const auto = useAutoSave<FooterContent>({
    storageKey: DRAFT_KEY,
    value: content,
    enabled: !loading,
    save: (value) => saveStorefrontContent('footer', 'Footer', value),
  });

  const save = async () => {
    setSaving(true);
    try {
      const ok = await auto.saveNow();
      if (ok) showToast('Footer saved', 'success');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-border-subtle shadow-card p-10 text-center text-[14px] text-text-secondary">
        Loading footer…
      </div>
    );
  }

  return (
    <section className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] font-bold text-text-primary">Footer</h2>
          <p className="text-[13px] text-text-secondary">
            Description, link groups, payment badges and copyright line shown at the bottom of every storefront page.
            Shop categories in the footer come automatically from your live categories.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Button type="button" variant="primary" isLoading={saving} onClick={() => void save()}>
            <Save className="w-4 h-4" />
            Save Footer
          </Button>
          <AutoSaveStatus
            status={auto.status}
            error={auto.error}
            onRetry={() => void auto.saveNow()}
          />
        </div>
      </div>

      <div className="space-y-2">
        <label className={labelClass}>Brand Description</label>
        <textarea
          rows={2}
          value={content.description}
          onChange={(e) => setContent((prev) => ({ ...prev, description: e.target.value }))}
          className={textareaClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Shop Column Heading"
          value={content.shopTitle}
          onChange={(e) => setContent((prev) => ({ ...prev, shopTitle: e.target.value }))}
        />
        <Input
          label="All Products Link Label"
          value={content.shopAllLabel}
          onChange={(e) => setContent((prev) => ({ ...prev, shopAllLabel: e.target.value }))}
        />
        <Input
          label="Company Column Heading"
          value={content.companyTitle}
          onChange={(e) => setContent((prev) => ({ ...prev, companyTitle: e.target.value }))}
        />
        <Input
          label="Help Column Heading"
          value={content.helpTitle}
          onChange={(e) => setContent((prev) => ({ ...prev, helpTitle: e.target.value }))}
        />
        <Input
          label="Copyright Suffix"
          value={content.rightsText}
          onChange={(e) => setContent((prev) => ({ ...prev, rightsText: e.target.value }))}
        />
      </div>

      <LinkListEditor
        title="Company Links"
        hint="Shown in the Company column."
        links={content.companyLinks}
        onChange={(companyLinks) => setContent((prev) => ({ ...prev, companyLinks }))}
      />

      <LinkListEditor
        title="Help & Policies Links"
        hint="Shown in the Help & Policies column."
        links={content.helpLinks}
        onChange={(helpLinks) => setContent((prev) => ({ ...prev, helpLinks }))}
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[18px] font-bold text-text-primary">Payment Badges</h3>
            <p className="text-[12px] text-text-secondary">
              Only list payment options you actually offer.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setContent((prev) => ({ ...prev, payments: [...prev.payments, 'New badge'] }))}
            className={addBtnClass}
          >
            <Plus className="w-3.5 h-3.5" /> Add badge
          </button>
        </div>
        {content.payments.map((payment, idx) => (
          <div key={idx} className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label={`Badge ${idx + 1}`}
                value={payment}
                onChange={(e) =>
                  setContent((prev) => ({
                    ...prev,
                    payments: prev.payments.map((p, i) => (i === idx ? e.target.value : p)),
                  }))
                }
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setContent((prev) => ({
                  ...prev,
                  payments: prev.payments.filter((_, i) => i !== idx),
                }))
              }
              className={iconBtnClass}
              title="Remove badge"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
