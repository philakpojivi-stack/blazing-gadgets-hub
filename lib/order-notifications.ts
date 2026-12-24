import { createAdminClient } from '@/lib/supabase/admin';
import { getSiteSettings } from '@/lib/data';
import { getBusinessEmail, sendEmail } from '@/lib/email';
import {
  renderOrderEmail,
  type OrderEmailItem,
  type OrderEmailOrder,
} from '@/lib/email-templates';

export interface OrderNotificationResult {
  ok: boolean;
  adminOk: boolean;
  customerOk: boolean;
  skipped?: boolean;
  error?: string;
}

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.blazinggadgetshub.com.ng').replace(
    /\/+$/,
    ''
  );
}

function isDeliverableEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/**
 * Emails the store inbox (and, best-effort, the customer) about an order.
 * - event "placed": Pay on Delivery and Bank Transfer orders as soon as they are created.
 * - event "paid": when payment is confirmed (gateways, manual confirmation, free orders).
 *
 * Never throws: email issues must not break checkout or payment confirmation.
 */
export async function sendOrderNotificationEmail(
  orderId: string,
  event: 'placed' | 'paid' = 'placed'
): Promise<OrderNotificationResult> {
  try {
    const admin = createAdminClient();
    const { data: orderRow, error } = await admin
      .from('orders')
      .select('*, items:order_items(*)')
      .eq('id', orderId)
      .maybeSingle();

    if (error || !orderRow) {
      console.error('[order-email] Could not load order for notification:', error);
      return {
        ok: false,
        adminOk: false,
        customerOk: false,
        error: 'Order not found for notification.',
      };
    }

    const settings = await getSiteSettings();
    const baseUrl = getSiteUrl();
    const orderNumber = String(orderRow.order_number || '');
    const publicToken = String(orderRow.public_token || '');
    const orderUrl = `${baseUrl}/order-confirmation/${orderNumber}?token=${publicToken}`;
    const adminOrderUrl = `${baseUrl}/admin/orders`;

    const rawItems = Array.isArray(orderRow.items) ? orderRow.items : [];
    const items: OrderEmailItem[] = rawItems.map((item: Record<string, unknown>) => ({
      title: String(item.title || 'Item'),
      quantity: Number(item.quantity) || 0,
      unit_price: Number(item.unit_price) || 0,
      line_total: Number(item.line_total) || 0,
      variant_info:
        item.variant_info === null || item.variant_info === undefined
          ? null
          : String(item.variant_info),
    }));

    const emailOrder: OrderEmailOrder = {
      order_number: orderNumber,
      created_at: orderRow.created_at ? String(orderRow.created_at) : null,
      email: orderRow.email ? String(orderRow.email) : null,
      total: Number(orderRow.total) || 0,
      subtotal: Number(orderRow.subtotal) || 0,
      shipping_cost: Number(orderRow.shipping_cost) || 0,
      discount_amount: Number(orderRow.discount_amount) || 0,
      tax_amount: Number(orderRow.tax_amount) || 0,
      coupon_code: orderRow.coupon_code ? String(orderRow.coupon_code) : null,
      payment_status: orderRow.payment_status ? String(orderRow.payment_status) : null,
      payment_provider: orderRow.payment_provider ? String(orderRow.payment_provider) : null,
      payment_reference: orderRow.payment_reference ? String(orderRow.payment_reference) : null,
      shipping_method: orderRow.shipping_method ? String(orderRow.shipping_method) : null,
      shipping_address:
        orderRow.shipping_address && typeof orderRow.shipping_address === 'object'
          ? (orderRow.shipping_address as Record<string, unknown>)
          : {},
      notes: orderRow.notes ? String(orderRow.notes) : null,
    };

    const businessEmail = getBusinessEmail(settings.contact_email);
    const adminRecipientSet = new Set<string>();
    if (isDeliverableEmail(businessEmail)) {
      adminRecipientSet.add(businessEmail.toLowerCase());
    }

    // Also include all admin account emails from profiles so every admin receives new orders.
    try {
      const { data: adminProfiles } = await admin
        .from('profiles')
        .select('email')
        .eq('role', 'admin');
      if (Array.isArray(adminProfiles)) {
        for (const row of adminProfiles) {
          const addr = String((row as { email?: string | null }).email || '')
            .trim()
            .toLowerCase();
          if (addr && isDeliverableEmail(addr)) {
            adminRecipientSet.add(addr);
          }
        }
      }
    } catch {
      // Non-fatal: fall back to businessEmail only.
    }

    const adminRecipients = Array.from(adminRecipientSet);
    const shared = {
      order: emailOrder,
      items,
      event,
      settings,
      orderUrl,
      adminOrderUrl,
      siteUrl: baseUrl,
    };

    const adminMessage = renderOrderEmail({ ...shared, forCustomer: false });
    const adminResult =
      adminRecipients.length > 0
        ? await sendEmail({
            to: adminRecipients,
            replyTo: emailOrder.email || undefined,
            subject: adminMessage.subject,
            html: adminMessage.html,
            text: adminMessage.text,
          })
        : { ok: false, skipped: true, error: 'No deliverable admin email configured.' };

    // Best-effort customer receipt. Skip when the customer email is already
    // an admin inbox that received the admin notification.
    let customerOk = false;
    const customerEmail = String(orderRow.email || '').trim().toLowerCase();
    if (
      customerEmail &&
      isDeliverableEmail(customerEmail) &&
      !adminRecipientSet.has(customerEmail)
    ) {
      const customerMessage = renderOrderEmail({ ...shared, forCustomer: true });
      const customerResult = await sendEmail({
        to: customerEmail,
        replyTo: settings.contact_email || businessEmail,
        subject: customerMessage.subject,
        html: customerMessage.html,
        text: customerMessage.text,
      });
      customerOk = customerResult.ok;
    }

    console.info(
      `[order-email] ${event} ${orderNumber}: business=${adminResult.ok ? 'sent' : adminResult.error || 'failed'} customer=${customerOk ? 'sent' : 'not sent'}`
    );

    return {
      ok: adminResult.ok,
      adminOk: adminResult.ok,
      customerOk,
      skipped: adminResult.skipped,
      error: adminResult.ok ? undefined : adminResult.error,
    };
  } catch (err) {
    console.error('[order-email] Failed to send order notification:', err);
    return {
      ok: false,
      adminOk: false,
      customerOk: false,
      error: err instanceof Error ? err.message : 'Order notification failed.',
    };
  }
}
