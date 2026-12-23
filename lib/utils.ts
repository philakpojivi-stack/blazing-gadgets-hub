import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AvailabilityStatus, Product, SiteSettings } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const DEFAULT_CURRENCY_SYMBOLS: Record<string, string> = {
  NGN: '₦',
  USD: '$',
  GBP: '£',
  EUR: '€',
  GHS: 'GH₵',
  KES: 'KSh',
};

export function formatCurrency(
  amount: number,
  currencySymbol = '₦',
  currencyCode = 'NGN'
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const symbol =
    currencySymbol || DEFAULT_CURRENCY_SYMBOLS[currencyCode] || currencyCode || '₦';
  const fractionDigits = Number.isInteger(safeAmount) ? 0 : 2;
  try {
    const formatted = new Intl.NumberFormat('en-NG', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: 2,
    }).format(Math.abs(safeAmount));
    return `${safeAmount < 0 ? '-' : ''}${symbol}${formatted}`;
  } catch {
    return `${safeAmount < 0 ? '-' : ''}${symbol}${Math.abs(safeAmount).toFixed(fractionDigits)}`;
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isSaleActive(
  product: Pick<Product, 'sale_price' | 'sale_start' | 'sale_end'>
): boolean {
  if (!product.sale_price || product.sale_price <= 0) return false;
  const now = Date.now();
  if (product.sale_start && new Date(product.sale_start).getTime() > now) return false;
  if (product.sale_end && new Date(product.sale_end).getTime() < now) return false;
  return true;
}

export function getEffectivePrice(
  product: Pick<Product, 'price' | 'sale_price' | 'sale_start' | 'sale_end'>
): number {
  return isSaleActive(product) && product.sale_price ? product.sale_price : product.price;
}

export function getDiscountPercentage(price: number, salePrice: number | null): number {
  if (!salePrice || salePrice >= price || price <= 0) return 0;
  return Math.round(((price - salePrice) / price) * 100);
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return `${str.slice(0, maxLength).trimEnd()}…`;
}

export type AvailabilityTone = 'success' | 'warning' | 'neutral';

export function getAvailabilityInfo(product: {
  availability_status?: AvailabilityStatus | null;
  stock_quantity?: number;
  track_inventory?: boolean;
  allow_backorders?: boolean;
}): {
  status: AvailabilityStatus;
  label: string;
  shortLabel: string;
  description: string;
  tone: AvailabilityTone;
  purchasable: boolean;
} {
  const raw = product.availability_status || 'in_stock';
  if (raw === 'out_of_stock') {
    return {
      status: 'out_of_stock',
      label: 'Out of Stock',
      shortLabel: 'Out of stock',
      description: 'This item is currently unavailable. Contact support to ask about the next restock.',
      tone: 'neutral',
      purchasable: false,
    };
  }

  if (raw === 'supplier_available') {
    return {
      status: 'supplier_available',
      label: 'Supplier Available',
      shortLabel: 'Supplier available',
      description:
        'Sourced from a verified supplier. We confirm stock and delivery timing with you after you order.',
      tone: 'warning',
      purchasable: true,
    };
  }

  if (
    product.track_inventory &&
    (product.stock_quantity ?? 0) <= 0 &&
    !product.allow_backorders
  ) {
    return {
      status: 'out_of_stock',
      label: 'Out of Stock',
      shortLabel: 'Out of stock',
      description: 'This item is currently unavailable. Contact support to ask about the next restock.',
      tone: 'neutral',
      purchasable: false,
    };
  }

  return {
    status: 'in_stock',
    label: 'In Stock',
    shortLabel: 'In stock',
    description: 'Available from our local stock and ready for order processing.',
    tone: 'success',
    purchasable: true,
  };
}

export function isProductPurchasable(product: Product): boolean {
  return getAvailabilityInfo(product).purchasable;
}

export function getShippingCostForMethod(
  methodPrice: number,
  subtotal: number,
  freeShippingThreshold: number | null
): number {
  if (
    freeShippingThreshold !== null &&
    freeShippingThreshold !== undefined &&
    subtotal >= freeShippingThreshold
  ) {
    return 0;
  }
  return methodPrice;
}

export function getPublicSettingsForWhatsApp(settings: Pick<SiteSettings, 'whatsapp_number'>): boolean {
  return Boolean(settings.whatsapp_number && settings.whatsapp_number.trim());
}

export function normalizeNigerianPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('234')) return digits;
  if (digits.startsWith('0')) return `234${digits.slice(1)}`;
  if (digits.length === 10) return `234${digits}`;
  return digits;
}

export const DEFAULT_WHATSAPP_TEMPLATE =
  'Hello Blazing Gadgets Hub, I am interested in {product}. Kindly confirm availability, current price and delivery options.';

export function buildProductEnquiryMessage(
  settings: Pick<SiteSettings, 'whatsapp_enquiry_template' | 'site_name'>,
  productTitle: string
): string {
  const template = settings.whatsapp_enquiry_template?.trim() || DEFAULT_WHATSAPP_TEMPLATE;
  return template.replace(/\{product\}/g, productTitle);
}

