function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value: unknown): string {
  return escapeHtml(value).replace(/\n/g, ' ');
}

function formatMoney(value: number | null | undefined, symbol = '₦'): string {
  const amount = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `${symbol}${amount.toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateLabel(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return date.toLocaleString('en-NG', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Africa/Lagos',
    });
  } catch {
    return date.toISOString();
  }
}

function normaliseUrl(value?: string | null): string {
  return (value || 'https://www.blazinggadgetshub.com.ng').replace(/\/+$/, '');
}

export type PaymentProviderKey =
  | 'paystack'
  | 'flutterwave'
  | 'bank_transfer'
  | 'pay_on_delivery'
  | 'manual'
  | string;

export function paymentMethodLabel(provider?: PaymentProviderKey | null): string {
  switch ((provider || '').toLowerCase()) {
    case 'paystack':
      return 'Paystack';
    case 'flutterwave':
      return 'Flutterwave';
    case 'bank_transfer':
      return 'Bank Transfer';
    case 'pay_on_delivery':
      return 'Pay on Delivery';
    default:
      return 'Manual payment';
  }
}

interface EmailShellInput {
  siteName: string;
  preheader: string;
  heading: string;
  introHtml?: string;
  bodyHtml: string;
  footerNote?: string;
}

function renderEmailShell(input: EmailShellInput): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(input.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F1F8;color:#1F1B24;font-family:Inter,'Segoe UI',Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(input.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F1F8;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E7E0F0;">
          <tr>
            <td style="background-color:#5B2E91;padding:22px 28px;">
              <div style="font-family:Manrope,'Segoe UI',Arial,sans-serif;font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.01em;">${escapeHtml(input.siteName)}</div>
              <div style="height:3px;width:56px;background-color:#D4AF37;border-radius:2px;margin-top:8px;"></div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 10px;font-family:Manrope,'Segoe UI',Arial,sans-serif;font-size:23px;line-height:1.25;font-weight:800;color:#1F1B24;letter-spacing:-0.015em;">${escapeHtml(input.heading)}</h1>
              ${input.introHtml ? `<div style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#5F586B;">${input.introHtml}</div>` : ''}
              ${input.bodyHtml}
              ${input.footerNote ? `<p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#7A7286;">${input.footerNote}</p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="background-color:#fafafa;border-top:1px solid #EEE8F6;padding:16px 28px;font-size:11.5px;line-height:1.6;color:#7A7286;">
              This message was sent automatically by ${escapeHtml(input.siteName)}. Replies to this email go to the customer where applicable.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/* -------------------------------------------------------------------------- */
/* Contact enquiry                                                            */
/* -------------------------------------------------------------------------- */

export interface ContactEmailData {
  name: string;
  email: string;
  subject?: string | null;
  message: string;
  submittedAt?: string | null;
  siteName?: string | null;
  siteUrl?: string | null;
}

export function renderContactEnquiryEmail(data: ContactEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const siteName = (data.siteName || 'Blazing Gadgets Hub').trim();
  const siteUrl = normaliseUrl(data.siteUrl);
  const subjectLine = (data.subject || '').trim();
  const received = formatDateLabel(data.submittedAt) || formatDateLabel(new Date().toISOString()) || '';
  const subject = `New website enquiry from ${data.name}${subjectLine ? `: ${subjectLine}` : ''}`;

  const detailsRows = [
    ['Name', data.name],
    ['Email', data.email],
    ['Subject', subjectLine || 'General enquiry'],
    ['Received', received],
  ]
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:7px 0;font-size:12px;font-weight:600;color:#7A7286;width:96px;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:7px 0;font-size:14px;color:#1F1B24;vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('');

  const bodyHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#fafafa;border:1px solid #EEE8F6;border-radius:12px;padding:6px 16px;margin:0 0 18px;">
      ${detailsRows}
    </table>
    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5B2E91;margin:0 0 8px;">Message</div>
    <div style="background-color:#FFFFFF;border:1px solid #E7E0F0;border-left:4px solid #D4AF37;border-radius:10px;padding:16px;font-size:14px;line-height:1.7;color:#1F1B24;white-space:pre-wrap;">${escapeHtml(data.message)}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:22px;">
      <tr>
        <td style="border-radius:10px;background-color:#5B2E91;">
          <a href="mailto:${escapeAttr(data.email)}?subject=${encodeURIComponent(`Re: ${subjectLine || 'Your enquiry to ' + siteName}`)}" style="display:inline-block;padding:12px 20px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">Reply to ${escapeHtml(data.name)}</a>
        </td>
      </tr>
    </table>
  `;

  const html = renderEmailShell({
    siteName,
    preheader: `${data.name}: ${subjectLine || data.message.slice(0, 90)}`,
    heading: 'New contact form enquiry',
    introHtml: `A customer just submitted the contact form on <a href="${escapeAttr(siteUrl)}" style="color:#5B2E91;font-weight:600;">${escapeHtml(siteUrl.replace(/^https?:\/\//, ''))}</a>. Reply directly to this email to respond to them.`,
    bodyHtml,
    footerNote: `Customer email: ${escapeHtml(data.email)}`,
  });

  const text = [
    `New contact form enquiry — ${siteName}`,
    '',
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Subject: ${subjectLine || 'General enquiry'}`,
    received ? `Received: ${received}` : '',
    '',
    'Message:',
    data.message,
    '',
    `Reply to: ${data.email}`,
  ]
    .filter((line) => line !== '')
    .join('\n');

  return { subject, html, text };
}

/* -------------------------------------------------------------------------- */
/* Orders                                                                     */
/* -------------------------------------------------------------------------- */

export interface OrderEmailItem {
  title: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  variant_info?: string | null;
}

export interface OrderEmailOrder {
  order_number: string;
  created_at?: string | null;
  email?: string | null;
  total: number;
  subtotal?: number | null;
  shipping_cost?: number | null;
  discount_amount?: number | null;
  tax_amount?: number | null;
  coupon_code?: string | null;
  payment_status?: string | null;
  payment_provider?: PaymentProviderKey | null;
  payment_reference?: string | null;
  shipping_method?: string | null;
  shipping_address?: Record<string, unknown> | null;
  notes?: string | null;
}

export interface OrderEmailSettings {
  site_name?: string | null;
  currency_symbol?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  whatsapp_number?: string | null;
  bank_name?: string | null;
  bank_account_name?: string | null;
  bank_account_number?: string | null;
  bank_transfer_instructions?: string | null;
  pay_on_delivery_note?: string | null;
}

export interface OrderEmailInput {
  order: OrderEmailOrder;
  items: OrderEmailItem[];
  event: 'placed' | 'paid';
  settings: OrderEmailSettings;
  orderUrl: string;
  adminOrderUrl?: string;
  siteUrl?: string;
  forCustomer?: boolean;
}

function addressValue(address: Record<string, unknown> | null | undefined, key: string): string {
  const value = address && typeof address === 'object' ? address[key] : '';
  return typeof value === 'string' ? value.trim() : '';
}

function renderDetailRows(rows: Array<[string, string]>, labelWidth = 132): string {
  return rows
    .filter(([, value]) => value.trim().length > 0)
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:6px 0;font-size:12px;font-weight:600;color:#7A7286;width:${labelWidth}px;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:6px 0;font-size:13.5px;line-height:1.55;color:#1F1B24;vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('');
}

function renderSection(title: string, innerHtml: string): string {
  return `
    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5B2E91;margin:22px 0 8px;">${escapeHtml(title)}</div>
    ${innerHtml}
  `;
}

function renderItemsTableHtml(items: OrderEmailItem[], symbol: string): string {
  const rows = items
    .map((item) => {
      const qty = Number(item.quantity) || 0;
      return `
        <tr>
          <td style="padding:10px 8px 10px 0;border-bottom:1px solid #EEE8F6;font-size:13.5px;line-height:1.45;color:#1F1B24;vertical-align:top;">
            <strong style="font-weight:650;">${escapeHtml(item.title)}</strong>
            ${item.variant_info ? `<div style="font-size:12px;color:#7A7286;margin-top:2px;">${escapeHtml(item.variant_info)}</div>` : ''}
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #EEE8F6;font-size:13px;color:#1F1B24;text-align:center;vertical-align:top;white-space:nowrap;">${escapeHtml(qty)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #EEE8F6;font-size:13px;color:#5F586B;text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(formatMoney(item.unit_price, symbol))}</td>
          <td style="padding:10px 0 10px 8px;border-bottom:1px solid #EEE8F6;font-size:13px;font-weight:650;color:#1F1B24;text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(formatMoney(item.line_total, symbol))}</td>
        </tr>`;
    })
    .join('');

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        <th align="left" style="padding:0 8px 8px 0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#7A7286;border-bottom:1px solid #D9D1E6;">Item</th>
        <th align="center" style="padding:0 8px 8px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#7A7286;border-bottom:1px solid #D9D1E6;">Qty</th>
        <th align="right" style="padding:0 8px 8px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#7A7286;border-bottom:1px solid #D9D1E6;">Unit</th>
        <th align="right" style="padding:0 0 8px 8px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#7A7286;border-bottom:1px solid #D9D1E6;">Total</th>
      </tr>
      ${rows}
    </table>
  `;
}

function renderTotalsHtml(order: OrderEmailOrder, symbol: string): string {
  const row = (label: string, value: string, strong = false) => `
    <tr>
      <td style="padding:4px 0;font-size:${strong ? '15px' : '13px'};font-weight:${strong ? '750' : '500'};color:${strong ? '#1F1B24' : '#5F586B'};">${escapeHtml(label)}</td>
      <td align="right" style="padding:4px 0;font-size:${strong ? '17px' : '13px'};font-weight:${strong ? '800' : '600'};color:${strong ? '#5B2E91' : '#1F1B24'};">${escapeHtml(value)}</td>
    </tr>`;

  const subtotal = Number(order.subtotal ?? 0);
  const shipping = Number(order.shipping_cost ?? 0);
  const discount = Number(order.discount_amount ?? 0);
  const tax = Number(order.tax_amount ?? 0);

  const rows = [
    row('Subtotal', formatMoney(subtotal, symbol)),
    discount > 0
      ? row(`Discount${order.coupon_code ? ` (${order.coupon_code})` : ''}`, `-${formatMoney(discount, symbol)}`)
      : '',
    row('Delivery', shipping <= 0 ? 'Free' : formatMoney(shipping, symbol)),
    tax > 0 ? row('Tax', formatMoney(tax, symbol)) : '',
  ]
    .filter(Boolean)
    .join('');

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px;">
      ${rows}
      <tr><td colspan="2" style="height:1px;line-height:1px;font-size:1px;border-top:1px solid #D9D1E6;padding-top:6px;">&nbsp;</td></tr>
      ${row('Order total', formatMoney(order.total, symbol), true)}
    </table>
  `;
}

function renderButton(label: string, href: string): string {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:22px;">
      <tr>
        <td style="border-radius:10px;background-color:#5B2E91;">
          <a href="${escapeAttr(href)}" style="display:inline-block;padding:12px 20px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">${escapeHtml(label)}</a>
        </td>
      </tr>
    </table>
  `;
}

export function renderOrderEmail(input: OrderEmailInput): {
  subject: string;
  html: string;
  text: string;
} {
  const { order, items, event, settings } = input;
  const forCustomer = Boolean(input.forCustomer);
  const siteName = (settings.site_name || 'Blazing Gadgets Hub').trim();
  const siteUrl = normaliseUrl(input.siteUrl);
  const symbol = settings.currency_symbol || '₦';
  const providerLabel = paymentMethodLabel(order.payment_provider);
  const provider = (order.payment_provider || '').toLowerCase();
  const address = order.shipping_address || {};
  const created = formatDateLabel(order.created_at);

  const customerName = addressValue(address, 'full_name') || 'Customer';
  const customerEmail = (order.email || '').trim() || addressValue(address, 'email');
  const customerPhone = addressValue(address, 'phone');
  const alternatePhone = addressValue(address, 'alternate_phone');
  const landmark = addressValue(address, 'landmark');
  const preferredTime = addressValue(address, 'preferred_delivery_time');
  const addressLines = [
    addressValue(address, 'address_line1'),
    addressValue(address, 'address_line2'),
    [addressValue(address, 'city'), addressValue(address, 'lga'), addressValue(address, 'state')]
      .filter(Boolean)
      .join(', '),
    addressValue(address, 'country') || 'Nigeria',
  ].filter(Boolean);
  const deliveryAddress = addressLines.join(', ');

  const badge =
    event === 'paid'
      ? { text: 'PAYMENT CONFIRMED', bg: '#E8F7EE', fg: '#15803D' }
      : provider === 'pay_on_delivery'
      ? { text: 'PAY ON DELIVERY', bg: '#F1EBF8', fg: '#5B2E91' }
      : provider === 'bank_transfer'
      ? { text: 'AWAITING BANK TRANSFER', bg: '#FEF7E0', fg: '#8A5A00' }
      : { text: providerLabel.toUpperCase(), bg: '#F1EBF8', fg: '#5B2E91' };

  const subjectPrefix = event === 'paid' ? 'Payment confirmed' : 'Order';
  const subject = forCustomer
    ? `${event === 'paid' ? 'Payment confirmed' : 'Order received'}: ${order.order_number} - ${siteName}`
    : event === 'paid'
    ? `Payment confirmed - order ${order.order_number} (${providerLabel}) - ${formatMoney(order.total, symbol)}`
    : provider === 'pay_on_delivery'
    ? `New Pay on Delivery order ${order.order_number} - ${formatMoney(order.total, symbol)}`
    : provider === 'bank_transfer'
    ? `New Bank Transfer order ${order.order_number} - ${formatMoney(order.total, symbol)} (awaiting payment)`
    : `New order ${order.order_number} - ${formatMoney(order.total, symbol)}`;

  const introHtml = forCustomer
    ? event === 'paid'
      ? `Hi ${escapeHtml(customerName)}, we have confirmed your payment for order <strong>${escapeHtml(order.order_number)}</strong>. Thank you for shopping with ${escapeHtml(siteName)}.`
      : provider === 'pay_on_delivery'
      ? `Hi ${escapeHtml(customerName)}, thank you for your order! We have received order <strong>${escapeHtml(order.order_number)}</strong> and our team will contact you shortly to confirm delivery.`
      : provider === 'bank_transfer'
      ? `Hi ${escapeHtml(customerName)}, thank you for your order! We have received order <strong>${escapeHtml(order.order_number)}</strong> and it is reserved while we await your bank transfer.`
      : `Hi ${escapeHtml(customerName)}, thank you for your order! We have received order <strong>${escapeHtml(order.order_number)}</strong>.`
    : event === 'paid'
    ? `Payment for order <strong>${escapeHtml(order.order_number)}</strong> has been confirmed. Review the order and prepare it for fulfilment.`
    : provider === 'pay_on_delivery'
    ? `A new <strong>Pay on Delivery</strong> order has been placed. The customer has been directed to WhatsApp to confirm delivery details.`
    : provider === 'bank_transfer'
    ? `A new <strong>Bank Transfer</strong> order is awaiting payment confirmation. Confirm the transfer in the admin dashboard once the funds arrive.`
    : `A new order has been placed on the store.`;

  const badgeHtml = `
    <div style="margin:0 0 16px;">
      <span style="display:inline-block;padding:6px 11px;border-radius:999px;background-color:${badge.bg};color:${badge.fg};font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;">${escapeHtml(badge.text)}</span>
      <div style="margin-top:10px;font-family:Manrope,'Segoe UI',Arial,sans-serif;font-size:28px;font-weight:800;color:#1F1B24;letter-spacing:-0.02em;">Order ${escapeHtml(order.order_number)}</div>
      ${created ? `<div style="margin-top:2px;font-size:12.5px;color:#7A7286;">Placed ${escapeHtml(created)} (WAT)</div>` : ''}
    </div>
  `;

  const itemsSection = renderSection('Items ordered', renderItemsTableHtml(items, symbol));

  const totalsBlock = `
    <div style="margin-top:12px;padding:14px 16px;background-color:#fafafa;border:1px solid #EEE8F6;border-radius:12px;">
      ${renderTotalsHtml(order, symbol)}
    </div>
  `;

  const customerRows: Array<[string, string]> = [
    ['Name', customerName],
    ['Email', customerEmail],
    ['Phone', customerPhone],
    ['Alternate phone', alternatePhone],
  ];
  const deliveryRows: Array<[string, string]> = [
    ['Recipient', customerName],
    ['Phone', customerPhone],
    ['Address', deliveryAddress],
    ['Landmark', landmark],
    ['Preferred time', preferredTime],
    ['Delivery method', order.shipping_method || ''],
    ['Instructions', addressValue(address, 'delivery_instructions')],
  ];

  let bankBlock = '';
  if (provider === 'bank_transfer' && settings.bank_name && settings.bank_account_number) {
    const bankRows: Array<[string, string]> = [
      ['Bank', settings.bank_name || ''],
      ['Account name', settings.bank_account_name || ''],
      ['Account number', settings.bank_account_number || ''],
      ['Payment reference', order.order_number],
    ];
    bankBlock = renderSection(
      forCustomer ? 'Bank transfer details' : 'Bank details on file',
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#fafafa;border:1px solid #EEE8F6;border-radius:12px;padding:6px 16px;">${renderDetailRows(bankRows)}</table>${
        settings.bank_transfer_instructions
          ? `<p style="margin:10px 0 0;font-size:13px;line-height:1.6;color:#5F586B;">${escapeHtml(settings.bank_transfer_instructions)}</p>`
          : ''
      }`
    );
  }

  let podBlock = '';
  if (provider === 'pay_on_delivery') {
    const podRows: Array<[string, string]> = [
      ['Amount due on delivery', formatMoney(order.total, symbol)],
      ['Alternate phone', alternatePhone],
      ['Landmark', landmark],
      ['Preferred delivery time', preferredTime],
      ['Delivery notes', addressValue(address, 'delivery_instructions')],
    ];
    const podNote =
      settings.pay_on_delivery_note ||
      'Please have the exact amount ready for the rider. Our team will confirm the delivery window before dispatch.';
    podBlock = renderSection(
      'Pay on Delivery',
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F1EBF8;border:1px solid #E1D5F0;border-radius:12px;padding:6px 16px;">${renderDetailRows(podRows)}</table>
       <p style="margin:10px 0 0;font-size:13px;line-height:1.6;color:#5F586B;">${escapeHtml(podNote)}</p>`
    );
  }

  const orderMetaRows: Array<[string, string]> = [
    [forCustomer ? 'Payment method' : 'Customer', forCustomer ? providerLabel : customerName],
    [forCustomer ? 'Payment status' : 'Customer email', forCustomer ? (event === 'paid' ? 'Paid' : 'Pending / due on delivery') : customerEmail],
    [forCustomer ? 'Order date' : 'Customer phone', forCustomer ? created || '' : customerPhone],
    ['Payment reference', order.payment_reference || ''],
  ];

  let bodyHtml = badgeHtml;

  if (forCustomer) {
    bodyHtml += renderSection('Order summary', renderDetailRows(orderMetaRows));
    bodyHtml += itemsSection;
    bodyHtml += totalsBlock;
    bodyHtml += podBlock;
    bodyHtml += bankBlock;
    if (deliveryRows.some(([, value]) => value.trim())) {
      bodyHtml += renderSection('Delivery details', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${renderDetailRows(deliveryRows)}</table>`);
    }
    bodyHtml += renderButton('View order summary', input.orderUrl);
    bodyHtml += `<p style="margin:16px 0 0;font-size:12.5px;line-height:1.6;color:#7A7286;">Need help? Reply to this email or contact us on ${escapeHtml(settings.contact_phone || settings.whatsapp_number || settings.contact_email || siteUrl.replace(/^https?:\/\//, ''))}.</p>`;
  } else {
    bodyHtml += renderSection('Customer', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#fafafa;border:1px solid #EEE8F6;border-radius:12px;padding:6px 16px;">${renderDetailRows(customerRows)}</table>`);
    bodyHtml += itemsSection;
    bodyHtml += totalsBlock;
    if (deliveryRows.some(([, value]) => value.trim())) {
      bodyHtml += renderSection('Delivery details', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${renderDetailRows(deliveryRows)}</table>`);
    }
    bodyHtml += podBlock;
    bodyHtml += bankBlock;
    if (order.notes) {
      bodyHtml += renderSection('Order notes', `<div style="background-color:#FEF7E0;border:1px solid #F4E3B2;border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.6;color:#5F4A1A;">${escapeHtml(order.notes)}</div>`);
    }
    bodyHtml += renderSection('Payment', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${renderDetailRows([
      ['Method', providerLabel],
      ['Status', order.payment_status || (event === 'paid' ? 'paid' : 'pending')],
      ['Reference', order.payment_reference || ''],
    ])}</table>`);
    const links: string[] = [];
    if (input.adminOrderUrl) links.push(`<a href="${escapeAttr(input.adminOrderUrl)}" style="color:#5B2E91;font-weight:600;text-decoration:underline;">Open admin orders</a>`);
    links.push(`<a href="${escapeAttr(input.orderUrl)}" style="color:#5B2E91;font-weight:600;text-decoration:underline;">View customer order summary</a>`);
    bodyHtml += `<p style="margin:20px 0 0;font-size:13px;line-height:1.7;color:#5F586B;">${links.join(' &nbsp;·&nbsp; ')}</p>`;
    bodyHtml += `<p style="margin:14px 0 0;font-size:12.5px;line-height:1.6;color:#7A7286;">Reply directly to this email to contact the customer${customerEmail ? ` at ${escapeHtml(customerEmail)}` : ''}.</p>`;
  }

  const html = renderEmailShell({
    siteName,
    preheader: `${subjectPrefix} ${order.order_number}: ${formatMoney(order.total, symbol)} - ${providerLabel}`,
    heading: forCustomer
      ? event === 'paid'
        ? 'Payment confirmed — thank you!'
        : 'We have received your order'
      : event === 'paid'
      ? 'Payment confirmed'
      : provider === 'pay_on_delivery'
      ? 'New Pay on Delivery order'
      : provider === 'bank_transfer'
      ? 'New Bank Transfer order'
      : 'New order received',
    introHtml,
    bodyHtml,
    footerNote: forCustomer
      ? `Order summary: ${escapeHtml(input.orderUrl)}`
      : `Store: ${escapeHtml(siteUrl)} · Business inbox: ${escapeHtml(settings.contact_email || '')}`,
  });

  const textLines: string[] = [
    forCustomer
      ? event === 'paid'
        ? `Payment confirmed for order ${order.order_number} - ${siteName}`
        : `Order received: ${order.order_number} - ${siteName}`
      : event === 'paid'
      ? `Payment confirmed - order ${order.order_number}`
      : `New ${providerLabel} order ${order.order_number}`,
    '',
    `Customer: ${customerName}`,
    customerEmail ? `Email: ${customerEmail}` : '',
    customerPhone ? `Phone: ${customerPhone}` : '',
    created ? `Placed: ${created} (WAT)` : '',
    `Payment method: ${providerLabel}`,
    `Payment status: ${order.payment_status || (event === 'paid' ? 'paid' : 'pending')}`,
    order.payment_reference ? `Payment reference: ${order.payment_reference}` : '',
    '',
    'Items:',
    ...items.map(
      (item) =>
        `- ${item.title}${item.variant_info ? ` (${item.variant_info})` : ''} x ${item.quantity} = ${formatMoney(item.line_total, symbol)}`
    ),
    '',
    `Subtotal: ${formatMoney(order.subtotal ?? 0, symbol)}`,
    Number(order.discount_amount || 0) > 0
      ? `Discount: -${formatMoney(order.discount_amount, symbol)}`
      : '',
    `Delivery: ${Number(order.shipping_cost || 0) <= 0 ? 'Free' : formatMoney(order.shipping_cost, symbol)}`,
    `Total: ${formatMoney(order.total, symbol)}`,
    '',
    `Delivery address: ${deliveryAddress}`,
    order.shipping_method ? `Delivery method: ${order.shipping_method}` : '',
    alternatePhone ? `Alternate phone: ${alternatePhone}` : '',
    landmark ? `Landmark: ${landmark}` : '',
    preferredTime ? `Preferred delivery time: ${preferredTime}` : '',
    addressValue(address, 'delivery_instructions')
      ? `Delivery instructions: ${addressValue(address, 'delivery_instructions')}`
      : '',
    order.notes ? `Order notes: ${order.notes}` : '',
    provider === 'pay_on_delivery' ? `Amount due on delivery: ${formatMoney(order.total, symbol)}` : '',
    '',
    `Order summary: ${input.orderUrl}`,
    input.adminOrderUrl && !forCustomer ? `Admin orders: ${input.adminOrderUrl}` : '',
  ];

  const text = textLines
    .filter((line, index, arr) => !(line === '' && arr[index - 1] === ''))
    .join('\n');

  return { subject, html, text };
}
