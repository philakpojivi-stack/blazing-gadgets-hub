'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Globe, Save, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ImageUrlInput } from '@/components/admin/ImageUrlInput';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useAutoSave } from '@/hooks/useAutoSave';
import { readDraft } from '@/lib/admin-drafts';
import { DEFAULT_SEO_SETTINGS, validateSeoSettings } from '@/lib/admin-settings';
import { saveSeoSettings } from '@/lib/admin-settings-client';
import type { SeoSettings } from '@/types';

const SEO_DRAFT_KEY = 'bg_draft_v1_admin_seo_settings';

export default function AdminSeoPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<SeoSettings>(DEFAULT_SEO_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    // Unsaved local edits win over the saved server copy on refresh.
    const applyDraft = (base: SeoSettings) => {
      const draft = readDraft<Partial<SeoSettings>>(SEO_DRAFT_KEY);
      setSettings(draft ? { ...base, ...draft } : base);
    };
    if (!isSupabaseConfigured()) {
      applyDraft(DEFAULT_SEO_SETTINGS);
      setLoaded(true);
      return () => {
        active = false;
      };
    }
    const supabase = createClient();
    supabase
      .from('seo_settings')
      .select('*')
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const base = data
          ? { ...DEFAULT_SEO_SETTINGS, ...(data as SeoSettings) }
          : DEFAULT_SEO_SETTINGS;
        applyDraft(base);
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounced backend autosave + immediate local draft backup; manual Save flushes now.
  const auto = useAutoSave<SeoSettings>({
    storageKey: SEO_DRAFT_KEY,
    value: settings,
    enabled: loaded,
    validate: validateSeoSettings,
    save: async (value) => {
      await saveSeoSettings(value);
    },
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateSeoSettings(settings);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }
    if (!isSupabaseConfigured()) {
      showToast('Supabase is not configured.', 'error');
      return;
    }
    setSaving(true);
    try {
      auto.cancelPending();
      await auto.waitForIdle();
      await saveSeoSettings(settings);
      auto.markSaved(true);
      showToast('SEO settings saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save SEO settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://blazinggadgetshub.com.ng').replace(/\/+$/, '');

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            SEO &amp; Analytics
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Global metadata, verification, GA4 / Meta Pixel tracking and robots.txt. These settings
            apply to the live storefront immediately after saving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AutoSaveStatus
            status={auto.status}
            error={auto.error}
            onRetry={() => void auto.saveNow()}
          />
          <Button type="submit" variant="primary" isLoading={saving} disabled={!loaded}>
            <Save className="w-4 h-4" /> Save SEO Settings
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-5">
        <h2 className="font-display font-bold text-[20px] text-text-primary flex items-center gap-2">
          <Globe className="w-5 h-5 text-royal_purple" /> Global Metadata
        </h2>
        <Input
          label="Meta Title Template"
          value={settings.meta_title_template}
          onChange={(e) => setSettings({ ...settings, meta_title_template: e.target.value })}
          hint="Supported placeholders: {Page Title} and {Site Name}."
        />
        <div>
          <label htmlFor="seo-default-desc" className="block text-[13px] font-medium text-text-primary mb-1.5">
            Default Meta Description
          </label>
          <textarea
            id="seo-default-desc"
            rows={3}
            value={settings.default_meta_description}
            onChange={(e) =>
              setSettings({ ...settings, default_meta_description: e.target.value })
            }
            className="w-full p-3.5 rounded-xl border border-border-subtle text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
          />
          <p className="text-[12px] text-text-secondary mt-1">
            Aim for 140–160 characters. Individual products and pages use their own meta fields
            where provided.
          </p>
        </div>
        <ImageUrlInput
          label="Default Social Share Image (Open Graph)"
          value={settings.og_default_image_url}
          onChange={(value) =>
            setSettings({ ...settings, og_default_image_url: value || null })
          }
          bucket="brand-assets"
          previewClassName="w-40 h-24 bg-background-lavender"
        />
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-5">
        <h2 className="font-display font-bold text-[20px] text-text-primary">
          Analytics &amp; Verification
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Google Analytics 4 Measurement ID"
            value={settings.ga_tracking_id || ''}
            onChange={(e) => setSettings({ ...settings, ga_tracking_id: e.target.value })}
            placeholder="G-XXXXXXXXXX"
          />
          <Input
            label="Meta (Facebook) Pixel ID"
            value={settings.fb_pixel_id || ''}
            onChange={(e) => setSettings({ ...settings, fb_pixel_id: e.target.value })}
            placeholder="Numeric Pixel ID"
          />
        </div>
        <Input
          label="Google Search Console Verification Code"
          value={settings.search_console_meta || ''}
          onChange={(e) => setSettings({ ...settings, search_console_meta: e.target.value })}
          placeholder="The content value from the HTML meta tag"
          hint="Paste only the verification content value from Search Console's HTML tag method."
        />
        <div className="rounded-xl bg-background-lavender p-4 text-[13px] text-text-secondary space-y-1.5">
          <p className="font-semibold text-text-primary flex items-center gap-1.5">
            <Search className="w-4 h-4 text-royal_purple" /> Storefront SEO endpoints
          </p>
          <p>
            Sitemap:{' '}
            <Link href="/sitemap.xml" target="_blank" className="text-royal_purple hover:underline">
              {siteUrl}/sitemap.xml
            </Link>
          </p>
          <p>
            Robots:{' '}
            <Link href="/robots.txt" target="_blank" className="text-royal_purple hover:underline">
              {siteUrl}/robots.txt
            </Link>
          </p>
          <p className="text-[12px]">
            Product pages output Product structured data, and the homepage outputs Organisation /
            Store structured data automatically.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-4">
        <div>
          <h2 className="font-display font-bold text-[20px] text-text-primary">Robots.txt</h2>
          <p className="text-[12.5px] text-text-secondary mt-1">
            Use standard robots.txt groups. The sitemap URL is added automatically.
          </p>
        </div>
        <textarea
          rows={9}
          value={settings.robots_txt}
          onChange={(e) => setSettings({ ...settings, robots_txt: e.target.value })}
          className="w-full p-4 rounded-xl border border-border-subtle font-mono text-[13px] text-text-primary focus:outline-none focus:border-royal_purple"
        />
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" isLoading={saving} disabled={!loaded}>
          <Save className="w-4 h-4" /> Save SEO Settings
        </Button>
      </div>
    </form>
  );
}
