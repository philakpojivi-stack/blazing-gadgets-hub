import { createAdminClient } from '@/lib/supabase/admin';
import { getSiteSettings } from '@/lib/data';
import { sendOrderNotificationEmail } from '@/lib/order-notifications';
import {
  calculateDeliveryFee,
  estimateOrderParcel,
  getDeliveryZoneForState,
  getZoneByMethodName,
  isPickupMethod,
} from '@/lib/delivery-zones';
import {
  getAvailabilityInfo,
  getEffectivePrice,
  getShippingCostForMethod,
} from '@/lib/utils';
import {
  getSelectableOptions,
  getSelectableVariants,
  getVariantAvailabilityInfo,
  getVariantStock,
  variantHasOwnStock,
} from '@/lib/product-variations';
import type {
  AvailabilityStatus,
  PaymentProvider,
  Product,
  ProductVariant,
  ShippingMethod,
  SiteSettings,
} from '@/types';

export interface CheckoutItemInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

export interface ResolvedOrderItem {
  product_id: string;
  variant_id: string | null;
  title: string;
  image_url: string | null;
  variant_info: Record<string, string> | null;
  quantity: number;
  unit_price: number;
  line_total: number;
  /** Snapshot of the admin cost price at checkout, used for profit reporting. */
  cost_price: number | null;
  availability_status: AvailabilityStatus;
  category_id: string | null;
}

export interface OrderTotalsInput {
  items: CheckoutItemInput[];
  shippingMethodId?: string | null;
  state?: string | null;
  couponCode?: string | null;
}

export interface OrderQuote {
  items: ResolvedOrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingMethod: ShippingMethod;
  shippingCost: number;
  taxAmount: number;
  total: number;
  requiresSupplierConfirmation: boolean;
  /** Estimated parcel weight in whole kg (internal pricing input only). */
  parcelWeightKg: number;
  /** Estimated heavy-item weight in whole kg (internal pricing input only). */
  parcelHeavyWeightKg: number;
  /** State route used for door delivery pricing (null for state-less coupon quotes). */
  deliveryZoneId: string | null;
  deliveryState: string | null;
}

