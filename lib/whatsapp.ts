import { normalizeNigerianPhoneForWhatsApp } from '@/lib/utils';
import type { SiteSettings } from '@/types';

export function resolveStoreWhatsAppNumber(
  settings: Pick<SiteSettings, 'whatsapp_number' | 'contact_phone'>
): string | null {
  const candidates = [
    settings.whatsapp_number,
    process.env.WHATSAPP_ADMIN_NUMBER,
    settings.contact_phone,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const normalized = normalizeNigerianPhoneForWhatsApp(raw);
    if (normalized) return normalized;
  }
  return null;
}

export interface WhatsAppDeliveryResult {
  sentViaCloudApi: boolean;
  sentViaWebhook: boolean;
  recipientNumber: string | null;
}

/**
 * Sends a Pay on Delivery order notification to the store owner's WhatsApp number
 * via WhatsApp Cloud API and/or a configured webhook (e.g. WACRM / Make / n8n).
 * Never throws so order placement always succeeds.
 */
export async function sendWhatsAppOrderNotification(params: {
  settings: Pick<SiteSettings, 'whatsapp_number' | 'contact_phone'>;
  message: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  total: number;
}): Promise<WhatsAppDeliveryResult> {
  const recipientNumber = resolveStoreWhatsAppNumber(params.settings);
  let sentViaCloudApi = false;
  let sentViaWebhook = false;

  const cloudToken = (process.env.WHATSAPP_CLOUD_API_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();

  if (cloudToken && phoneNumberId && recipientNumber) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cloudToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: recipientNumber,
            type: 'text',
            text: { body: params.message },
          }),
        }
      );
      sentViaCloudApi = res.ok;
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.error('WhatsApp Cloud API error:', res.status, errText);
      }
    } catch (err) {
      console.error('WhatsApp Cloud API request failed:', err);
    }
  }

  const webhookUrl = (process.env.WHATSAPP_WEBHOOK_URL || '').trim();
  if (webhookUrl && recipientNumber) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'order.pay_on_delivery',
          to: recipientNumber,
          orderNumber: params.orderNumber,
          customerName: params.customerName,
          customerPhone: params.customerPhone,
          total: params.total,
          message: params.message,
        }),
      });
      sentViaWebhook = res.ok;
    } catch (err) {
      console.error('WhatsApp webhook request failed:', err);
    }
  }

  return { sentViaCloudApi, sentViaWebhook, recipientNumber };
}
