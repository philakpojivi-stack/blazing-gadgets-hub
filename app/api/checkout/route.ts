import { NextResponse } from 'next/server';
import {
  CommerceError,
  createOrderRecord,
  finalizePaidOrder,
  generatePaymentReference,
  resolveOrderQuote,
  type CheckoutItemInput,
} from '@/lib/commerce';
import { createAdminClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getSiteSettings } from '@/lib/data';
import { sendOrderNotificationEmail } from '@/lib/order-notifications';
import {
  initializeFlutterwavePayment,
  initializePaystackTransaction,
  isFlutterwaveConfigured,
  isPaystackConfigured,
} from '@/lib/payments';
import {
  checkRateLimit,
  getClientIp,
  isHoneypotFilled,
  isValidEmail,
  tooManyRequests,
} from '@/lib/rate-limit';
import {
  NIGERIAN_STATES,
  buildPayOnDeliveryWhatsAppMessage,
  buildWhatsAppUrl,
  formatCurrency,
} from '@/lib/utils';
import {
  resolveStoreWhatsAppNumber,
  sendWhatsAppOrderNotification,
} from '@/lib/whatsapp';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CheckoutBody {
  items?: CheckoutItemInput[];
  customer?: {
    fullName?: string;
    email?: string;
    phone?: string;
    state?: string;
    city?: string;
    lga?: string;
    addressLine1?: string;
    addressLine2?: string;
    deliveryInstructions?: string;
  };
  pod?: {
    alternatePhone?: string;
    landmark?: string;
    preferredTime?: string;
    notes?: string;
  };
  shippingMethodId?: string;
  couponCode?: string;
  paymentMethod?: string;
  honeypot?: string;
}

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`checkout:${ip}`, 12, 5 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  let body: CheckoutBody;
  try {
    body = (await request.json()) as CheckoutBody;
  } catch {
    return bad('Invalid request body.');
  }

  if (isHoneypotFilled(body.honeypot)) {
    return bad('Request rejected.');
  }

  const customer = body.customer || {};
  const fullName = (customer.fullName || '').trim();
  const email = (customer.email || '').trim().toLowerCase();
  const phone = (customer.phone || '').trim();
  const state = (customer.state || '').trim();
  const city = (customer.city || '').trim();
  const addressLine1 = (customer.addressLine1 || '').trim();
  const deliveryInstructions = (customer.deliveryInstructions || '').trim();
  const pod = body.pod || {};
  const podAlternatePhone = (pod.alternatePhone || '').trim().slice(0, 40);
  const podLandmark = (pod.landmark || '').trim().slice(0, 200);
  const podPreferredTime = (pod.preferredTime || '').trim().slice(0, 120);
  const podNotes = (pod.notes || '').trim().slice(0, 500);

  if (fullName.length < 2) return bad('Please enter your full name.');
  if (!isValidEmail(email)) return bad('Please enter a valid email address.');
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 14) {
    return bad('Please enter a valid Nigerian phone number.');
  }
  if (!state || !(NIGERIAN_STATES as readonly string[]).includes(state)) {
    return bad('Please select your delivery state.');
  }
  if (!city) return bad('Please enter your city or town.');
  if (deliveryInstructions.length > 500) return bad('Delivery instructions are too long.');

  const paymentMethod = (body.paymentMethod || '').trim();
  if (!['paystack', 'flutterwave', 'bank_transfer', 'pay_on_delivery'].includes(paymentMethod)) {
    return bad('Please choose a payment method.');
  }

  try {
    const settings = await getSiteSettings();
    const quote = await resolveOrderQuote({
      items: body.items || [],
      shippingMethodId: body.shippingMethodId,
      state,
      couponCode: body.couponCode,
    });

    const isPickup = /pickup/i.test(quote.shippingMethod.name);
    if (!isPickup && addressLine1.length < 5) {
      return bad('Please enter your full delivery address.');
    }

    // Outside-Lagos Pay on Delivery orders must pay the delivery fee online
    // (via Paystack card) before dispatch; the balance is paid on delivery.
    const requiresUpfrontDeliveryFee =
      paymentMethod === 'pay_on_delivery' &&
      !isPickup &&
      quote.deliveryState !== null &&
      quote.deliveryState !== 'Lagos' &&
      quote.shippingCost > 0;

    // Check payment method availability.
    if (paymentMethod === 'paystack') {
      if (settings.paystack_enabled === false || !isPaystackConfigured()) {
        return bad('Paystack is not available right now. Please choose another payment method.');
      }
    }
    if (paymentMethod === 'flutterwave') {
      if (settings.flutterwave_enabled === false || !isFlutterwaveConfigured()) {
        return bad('Flutterwave is not available right now. Please choose another payment method.');
      }
    }
    if (paymentMethod === 'bank_transfer') {
      if (
        settings.bank_transfer_enabled === false ||
        !settings.bank_name ||
        !settings.bank_account_number
      ) {
        return bad('Bank transfer details are not configured yet. Please choose another payment method or contact support.');
      }
    }
    if (paymentMethod === 'pay_on_delivery') {
      if (settings.pay_on_delivery_enabled === false) {
        return bad('Pay on Delivery is not available right now. Please choose another payment method.');
      }
      if (!resolveStoreWhatsAppNumber(settings)) {
        return bad(
          'Pay on Delivery is not available right now because our WhatsApp line is not configured. Please choose another payment method or contact support.'
        );
      }
      if (requiresUpfrontDeliveryFee) {
        if (settings.paystack_enabled === false || !isPaystackConfigured()) {
          return bad(
            'Pay on Delivery outside Lagos requires the delivery fee to be paid online by card, but card payment is not available right now. Please choose another payment method or contact support.'
          );
        }
      }
    }

    // Resolve optional logged-in user.
    let userId: string | null = null;
    try {
      const supabase = createServerSupabaseClient();
      const { data } = await supabase.auth.getUser();
      userId = data.user?.id ?? null;
    } catch {
      userId = null;
    }

    // Reserve a placeholder reference so the order row exists before redirect.
    const preliminaryRef = `PENDING-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const order = await createOrderRecord({
      quote,
      customer: {
        fullName,
        email,
        phone,
        state,
        city,
        lga: customer.lga || '',
        addressLine1: isPickup ? 'Pickup at store' : addressLine1,
        addressLine2: customer.addressLine2 || '',
        deliveryInstructions,
        alternatePhone: paymentMethod === 'pay_on_delivery' ? podAlternatePhone : undefined,
        landmark: paymentMethod === 'pay_on_delivery' ? podLandmark : undefined,
        preferredDeliveryTime: paymentMethod === 'pay_on_delivery' ? podPreferredTime : undefined,
      },
      userId,
      paymentProvider: paymentMethod as
        | 'paystack'
        | 'flutterwave'
        | 'bank_transfer'
        | 'pay_on_delivery',
      paymentReference: preliminaryRef,
      paymentStatus: 'pending',
      upfrontAmount: requiresUpfrontDeliveryFee ? quote.shippingCost : 0,
      notes: quote.requiresSupplierConfirmation
        ? 'Includes supplier-sourced item(s): confirm availability before dispatch.'
        : null,
    });

    const reference = generatePaymentReference(order.order_number);
    const admin = createAdminClient();
    await admin
      .from('payments')
      .update({ reference })
      .eq('reference', preliminaryRef);
    await admin
      .from('orders')
      .update({ payment_reference: reference })
      .eq('id', order.id);

    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');
    const confirmationUrl = `${baseUrl}/order-confirmation/${order.order_number}?token=${order.public_token}`;

    // Zero-total orders (e.g. fully discounted pickup) do not need a gateway.
    if (quote.total <= 0) {
      await finalizePaidOrder({
        orderId: order.id,
        provider: 'manual',
        reference,
        amount: 0,
        currency: 'NGN',
        payerName: fullName,
        metadata: { zero_total: true },
        note: 'Order total was zero; confirmed automatically.',
      });
      return NextResponse.json({
        success: true,
        orderNumber: order.order_number,
        publicToken: order.public_token,
        paymentMethod: 'free',
        redirectUrl: confirmationUrl,
      });
    }

    if (paymentMethod === 'pay_on_delivery') {
      const symbol = settings.currency_symbol || '₦';
      const currencyCode = settings.currency_code || 'NGN';

      if (requiresUpfrontDeliveryFee) {
        const upfrontLabel = formatCurrency(quote.shippingCost, symbol, currencyCode);
        const balanceDue = Number((quote.total - quote.shippingCost).toFixed(2));
        const balanceLabel = formatCurrency(balanceDue, symbol, currencyCode);

        await admin.from('order_timeline').insert({
          order_id: order.id,
          status: 'awaiting_upfront_delivery_fee',
          note: `Pay on Delivery outside Lagos: delivery fee of ${upfrontLabel} is due online by card via Paystack before dispatch. Balance of ${balanceLabel} is due on delivery.`,
        });

        try {
          const init = await initializePaystackTransaction({
            email,
            amountNaira: quote.shippingCost,
            reference,
            callbackUrl: confirmationUrl,
            metadata: {
              order_id: order.id,
              order_number: order.order_number,
              purpose: 'upfront_delivery_fee',
              payment_type: 'upfront_delivery_fee',
              balance_due: balanceDue,
            },
          });
          await sendOrderNotificationEmail(order.id, 'placed');
          return NextResponse.json({
            success: true,
            orderNumber: order.order_number,
            publicToken: order.public_token,
            paymentMethod: 'pay_on_delivery',
            upfrontRequired: true,
            upfrontAmount: quote.shippingCost,
            balanceDue,
            reference: init.reference,
            redirectUrl: init.authorizationUrl,
          });
        } catch (gatewayError) {
          // Roll back so no unpaid outside-Lagos order is left behind.
          await admin.from('orders').delete().eq('id', order.id);
          console.error('Upfront delivery fee initialization failed:', gatewayError);
          return bad(
            gatewayError instanceof Error
              ? gatewayError.message
              : 'Could not start the delivery fee payment. Please try again or choose another payment method.',
            502
          );
        }
      }

      const amountLabel = formatCurrency(quote.total, symbol, currencyCode);
      await admin.from('order_timeline').insert({
        order_id: order.id,
        status: 'pay_on_delivery',
        note: `Pay on Delivery order placed. ${amountLabel} is due on delivery. Customer directed to WhatsApp to confirm delivery details.`,
      });

      // Email the store inbox (and customer receipt) with the full order.
      await sendOrderNotificationEmail(order.id, 'placed');

      const message = buildPayOnDeliveryWhatsAppMessage({
        siteName: settings.site_name || 'Blazing Gadgets Hub',
        orderNumber: order.order_number,
        customerName: fullName,
        phone,
        email,
        alternatePhone: podAlternatePhone || null,
        address: isPickup
          ? 'Pickup at store'
          : `${addressLine1}${customer.addressLine2 ? `, ${customer.addressLine2}` : ''}`,
        city,
        lga: customer.lga || null,
        state,
        landmark: podLandmark || null,
        preferredTime: podPreferredTime || null,
        deliveryInstructions: [podNotes, deliveryInstructions].filter(Boolean).join(' | ') || null,
        items: quote.items.map((item) => ({
          title: item.title,
          quantity: item.quantity,
          lineTotal: item.line_total,
        })),
        subtotal: quote.subtotal,
        shippingCost: quote.shippingCost,
        total: quote.total,
        currencySymbol: symbol,
        confirmationUrl,
      });
      const waDelivery = await sendWhatsAppOrderNotification({
        settings,
        message,
        orderNumber: order.order_number,
        customerName: fullName,
        customerPhone: phone,
        total: quote.total,
      });

      const whatsappUrl = buildWhatsAppUrl(
        { whatsapp_number: waDelivery.recipientNumber || settings.whatsapp_number },
        message
      );

      return NextResponse.json({
        success: true,
        orderNumber: order.order_number,
        publicToken: order.public_token,
        paymentMethod: 'pay_on_delivery',
        reference,
        total: quote.total,
        redirectUrl: confirmationUrl,
        whatsappUrl,
        whatsappSentAutomatically:
          waDelivery.sentViaCloudApi || waDelivery.sentViaWebhook,
      });
    }

    if (paymentMethod === 'bank_transfer') {
      await admin.from('order_timeline').insert({
        order_id: order.id,
        status: 'awaiting_bank_transfer',
        note: `Awaiting bank transfer of ₦${quote.total.toLocaleString('en-NG')} with reference ${order.order_number}.`,
      });

      // Email the store inbox (and customer receipt) with the full order.
      await sendOrderNotificationEmail(order.id, 'placed');

      return NextResponse.json({
        success: true,
        orderNumber: order.order_number,
        publicToken: order.public_token,
        paymentMethod: 'bank_transfer',
        reference,
        total: quote.total,
        redirectUrl: confirmationUrl,
      });
    }

    try {
      if (paymentMethod === 'paystack') {
        const init = await initializePaystackTransaction({
          email,
          amountNaira: quote.total,
          reference,
          callbackUrl: confirmationUrl,
          metadata: {
            order_id: order.id,
            order_number: order.order_number,
          },
        });
        await sendOrderNotificationEmail(order.id, 'placed');
        return NextResponse.json({
          success: true,
          orderNumber: order.order_number,
          publicToken: order.public_token,
          paymentMethod: 'paystack',
          reference: init.reference,
          redirectUrl: init.authorizationUrl,
        });
      }

      const init = await initializeFlutterwavePayment({
        email,
        amountNaira: quote.total,
        reference,
        orderNumber: order.order_number,
        customerName: fullName,
        phone,
        callbackUrl: confirmationUrl,
        metadata: { order_id: order.id },
      });
      await sendOrderNotificationEmail(order.id, 'placed');
      return NextResponse.json({
        success: true,
        orderNumber: order.order_number,
        publicToken: order.public_token,
        paymentMethod: 'flutterwave',
        reference: init.reference,
        redirectUrl: init.authorizationUrl,
      });
    } catch (gatewayError) {
      // Roll back the order so customers are not left with orphan orders.
      await admin.from('orders').delete().eq('id', order.id);
      console.error('Gateway initialization failed:', gatewayError);
      return bad(
        gatewayError instanceof Error
          ? gatewayError.message
          : 'Could not start payment. Please try again or choose another payment method.',
        502
      );
    }
  } catch (err) {
    if (err instanceof CommerceError) return bad(err.message, err.status);
    console.error('Checkout error:', err);
    return bad('We could not place your order right now. Please try again.', 500);
  }
}