export function buildWhatsAppUrl(
  settings: Pick<SiteSettings, 'whatsapp_number'>,
  message?: string
): string | null {
  if (!settings.whatsapp_number) return null;
  const number = normalizeNigerianPhoneForWhatsApp(settings.whatsapp_number);
  if (!number) return null;
  return `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function buildWhatsAppEnquiryUrl(
  settings: Pick<SiteSettings, 'whatsapp_number' | 'whatsapp_enquiry_template' | 'site_name'>,
  productTitle: string
): string | null {
  return buildWhatsAppUrl(settings, buildProductEnquiryMessage(settings, productTitle));
}

export interface PayOnDeliveryMessageInput {
  siteName: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  email?: string | null;
  alternatePhone?: string | null;
  address?: string | null;
  city?: string | null;
  lga?: string | null;
  state?: string | null;
  landmark?: string | null;
  preferredTime?: string | null;
  deliveryInstructions?: string | null;
  items: { title: string; quantity: number; lineTotal: number }[];
  subtotal?: number | null;
  shippingCost?: number | null;
  total: number;
  currencySymbol?: string;
  confirmationUrl?: string | null;
}

/**
 * Builds the WhatsApp message that is pre-filled when a customer submits the
 * Pay on Delivery form. Sent to the store's configured WhatsApp number.
 */
export function buildPayOnDeliveryWhatsAppMessage(input: PayOnDeliveryMessageInput): string {
  const symbol = input.currencySymbol || '₦';
  const fmt = (value: number) => formatCurrency(value, symbol, 'NGN');
  const lines: string[] = [];

  lines.push(`Hello ${input.siteName}, I have placed a *Pay on Delivery* order.`);
  lines.push('');
  lines.push(`*Order Number:* ${input.orderNumber}`);
  lines.push('');
  lines.push('*Items:*');
  for (const item of input.items) {
    lines.push(`• ${item.title} × ${item.quantity} — ${fmt(item.lineTotal)}`);
  }
  lines.push('');
  if (input.subtotal !== undefined && input.subtotal !== null) {
    lines.push(`Subtotal: ${fmt(input.subtotal)}`);
  }
  if (input.shippingCost !== undefined && input.shippingCost !== null) {
    lines.push(`Delivery: ${input.shippingCost === 0 ? 'Free' : fmt(input.shippingCost)}`);
  }
  lines.push(`*Total to pay on delivery: ${fmt(input.total)}*`);
  lines.push('');
  lines.push('*Delivery Details:*');
  lines.push(`Name: ${input.customerName}`);
  lines.push(`Phone: ${input.phone}`);
  if (input.alternatePhone) lines.push(`Alternate phone: ${input.alternatePhone}`);
  if (input.email) lines.push(`Email: ${input.email}`);
  const addressParts = [
    input.address,
    input.landmark ? `Landmark: ${input.landmark}` : '',
    [input.city, input.lga, input.state].filter(Boolean).join(', '),
  ].filter(Boolean);
  if (addressParts.length > 0) lines.push(`Address: ${addressParts.join(' — ')}`);
  if (input.preferredTime) lines.push(`Preferred delivery time: ${input.preferredTime}`);
  if (input.deliveryInstructions) lines.push(`Notes: ${input.deliveryInstructions}`);
  lines.push('');
  lines.push('Please confirm my delivery. Thank you!');
  if (input.confirmationUrl) {
    lines.push('');
    lines.push(`Order summary: ${input.confirmationUrl}`);
  }
  return lines.join('\n');
}

export interface BankTransferDetails {
  payerName: string | null;
  transferReference: string | null;
  proofUrl: string | null;
  note: string | null;
  submittedAt: string | null;
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/**
 * Reads bank-transfer submission details from a payments.metadata object.
 * The customer submission route stores them under `metadata.bank_transfer`;
 * older records may have flat `transfer_*` keys, so both shapes are supported.
 */
export function getBankTransferDetails(metadata: unknown): BankTransferDetails {
  const root =
    metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>) : {};
  const nested =
    root.bank_transfer && typeof root.bank_transfer === 'object'
      ? (root.bank_transfer as Record<string, unknown>)
      : {};
  return {
    payerName:
      asNonEmptyString(nested.payer_name) || asNonEmptyString(root.transfer_payer_name),
    transferReference:
      asNonEmptyString(nested.transfer_reference) || asNonEmptyString(root.transfer_reference),
    proofUrl: asNonEmptyString(nested.proof_url) || asNonEmptyString(root.transfer_proof_url),
    note: asNonEmptyString(nested.note) || asNonEmptyString(root.transfer_note),
    submittedAt:
      asNonEmptyString(nested.submitted_at) || asNonEmptyString(root.transfer_submitted_at),
  };
}

export const NIGERIAN_STATES = [
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'FCT - Abuja',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
] as const;

/** Strip everything but digits from a phone number. */
export function phoneDigits(value: string): string {
  return (value || '').replace(/\D/g, '');
}

/**
 * True when a sign-in identifier looks like a phone number rather than an email.
 * Accepts 0803…, 234803…, +234 803…, 803 123 4567 and 10–15 digit inputs.
 */
export function looksLikePhone(value: string): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed || trimmed.includes('@') || /[a-z]/i.test(trimmed)) return false;
  if (!/^[+\d\s()\-]+$/.test(trimmed)) return false;
  const digits = phoneDigits(trimmed);
  return digits.length >= 10 && digits.length <= 15;
}

/** Normalise a Nigerian phone number to its last 10 significant digits. */
export function phoneKey(value: string): string {
  const digits = phoneDigits(value);
  return digits.length > 10 ? digits.slice(-10) : digits;
}
