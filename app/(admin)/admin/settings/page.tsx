'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, CircleAlert, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { DEFAULT_SITE_SETTINGS } from '@/lib/fallback-data';
import { ImageUrlInput } from '@/components/admin/ImageUrlInput';
import type { SiteSettings } from '@/types';

function nullIfEmpty(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

interface IntegrationStatus {
  paystackConfigured: boolean;
  flutterwaveConfigured: boolean;
  flutterwaveWebhookHashConfigured: boolean;
  siteUrlConfigured: boolean;
  emailConfigured?: boolean;
  emailProvider?: 'resend' | 'smtp' | null;
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex items-start gap-3 p-3.5 rounded-xl border border-border-subtle bg-background-lavender cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-4 h-4 accent-[#5B2E91] cursor-pointer"
      />
      <span>
        <span className="block text-[14px] font-semibold text-text-primary">{label}</span>
        {description && (
          <span className="block text-[12px] text-text-secondary mt-0.5 leading-relaxed">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [integration, setIntegration] = useState<IntegrationStatus | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/integration-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: IntegrationStatus | null) => {
        if (active && data) setIntegration(data);
      })
      .catch(() => {
        // Status panel is informational only.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoaded(true);
      return;
    }
    const supabase = createClient();
    supabase
      .from('site_settings')
      .select('*')
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setSettings({ ...DEFAULT_SITE_SETTINGS, ...(data as SiteSettings) });
        setLoaded(true);
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!settings.contact_phone.trim()) {
        throw new Error('Business phone number is required.');
      }
      if (!settings.contact_email.trim()) {
        throw new Error('Contact email is required.');
      }
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const payload = {
          site_name: settings.site_name.trim() || 'Blazing Gadgets Hub',
          tagline: settings.tagline.trim() || 'Smart Tech. Better Life.',
          logo_url: nullIfEmpty(settings.logo_url),
          logo_inverted_url: nullIfEmpty(settings.logo_inverted_url),
          favicon_url: nullIfEmpty(settings.favicon_url),
          contact_email: settings.contact_email.trim(),
          contact_phone: settings.contact_phone.trim(),
          whatsapp_number: nullIfEmpty(settings.whatsapp_number),
          whatsapp_enquiry_template:
            (settings.whatsapp_enquiry_template || '').trim() ||
            DEFAULT_SITE_SETTINGS.whatsapp_enquiry_template,
          business_address: (settings.business_address || '').trim(),
          business_hours: nullIfEmpty(settings.business_hours),
          currency_code: (settings.currency_code || 'NGN').trim().toUpperCase(),
          currency_symbol: settings.currency_symbol.trim() || '₦',
          tax_rate: Number(settings.tax_rate) || 0,
          tax_inclusive: settings.tax_inclusive,
          announcement_bar_active: settings.announcement_bar_active,
          announcement_bar_text: settings.announcement_bar_text.trim(),
          announcement_bar_link: nullIfEmpty(settings.announcement_bar_link),
          announcement_bar_color: settings.announcement_bar_color || '#5B2E91',
          social_instagram: nullIfEmpty(settings.social_instagram),
          social_facebook: nullIfEmpty(settings.social_facebook),
          social_twitter: nullIfEmpty(settings.social_twitter),
          social_tiktok: nullIfEmpty(settings.social_tiktok),
          social_youtube: nullIfEmpty(settings.social_youtube),
          paystack_enabled: settings.paystack_enabled !== false,
          flutterwave_enabled: settings.flutterwave_enabled !== false,
          bank_transfer_enabled: settings.bank_transfer_enabled !== false,
          bank_name: nullIfEmpty(settings.bank_name),
          bank_account_name: nullIfEmpty(settings.bank_account_name),
          bank_account_number: nullIfEmpty(settings.bank_account_number),
          bank_transfer_instructions: nullIfEmpty(settings.bank_transfer_instructions),
          pay_on_delivery_enabled: settings.pay_on_delivery_enabled !== false,
          pay_on_delivery_note: nullIfEmpty(settings.pay_on_delivery_note),
        };

        const { data, error } = await supabase
          .from('site_settings')
          .update(payload)
          .eq('id', settings.id)
          .select('*');

        if (error) throw error;
        if (data && data.length > 0) {
          setSettings({ ...DEFAULT_SITE_SETTINGS, ...(data[0] as SiteSettings) });
        } else {
          const { data: inserted, error: insertError } = await supabase
            .from('site_settings')
            .insert(payload)
            .select('*')
            .single();
          if (insertError) throw insertError;
          if (inserted) setSettings({ ...DEFAULT_SITE_SETTINGS, ...(inserted as SiteSettings) });
        }
      }
      showToast('Brand & site settings saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const StatusBadge = ({ ok, label }: { ok: boolean; label: string }) => (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[12px] font-semibold ${
        ok
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-amber-50 text-amber-800 border-amber-200'
      }`}
    >
      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleAlert className="w-3.5 h-3.5" />}
      {label}: {ok ? 'Configured' : 'Not configured'}
    </span>
  );

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            Brand &amp; Site Settings
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Customize storefront identity, contact channels, payment options, delivery bank details
            and social links.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/storefront"
            className="inline-flex items-center h-11 px-4 rounded-xl border border-border-subtle bg-white text-[13px] font-semibold text-text-primary hover:border-royal_purple/40"
          >
            Storefront Editor
          </Link>
          <Button type="submit" variant="primary" isLoading={saving} disabled={!loaded}>
            <Save className="w-4 h-4" /> Save Settings
          </Button>
        </div>
      </div>

      {/* Brand Identity & Logos */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-5">
        <h2 className="font-display font-bold text-[20px] text-text-primary">
          Brand Identity &amp; Logos
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Site Name"
            value={settings.site_name}
            onChange={(e) => setSettings({ ...settings, site_name: e.target.value })}
          />
          <Input
            label="Tagline"
            value={settings.tagline}
            onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
          />
        </div>

        <div className="space-y-4">
          <ImageUrlInput
            label="Primary Logo (Header) URL"
            value={settings.logo_url}
            onChange={(value) => setSettings({ ...settings, logo_url: value })}
            bucket="brand-assets"
            previewClassName="w-24 h-14 bg-white"
          />
          <ImageUrlInput
            label="Inverted / Light Logo (Footer) URL"
            value={settings.logo_inverted_url}
            onChange={(value) => setSettings({ ...settings, logo_inverted_url: value })}
            bucket="brand-assets"
            previewClassName="w-24 h-14 bg-royal_purple"
          />
          <ImageUrlInput
            label="Favicon URL"
            value={settings.favicon_url}
            onChange={(value) => setSettings({ ...settings, favicon_url: value })}
            bucket="brand-assets"
            previewClassName="w-16 h-16"
          />
          <p className="text-[12px] text-text-secondary">
            Upload the official Blazing Gadgets Hub logo here. Until a logo is uploaded, the
            storefront uses the text brand name.
          </p>
        </div>
      </div>

      {/* Contact channels */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-[20px] text-text-primary">
            Official Contact Details
          </h2>
          <p className="text-[13px] text-text-secondary mt-1">
            Use the business phone for calls only and the WhatsApp Business number for WhatsApp
            enquiries and shopping assistance.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Input
              label="Business Phone (Telephone Only)"
              value={settings.contact_phone || ''}
              onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })}
            />
            <p className="text-[12px] text-text-secondary mt-1">
              Shown for calls and support. Not used for WhatsApp links.
            </p>
          </div>
          <div>
            <Input
              label="WhatsApp Business Number (WhatsApp Only)"
              value={settings.whatsapp_number || ''}
              onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
            />
            <p className="text-[12px] text-text-secondary mt-1">
              Used by product enquiry and floating WhatsApp buttons.
            </p>
          </div>
          <Input
            label="Contact Email"
            type="email"
            value={settings.contact_email || ''}
            onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
          />
          <Input
            label="Business Hours (optional, e.g. Mon–Sat, 9am–6pm)"
            value={settings.business_hours || ''}
            onChange={(e) => setSettings({ ...settings, business_hours: e.target.value })}
          />
        </div>
        <Input
          label="Business Address (optional — leave blank until confirmed)"
          value={settings.business_address || ''}
          onChange={(e) => setSettings({ ...settings, business_address: e.target.value })}
        />
        <div>
          <label
            htmlFor="whatsapp-template"
            className="block text-[13px] font-medium text-text-primary mb-1.5"
          >
            WhatsApp Enquiry Message Template
          </label>
          <textarea
            id="whatsapp-template"
            rows={3}
            value={settings.whatsapp_enquiry_template || ''}
            onChange={(e) =>
              setSettings({ ...settings, whatsapp_enquiry_template: e.target.value })
            }
            className="w-full p-3.5 rounded-xl border border-border-subtle text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
          />
          <p className="text-[12px] text-text-secondary mt-1">
            Keep the <code className="px-1 rounded bg-soft_lavender_grey">{'{product}'}</code>{' '}
            placeholder — it is replaced with the product name on product pages.
          </p>
        </div>
      </div>

      {/* Announcement Bar */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-[20px] text-text-primary">
            Announcement Bar
          </h2>
          <label className="flex items-center gap-2 text-[14px] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.announcement_bar_active}
              onChange={(e) =>
                setSettings({ ...settings, announcement_bar_active: e.target.checked })
              }
              className="accent-[#5B2E91]"
            />
            Active
          </label>
        </div>
        <Input
          label="Announcement Text"
          value={settings.announcement_bar_text}
          onChange={(e) => setSettings({ ...settings, announcement_bar_text: e.target.value })}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Announcement Link (optional)"
            value={settings.announcement_bar_link || ''}
            onChange={(e) =>
              setSettings({ ...settings, announcement_bar_link: e.target.value || null })
            }
          />
          <div>
            <label className="block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-2">
              Announcement Bar Color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(settings.announcement_bar_color || '')
                    ? settings.announcement_bar_color
                    : '#5B2E91'
                }
                onChange={(e) =>
                  setSettings({ ...settings, announcement_bar_color: e.target.value })
                }
                className="w-11 h-11 rounded-lg border border-border-subtle bg-white cursor-pointer"
              />
              <input
                type="text"
                value={settings.announcement_bar_color || '#5B2E91'}
                onChange={(e) =>
                  setSettings({ ...settings, announcement_bar_color: e.target.value })
                }
                className="flex-1 h-11 px-3 rounded-xl border border-border-subtle text-[14px] bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Payments */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-[20px] text-text-primary">
            Payments &amp; Bank Transfer
          </h2>
          <p className="text-[13px] text-text-secondary mt-1">
            Only enabled and fully configured payment methods are shown to customers at checkout.
            Gateway API keys live in server environment variables and are never exposed to the
            browser.
          </p>
        </div>

        {integration && (
          <div className="flex flex-wrap gap-2">
            <StatusBadge ok={integration.paystackConfigured} label="Paystack API keys" />
            <StatusBadge
              ok={integration.flutterwaveConfigured}
              label="Flutterwave API keys"
            />
            <StatusBadge
              ok={integration.flutterwaveWebhookHashConfigured}
              label="Flutterwave webhook hash"
            />
            <StatusBadge ok={integration.siteUrlConfigured} label="Public site URL" />
            <StatusBadge
              ok={Boolean(integration.emailConfigured)}
              label={
                integration.emailConfigured
                  ? `Email delivery (${integration.emailProvider})`
                  : 'Email delivery (not configured)'
              }
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Toggle
            checked={settings.paystack_enabled !== false}
            onChange={(v) => setSettings({ ...settings, paystack_enabled: v })}
            label="Enable Paystack"
            description="Cards, bank, USSD via Paystack (requires server keys)."
          />
          <Toggle
            checked={settings.flutterwave_enabled !== false}
            onChange={(v) => setSettings({ ...settings, flutterwave_enabled: v })}
            label="Enable Flutterwave"
            description="Cards, bank transfer, USSD via Flutterwave (requires server keys)."
          />
          <Toggle
            checked={settings.bank_transfer_enabled !== false}
            onChange={(v) => setSettings({ ...settings, bank_transfer_enabled: v })}
            label="Enable Bank Transfer"
            description="Manual transfer with admin verification (requires bank details below)."
          />
          <Toggle
            checked={settings.pay_on_delivery_enabled !== false}
            onChange={(v) => setSettings({ ...settings, pay_on_delivery_enabled: v })}
            label="Enable Pay on Delivery"
            description="Customers fill a delivery form (with email), then continue on WhatsApp. Each order is emailed to the store inbox."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Bank Name"
            value={settings.bank_name || ''}
            onChange={(e) => setSettings({ ...settings, bank_name: e.target.value || null })}
          />
          <Input
            label="Account Name"
            value={settings.bank_account_name || ''}
            onChange={(e) =>
              setSettings({ ...settings, bank_account_name: e.target.value || null })
            }
          />
          <Input
            label="Account Number"
            value={settings.bank_account_number || ''}
            onChange={(e) =>
              setSettings({ ...settings, bank_account_number: e.target.value || null })
            }
          />
        </div>
        <div>
          <label
            htmlFor="bank-instructions"
            className="block text-[13px] font-medium text-text-primary mb-1.5"
          >
            Bank Transfer Instructions (optional)
          </label>
          <textarea
            id="bank-instructions"
            rows={3}
            value={settings.bank_transfer_instructions || ''}
            onChange={(e) =>
              setSettings({ ...settings, bank_transfer_instructions: e.target.value || null })
            }
            placeholder="e.g. Use your order number as the transfer narration, then submit your payment details on the order confirmation page."
            className="w-full p-3.5 rounded-xl border border-border-subtle text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
          />
        </div>
        <p className="text-[12px] text-text-secondary leading-relaxed">
          Bank transfer stays hidden at checkout until Bank Name and Account Number are saved.
        </p>
        <div>
          <label
            htmlFor="pod-note"
            className="block text-[13px] font-medium text-text-primary mb-1.5"
          >
            Pay on Delivery Note (optional)
          </label>
          <textarea
            id="pod-note"
            rows={2}
            value={settings.pay_on_delivery_note || ''}
            onChange={(e) =>
              setSettings({ ...settings, pay_on_delivery_note: e.target.value || null })
            }
            placeholder="Extra note shown to customers choosing Pay on Delivery, e.g. available within Lagos & Abuja."
            className="w-full p-3.5 rounded-xl border border-border-subtle text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
          />
        </div>
        <p className="text-[12px] text-text-secondary leading-relaxed">
          Pay on Delivery stays hidden at checkout until a WhatsApp number is set above. Orders
          placed this way stay pending payment until you confirm the cash/transfer on delivery.
        </p>
      </div>

      {/* Currency & Tax */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-4">
        <h2 className="font-display font-bold text-[20px] text-text-primary">
          Currency &amp; Tax
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Currency Code (NGN)"
            value={settings.currency_code}
            onChange={(e) => setSettings({ ...settings, currency_code: e.target.value })}
          />
          <Input
            label="Currency Symbol"
            value={settings.currency_symbol}
            onChange={(e) => setSettings({ ...settings, currency_symbol: e.target.value })}
          />
          <Input
            label="Tax Rate (%)"
            type="number"
            step="0.01"
            value={String(settings.tax_rate)}
            onChange={(e) => setSettings({ ...settings, tax_rate: Number(e.target.value) })}
          />
        </div>
        <label className="flex items-center gap-2 text-[14px] text-text-primary cursor-pointer">
          <input
            type="checkbox"
            checked={settings.tax_inclusive}
            onChange={(e) => setSettings({ ...settings, tax_inclusive: e.target.checked })}
            className="accent-[#5B2E91]"
          />
          Prices include tax
        </label>
      </div>

      {/* Social */}
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-4">
        <h2 className="font-display font-bold text-[20px] text-text-primary">Social Links</h2>
        <p className="text-[13px] text-text-secondary">
          Leave blank until the official page URL is confirmed — empty channels are hidden from the
          storefront.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Instagram URL"
            value={settings.social_instagram || ''}
            onChange={(e) =>
              setSettings({ ...settings, social_instagram: e.target.value || null })
            }
          />
          <Input
            label="Facebook URL"
            value={settings.social_facebook || ''}
            onChange={(e) => setSettings({ ...settings, social_facebook: e.target.value || null })}
          />
          <Input
            label="X / Twitter URL"
            value={settings.social_twitter || ''}
            onChange={(e) => setSettings({ ...settings, social_twitter: e.target.value || null })}
          />
          <Input
            label="TikTok URL"
            value={settings.social_tiktok || ''}
            onChange={(e) => setSettings({ ...settings, social_tiktok: e.target.value || null })}
          />
          <Input
            label="YouTube URL"
            value={settings.social_youtube || ''}
            onChange={(e) => setSettings({ ...settings, social_youtube: e.target.value || null })}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" variant="primary" isLoading={saving} disabled={!loaded}>
          <Save className="w-4 h-4" /> Save Settings
        </Button>
      </div>
    </form>
  );
}