export class CommerceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function resolveOrderQuote(input: OrderTotalsInput): Promise<OrderQuote> {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new CommerceError('Your cart is empty.', 400);
  }
  if (input.items.length > 50) {
    throw new CommerceError('Too many distinct items in one order.', 400);
  }

  const admin = createAdminClient();

  // Merge duplicate lines defensively.
  const merged = new Map<string, CheckoutItemInput>();
  for (const raw of input.items) {
    const quantity = Math.floor(Number(raw.quantity));
    if (!raw.productId || typeof raw.productId !== 'string') {
      throw new CommerceError('A cart item is invalid.', 400);
    }
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
      throw new CommerceError('Item quantity must be between 1 and 50.', 400);
    }
    const key = `${raw.productId}::${raw.variantId || ''}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += quantity;
    } else {
      merged.set(key, { productId: raw.productId, variantId: raw.variantId || null, quantity });
    }
  }

  const productIds = Array.from(new Set(Array.from(merged.values()).map((i) => i.productId)));
  const { data: productRows, error: productError } = await admin
    .from('products')
    .select(
      '*, images:product_images(*), options:product_options(*, values:product_option_values(*)), variants:product_variants(*)'
    )
    .in('id', productIds)
    .eq('status', 'active');

  if (productError) throw new CommerceError('Could not load products.', 500);
  const products = new Map<string, Product>();
  for (const row of (productRows ?? []) as Product[]) {
    products.set(row.id, row);
  }

  // Category ancestry is needed to confirm whether a heavy item belongs to
  // Appliances, Electronics or Solar & Power for delivery pricing.
  interface CategoryRow {
    id: string;
    name: string;
    slug: string;
    parent_id: string | null;
  }
  const { data: categoryRows, error: categoryError } = await admin
    .from('categories')
    .select('id, name, slug, parent_id');
  if (categoryError) console.error('Category lookup failed for delivery pricing:', categoryError);
  const categoryById = new Map<string, CategoryRow>();
  for (const row of (categoryRows ?? []) as CategoryRow[]) {
    categoryById.set(row.id, row);
  }
  const resolveTopCategory = (categoryId: string | null): CategoryRow | null => {
    if (!categoryId) return null;
    let current = categoryById.get(categoryId) || null;
    if (!current) return null;
    let top = current;
    const seen = new Set<string>();
    while (current.parent_id && !seen.has(current.id)) {
      seen.add(current.id);
      const parent = categoryById.get(current.parent_id);
      if (!parent) break;
      current = parent;
      top = current;
    }
    return top;
  };

  // Admin-only cost prices for profit reporting. Checkout never returns cost prices to customers.
  const { data: costRows, error: costError } = await admin
    .from('product_costs')
    .select('product_id, cost_price')
    .in('product_id', productIds);
  if (costError) console.error('Product cost lookup failed:', costError);
  const costByProduct = new Map<string, number>();
  for (const row of costRows ?? []) {
    const cost = Number((row as { cost_price: unknown }).cost_price);
    if (Number.isFinite(cost) && cost >= 0) {
      costByProduct.set(String((row as { product_id: unknown }).product_id), cost);
    }
  }

  const resolvedItems: ResolvedOrderItem[] = [];

  for (const line of Array.from(merged.values())) {
    const product = products.get(line.productId);
    if (!product) {
      throw new CommerceError('One of the products in your cart is no longer available.', 409);
    }

    const qty = line.quantity;
    let unitPrice = getEffectivePrice(product);
    let variantInfo: Record<string, string> | null = null;
    let availability: ReturnType<typeof getAvailabilityInfo>;

    const selectableVariants = getSelectableVariants(product);
    const hasVariantChoices =
      getSelectableOptions(product).length > 0 && selectableVariants.length > 0;
    const activeVariantId = hasVariantChoices ? line.variantId || null : null;
    if (hasVariantChoices && !activeVariantId) {
      throw new CommerceError(
        `Please choose an option for "${product.title}" before checking out.`,
        409
      );
    }

    if (activeVariantId) {
      const variant = selectableVariants.find((v: ProductVariant) => v.id === activeVariantId);
      if (!variant) {
        throw new CommerceError(`A selected option for "${product.title}" is no longer available.`, 409);
      }
      if (variant.price !== null && variant.price !== undefined) {
        unitPrice = Number(variant.price);
      }
      if (variant.option_values?.length) {
        variantInfo = {};
        for (const opt of variant.option_values) {
          variantInfo[opt.option_name] = opt.value;
        }
      }
      availability = getVariantAvailabilityInfo(product, variant);
      if (!availability.purchasable) {
        throw new CommerceError(`The selected option for "${product.title}" is currently out of stock.`, 409);
      }
      const variantTracksStock = Boolean(product.track_inventory) || variantHasOwnStock(variant);
      const effectiveStock = getVariantStock(product, variant);
      if (
        variantTracksStock &&
        product.availability_status === 'in_stock' &&
        effectiveStock < qty &&
        !product.allow_backorders
      ) {
        throw new CommerceError(
          `Only ${effectiveStock} of "${product.title}" are currently in stock.`,
          409
        );
      }
    } else {
      availability = getAvailabilityInfo(product);
      if (!availability.purchasable) {
        throw new CommerceError(`"${product.title}" is currently out of stock.`, 409);
      }
      if (
        product.availability_status === 'in_stock' &&
        product.track_inventory &&
        Number(product.stock_quantity ?? 0) < qty &&
        !product.allow_backorders
      ) {
        throw new CommerceError(`Only ${product.stock_quantity} of "${product.title}" are currently in stock.`, 409);
      }
    }

    const image = [...(product.images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.image_url || null;

    resolvedItems.push({
      product_id: product.id,
      variant_id: activeVariantId,
      title: product.title,
      image_url: image,
      variant_info: variantInfo,
      quantity: qty,
      unit_price: Number(unitPrice),
      line_total: Number((unitPrice * qty).toFixed(2)),
      cost_price: costByProduct.has(product.id) ? costByProduct.get(product.id)! : null,
      availability_status: availability.status,
      category_id: product.category_id,
    });
  }

  const subtotal = Number(resolvedItems.reduce((sum, i) => sum + i.line_total, 0).toFixed(2));

  // Coupon
  let discountAmount = 0;
  let couponCode: string | null = null;
  if (input.couponCode && input.couponCode.trim()) {
    const couponResult = await validateCouponForOrder(input.couponCode, resolvedItems, subtotal, admin);
    discountAmount = couponResult.discountAmount;
    couponCode = couponResult.code;
  }

  // Shipping method + route/size door delivery pricing
  const { data: methodRows, error: methodError } = await admin
    .from('shipping_methods')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (methodError || !methodRows || methodRows.length === 0) {
    throw new CommerceError('Delivery options are not configured right now.', 500);
  }
  const methods = methodRows as ShippingMethod[];
  const parcel = estimateOrderParcel(
    resolvedItems.map((item) => {
      const topCategory = resolveTopCategory(item.category_id);
      return {
        title: item.title,
        quantity: item.quantity,
        categorySlug: topCategory?.slug ?? null,
        categoryName: topCategory?.name ?? null,
      };
    })
  );
  const parcelWeightKg = parcel.billableWeightKg;
  const zone = getDeliveryZoneForState(input.state);
  // Coupon-only quote requests may omit state; use Lagos as the reference route.
  const effectiveZone = zone || (input.shippingMethodId ? null : getDeliveryZoneForState('Lagos'));
  let method: ShippingMethod | undefined;
  if (input.shippingMethodId) {
    method = methods.find((m) => m.id === input.shippingMethodId);
    if (!method) throw new CommerceError('Selected delivery option is not available.', 400);

    if (!isPickupMethod(method)) {
      if (!zone) {
        throw new CommerceError('Please select your delivery state.', 400);
      }
      // Never let a door-delivery option for one state be used for another.
      const methodZone = getZoneByMethodName(method.name);
      if (!methodZone || methodZone.state !== zone.state) {
        throw new CommerceError(
          'Selected delivery option does not match your delivery state. Please reselect delivery.',
          400
        );
      }
    }
  } else {
    if (!effectiveZone) {
      throw new CommerceError('Please select your delivery state.', 400);
    }
    method = methods.find((m) => m.name === effectiveZone.methodName);
    if (!method) {
      throw new CommerceError(
        `Door delivery to ${effectiveZone.label} is not available right now. Please choose another state or contact support.`,
        400
      );
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  // Door delivery is always charged using the state route rate, with heavy-item
  // and multi-item rules. Only non-route methods (legacy pickup) may be free.
  let shippingCost: number;
  if (isPickupMethod(method)) {
    shippingCost = getShippingCostForMethod(
      Number(method.price),
      discountedSubtotal,
      method.free_shipping_threshold
    );
  } else {
    const pricingZone = zone || effectiveZone;
    if (!pricingZone) throw new CommerceError('Please select your delivery state.', 400);
    shippingCost = calculateDeliveryFee(pricingZone, parcel);
  }

  const settings = await getSiteSettings();
  const taxRate = Number(settings.tax_rate || 0);
  const taxAmount =
    settings.tax_inclusive || taxRate <= 0
      ? 0
      : Number(((discountedSubtotal * taxRate) / 100).toFixed(2));

  const total = Number((discountedSubtotal + shippingCost + taxAmount).toFixed(2));

  return {
    items: resolvedItems,
    subtotal,
    discountAmount,
    couponCode,
    shippingMethod: method,
    shippingCost,
    taxAmount,
    total,
    requiresSupplierConfirmation: resolvedItems.some((i) => i.availability_status === 'supplier_available'),
    parcelWeightKg,
    parcelHeavyWeightKg: parcel.billableHeavyWeightKg,
    deliveryZoneId: zone?.id ?? effectiveZone?.id ?? null,
    deliveryState: zone?.state ?? effectiveZone?.state ?? null,
  };
}

type AdminClient = ReturnType<typeof createAdminClient>;

export async function validateCouponForOrder(
  rawCode: string,
  items: Pick<ResolvedOrderItem, 'product_id' | 'category_id' | 'line_total'>[],
  subtotal: number,
  admin: AdminClient
): Promise<{ code: string; discountAmount: number }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) throw new CommerceError('Enter a coupon code.', 400);

  const { data: coupon, error } = await admin
    .from('coupons')
    .select('*')
    .ilike('code', code)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !coupon) throw new CommerceError('This coupon code is invalid or has expired.', 404);

  const now = Date.now();
  if (coupon.valid_from && new Date(coupon.valid_from).getTime() > now) {
    throw new CommerceError('This coupon is not active yet.', 400);
  }
  if (coupon.valid_to && new Date(coupon.valid_to).getTime() < now) {
    throw new CommerceError('This coupon has expired.', 400);
  }
  if (coupon.usage_limit !== null && coupon.times_used >= coupon.usage_limit) {
    throw new CommerceError('This coupon has reached its usage limit.', 400);
  }
  if (coupon.min_order_amount !== null && subtotal < Number(coupon.min_order_amount)) {
    throw new CommerceError('Your order does not meet the minimum amount for this coupon.', 400);
  }

  const productIds: string[] = Array.isArray(coupon.applicable_products) ? coupon.applicable_products : [];
  const categoryIds: string[] = Array.isArray(coupon.applicable_categories) ? coupon.applicable_categories : [];
  const eligibleItems =
    productIds.length === 0 && categoryIds.length === 0
      ? items
      : items.filter(
          (i) => productIds.includes(i.product_id) || (i.category_id ? categoryIds.includes(i.category_id) : false)
        );

  const eligibleSubtotal = eligibleItems.reduce((sum, i) => sum + i.line_total, 0);
  if (eligibleSubtotal <= 0) {
    throw new CommerceError('This coupon does not apply to the items in your cart.', 400);
  }

  let discount =
    coupon.type === 'percentage'
      ? (eligibleSubtotal * Number(coupon.value)) / 100
      : Number(coupon.value);
  discount = Math.min(discount, eligibleSubtotal);
  return { code: coupon.code, discountAmount: Number(discount.toFixed(2)) };
}

export interface CreateOrderInput {
  quote: OrderQuote;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    state: string;
    city: string;
    lga?: string;
    addressLine1?: string;
    addressLine2?: string;
    deliveryInstructions?: string;
    alternatePhone?: string;
    landmark?: string;
    preferredDeliveryTime?: string;
  };
  userId: string | null;
  paymentProvider: PaymentProvider;
  paymentReference: string;
  paymentStatus: 'pending' | 'paid';
  /** Delivery fee to be paid online upfront (outside-Lagos Pay on Delivery). */
  upfrontAmount?: number | null;
  notes?: string | null;
}

export function buildShippingAddress(customer: CreateOrderInput['customer']) {
  const isPickup = /pickup/i.test(customer.addressLine1 || '');
  const address: Record<string, string> = {
    full_name: customer.fullName.trim(),
    phone: customer.phone.trim(),
    address_line1: customer.addressLine1?.trim() || (isPickup ? 'Pickup at store' : ''),
    address_line2: customer.addressLine2?.trim() || '',
    city: customer.city.trim(),
    lga: customer.lga?.trim() || '',
    state: customer.state.trim(),
    country: 'Nigeria',
    delivery_instructions: customer.deliveryInstructions?.trim() || '',
  };
  if (customer.alternatePhone?.trim()) address.alternate_phone = customer.alternatePhone.trim();
  if (customer.landmark?.trim()) address.landmark = customer.landmark.trim();
  if (customer.preferredDeliveryTime?.trim()) {
    address.preferred_delivery_time = customer.preferredDeliveryTime.trim();
  }
  return address;
}

export async function createOrderRecord(input: CreateOrderInput): Promise<{
  id: string;
  order_number: string;
  public_token: string;
}> {
  const admin = createAdminClient();
  const { quote, customer } = input;
  const upfrontAmount = Math.max(0, Number(input.upfrontAmount || 0));
  const isUpfrontDeliveryFee =
    input.paymentProvider === 'pay_on_delivery' && upfrontAmount > 0;

  const shippingAddress = buildShippingAddress(customer);

  const { data: order, error: orderError } = await admin
    .from('orders')
    .insert({
      user_id: input.userId,
      email: customer.email.trim().toLowerCase(),
      shipping_address: shippingAddress,
      shipping_method: quote.shippingMethod.name,
      shipping_cost: quote.shippingCost,
      subtotal: quote.subtotal,
      discount_amount: quote.discountAmount,
      tax_amount: quote.taxAmount,
      total: quote.total,
      coupon_code: quote.couponCode,
      payment_status: input.paymentStatus,
      fulfillment_status: 'pending',
      payment_provider: input.paymentProvider,
      payment_reference: input.paymentReference,
      upfront_amount: upfrontAmount,
      amount_paid: 0,
      upfront_paid_at: null,
      notes: input.notes || null,
    })
    .select('id, order_number, public_token')
    .single();

  if (orderError || !order) {
    console.error('Order insert failed:', orderError);
    throw new CommerceError('We could not create your order. Please try again.', 500);
  }

  const { data: insertedItems, error: itemsError } = await admin
    .from('order_items')
    .insert(
      quote.items.map((item) => ({
        order_id: order.id,
        product_id: item.product_id,
        variant_id: item.variant_id,
        title: item.title,
        image_url: item.image_url,
        variant_info: item.variant_info,
        quantity: item.quantity,
        unit_price: item.unit_price,
        line_total: item.line_total,
      }))
    )
    .select('id, product_id, variant_id');

  if (itemsError) {
    console.error('Order items insert failed:', itemsError);
    // Roll back the order so no incomplete record remains.
    await admin.from('orders').delete().eq('id', order.id);
    throw new CommerceError('We could not create your order. Please try again.', 500);
  }

  // Snapshot each item's cost so later cost changes do not rewrite past profit.
  try {
    const insertedByKey = new Map<string, string>();
    for (const row of insertedItems ?? []) {
      const item = row as { id: string; product_id: string | null; variant_id: string | null };
      insertedByKey.set(`${item.product_id ?? ''}::${item.variant_id ?? ''}`, item.id);
    }
    const snapshots = quote.items.flatMap((item) => {
      if (item.cost_price === null || item.cost_price === undefined) return [];
      const itemId = insertedByKey.get(`${item.product_id}::${item.variant_id ?? ''}`);
      if (!itemId) return [];
      return [{ order_item_id: itemId, cost_price: item.cost_price }];
    });
    if (snapshots.length > 0) {
      const { error: costSnapshotError } = await admin
        .from('order_item_costs')
        .insert(snapshots);
      if (costSnapshotError) console.error('Order item cost snapshot failed:', costSnapshotError);
    }
  } catch (costSnapshotError) {
    console.error('Order item cost snapshot failed:', costSnapshotError);
  }

  await admin.from('order_timeline').insert({
    order_id: order.id,
    status: 'order_placed',
    note:
      input.paymentStatus === 'paid'
        ? 'Order placed and payment confirmed.'
        : isUpfrontDeliveryFee
        ? 'Order placed. Delivery fee payment is pending before dispatch; balance is due on delivery.'
        : 'Order placed. Awaiting payment confirmation.',
  });

  // Pending payment record (updated to paid by finalizePaidOrder or finalizeUpfrontDeliveryFee).
  // Keep the payments.provider value compatible with the DB CHECK constraint:
  // Pay on Delivery is tracked on orders.payment_provider and stored as 'manual' here,
  // except an outside-Lagos upfront delivery fee which is collected through Paystack.
  const paymentRecordProvider = isUpfrontDeliveryFee
    ? 'paystack'
    : input.paymentProvider === 'pay_on_delivery'
    ? 'manual'
    : input.paymentProvider;
  const { error: paymentError } = await admin.from('payments').upsert(
    {
      order_id: order.id,
      provider: paymentRecordProvider,
      reference: input.paymentReference,
      amount: isUpfrontDeliveryFee ? upfrontAmount : quote.total,
      currency: 'NGN',
      status: input.paymentStatus === 'paid' ? 'paid' : 'pending',
      payer_name: customer.fullName,
      metadata: {
        order_number: order.order_number,
        requires_supplier_confirmation: quote.requiresSupplierConfirmation,
        ...(isUpfrontDeliveryFee
          ? {
              purpose: 'upfront_delivery_fee',
              payment_type: 'upfront_delivery_fee',
              balance_due: Number((quote.total - upfrontAmount).toFixed(2)),
            }
          : {}),
      },
      verified_at: input.paymentStatus === 'paid' ? new Date().toISOString() : null,
    },
    { onConflict: 'reference' }
  );
  if (paymentError) {
    console.error('Payment record insert failed:', paymentError);
  }

  return {
    id: order.id,
    order_number: order.order_number,
    public_token: order.public_token,
  };
}

/**
 * Marks an order paid exactly once (idempotent) and creates procurement records
 * for any supplier-sourced items. Must only be called after server-side payment
 * verification or by an authenticated admin action.
 */
export async function finalizePaidOrder(params: {
  orderId: string;
  provider: PaymentProvider | string;
  reference: string;
  gatewayReference?: string | null;
  amount: number;
  currency?: string;
  payerName?: string | null;
  metadata?: Record<string, unknown>;
  note?: string | null;
}): Promise<{ status: string; order_number?: string; order_id?: string }> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('mark_order_paid', {
    p_order_id: params.orderId,
    p_provider: params.provider,
    p_reference: params.reference,
    p_gateway_reference: params.gatewayReference ?? null,
    p_amount: params.amount,
    p_currency: params.currency || 'NGN',
    p_payer_name: params.payerName ?? null,
    p_metadata: params.metadata ?? {},
    p_note: params.note ?? null,
  });

  if (error) {
    console.error('mark_order_paid failed:', error);
    throw new CommerceError(error.message || 'Could not confirm payment.', 500);
  }

  // Create procurement records for supplier-dependent items (idempotent).
  try {
    await createProcurementRecordsForOrder(admin, params.orderId);
  } catch (err) {
    console.error('Procurement record creation failed:', err);
  }

  const result = (data || { status: 'paid' }) as {
    status: string;
    order_number?: string;
    order_id?: string;
  };

  // Notify the store inbox (and customer) once, on the first transition to paid.
  if (result.status === 'paid') {
    await sendOrderNotificationEmail(params.orderId, 'paid');
  }

  return result;
}

/**
 * Records the online upfront delivery-fee payment for an outside-Lagos
 * Pay on Delivery order. Keeps payment_status 'pending' until the balance is
 * collected on delivery; stock is only reduced when the order is fully paid.
 */
export async function finalizeUpfrontDeliveryFee(params: {
  orderId: string;
  provider: PaymentProvider | string;
  reference: string;
  gatewayReference?: string | null;
  amount: number;
  currency?: string;
  payerName?: string | null;
  metadata?: Record<string, unknown>;
  note?: string | null;
}): Promise<{
  status: string;
  order_number?: string;
  order_id?: string;
  amount_paid?: number;
  balance_due?: number;
}> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('mark_order_upfront_paid', {
    p_order_id: params.orderId,
    p_provider: params.provider,
    p_reference: params.reference,
    p_gateway_reference: params.gatewayReference ?? null,
    p_amount: params.amount,
    p_currency: params.currency || 'NGN',
    p_payer_name: params.payerName ?? null,
    p_metadata: params.metadata ?? {},
    p_note: params.note ?? null,
  });

  if (error) {
    console.error('mark_order_upfront_paid failed:', error);
    throw new CommerceError(error.message || 'Could not confirm delivery fee payment.', 500);
  }

  return (data || { status: 'upfront_paid' }) as {
    status: string;
    order_number?: string;
    order_id?: string;
    amount_paid?: number;
    balance_due?: number;
  };
}

async function createProcurementRecordsForOrder(admin: AdminClient, orderId: string) {
  const { data: order } = await admin
    .from('orders')
    .select('id, order_number, payment_status')
    .eq('id', orderId)
    .maybeSingle();
  if (!order || order.payment_status !== 'paid') return;

  const { data: items } = await admin
    .from('order_items')
    .select('id, product_id, quantity, title')
    .eq('order_id', orderId);
  if (!items || items.length === 0) return;

  for (const item of items) {
    if (!item.product_id) continue;

    const { data: existing } = await admin
      .from('procurement_records')
      .select('id')
      .eq('order_item_id', item.id)
      .limit(1);
    if (existing && existing.length > 0) continue;

    const { data: product } = await admin
      .from('products')
      .select('id, availability_status')
      .eq('id', item.product_id)
      .maybeSingle();

    // Only supplier-sourced items generate procurement records. In-stock items
    // are fulfilled from local inventory (decremented by mark_order_paid).
    if (!product || product.availability_status !== 'supplier_available') continue;

    const { data: supplierLinks } = await admin
      .from('supplier_products')
      .select('supplier_id, supplier_cost, direct_cost, is_preferred, supplier:suppliers(is_active)')
      .eq('product_id', item.product_id);

    const activeLinks = (supplierLinks ?? []).filter((l) => {
      const supplier = Array.isArray(l.supplier) ? l.supplier[0] : l.supplier;
      return supplier ? (supplier as { is_active?: boolean }).is_active !== false : true;
    });
    if (activeLinks.length === 0) continue;

    const preferred = activeLinks.find((l) => l.is_preferred) || activeLinks[0];

    await admin.from('procurement_records').insert({
      order_id: orderId,
      order_item_id: item.id,
      product_id: item.product_id,
      supplier_id: preferred.supplier_id,
      quantity: item.quantity,
      procurement_status: 'pending',
      supplier_cost: Number(preferred.supplier_cost || 0) * item.quantity,
      direct_cost: Number(preferred.direct_cost || 0) * item.quantity,
      notes: `Auto-created from order ${order.order_number || orderId}`,
    });
  }
}

export async function getEmailSettings(): Promise<SiteSettings> {
  return getSiteSettings();
}

export function generatePaymentReference(orderNumber: string): string {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `BGH-${orderNumber.replace(/[^A-Z0-9]/gi, '')}-${random}`;
}
