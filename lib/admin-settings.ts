import { DEFAULT_SITE_SETTINGS } from '@/lib/fallback-data';
import type { SeoSettings, SiteSettings } from '@/types';

/** Default SEO settings used when the table has no row yet. */
export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  id: 'default',
  meta_title_template: '{Page Title} | {Site Name}',
  default_meta_description:
    'Shop laptops, smartphones, power solutions, audio, accessories and smart gadgets in Nigeria. Clear Naira pricing, verified product information and nationwide delivery from Blazing Gadgets Hub.',
  og_default_image_url: null,
  ga_tracking_id: null,
  fb_pixel_id: null,
  search_console_meta: null,
  robots_txt:
    'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /account/\nDisallow: /cart\nDisallow: /checkout/\nDisallow: /order-confirmation/\nDisallow: /order-lookup',
  updated_at: new Date(0).toISOString(),
};

function nullIfEmpty(value: unknown): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed ? trimmed : null;
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() || fallback : fallback;
}

/** Validation shared by the settings autosave hook, manual Save and API route. */
export function validateSiteSettings(input: Partial<SiteSettings> | null | undefined): string | null {
  if (!text(input?.contact_phone)) return 'Business phone number is required.';
  if (!text(input?.contact_email)) return 'Contact email is required.';
  return null;
}

/** Whitelisted, trimmed payload for the single site_settings row. */
export function buildSiteSettingsPayload(input: Partial<SiteSettings>) {
  return {
    site_name: text(input.site_name, 'Blazing Gadgets Hub'),
    tagline: text(input.tagline, 'Smart Tech. Better Life.'),
    logo_url: nullIfEmpty(input.logo_url),
    logo_inverted_url: nullIfEmpty(input.logo_inverted_url),
    favicon_url: nullIfEmpty(input.favicon_url),
    contact_email: text(input.contact_email),
    contact_phone: text(input.contact_phone),
    whatsapp_number: nullIfEmpty(input.whatsapp_number),
    whatsapp_enquiry_template:
      text(input.whatsapp_enquiry_template) ||
      DEFAULT_SITE_SETTINGS.whatsapp_enquiry_template,
    business_address: text(input.business_address),
    business_hours: nullIfEmpty(input.business_hours),
    currency_code: text(input.currency_code, 'NGN').toUpperCase(),
    currency_symbol: text(input.currency_symbol, '₦'),
    tax_rate: Number(input.tax_rate) || 0,
    tax_inclusive: Boolean(input.tax_inclusive),
    announcement_bar_active: Boolean(input.announcement_bar_active),
    announcement_bar_text: text(input.announcement_bar_text),
    announcement_bar_link: nullIfEmpty(input.announcement_bar_link),
    announcement_bar_color:
      typeof input.announcement_bar_color === 'string' && input.announcement_bar_color.trim()
        ? input.announcement_bar_color.trim()
        : '#5B2E91',
    social_instagram: nullIfEmpty(input.social_instagram),
    social_facebook: nullIfEmpty(input.social_facebook),
    social_twitter: nullIfEmpty(input.social_twitter),
    social_tiktok: nullIfEmpty(input.social_tiktok),
    social_youtube: nullIfEmpty(input.social_youtube),
    paystack_enabled: input.paystack_enabled !== false,
    flutterwave_enabled: input.flutterwave_enabled !== false,
    bank_transfer_enabled: input.bank_transfer_enabled !== false,
    bank_name: nullIfEmpty(input.bank_name),
    bank_account_name: nullIfEmpty(input.bank_account_name),
    bank_account_number: nullIfEmpty(input.bank_account_number),
    bank_transfer_instructions: nullIfEmpty(input.bank_transfer_instructions),
    pay_on_delivery_enabled: input.pay_on_delivery_enabled !== false,
    pay_on_delivery_note: nullIfEmpty(input.pay_on_delivery_note),
  };
}

/** Validation shared by the SEO autosave hook, manual Save and API route. */
export function validateSeoSettings(input: Partial<SeoSettings> | null | undefined): string | null {
  const gaId = typeof input?.ga_tracking_id === 'string' ? input.ga_tracking_id.trim() : '';
  if (gaId && !/^G-[A-Z0-9]+$/i.test(gaId)) {
    return 'GA4 ID should look like G-XXXXXXXXXX (or leave blank).';
  }
  return null;
}

/** Whitelisted, trimmed payload for the single seo_settings row. */
export function buildSeoSettingsPayload(input: Partial<SeoSettings>) {
  return {
    meta_title_template: text(input.meta_title_template, DEFAULT_SEO_SETTINGS.meta_title_template),
    default_meta_description:
      text(input.default_meta_description) || DEFAULT_SEO_SETTINGS.default_meta_description,
    og_default_image_url: nullIfEmpty(input.og_default_image_url),
    ga_tracking_id: nullIfEmpty(input.ga_tracking_id),
    fb_pixel_id: nullIfEmpty(input.fb_pixel_id),
    search_console_meta: nullIfEmpty(input.search_console_meta),
    robots_txt: text(input.robots_txt) || DEFAULT_SEO_SETTINGS.robots_txt,
    updated_at: new Date().toISOString(),
  };
}
