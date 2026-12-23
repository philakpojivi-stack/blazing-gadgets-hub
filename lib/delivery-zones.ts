import type { ShippingMethod } from '@/types';

/**
 * Location-based door delivery pricing for Blazing Gadgets Hub.
 *
 * Base rates are the small-package examples published by Jumia Delivery
 * (https://vendorhub.jumia.com.ng/jumia_delivery, accessed December 2026):
 *   Lagos – Lagos         ₦1,400  (1–2 days)
 *   Lagos – Abuja         ₦1,700  (2–3 days)
 *   Lagos – Port Harcourt ₦1,700  (2–3 days)
 *   Lagos – Aba           ₦1,600  (3–4 days)
 *   Lagos – Kano          ₦1,600  (3–5 days)
 *
 * Every price below is the Jumia base rate plus a flat ₦1,500 markup.
 * States not listed in Jumia's published sample routes use the ₦1,600
 * small-package base (₦3,100 after the markup).
 *
 * Keep the matching `shipping_methods` rows in migration 014
 * (methodName, price, estimated_delivery, free_shipping_threshold) aligned
 * with this table; the server recalculates every order from those rows.
 */
export const DELIVERY_MARKUP = 1500;

export interface DeliveryZone {
  id: string;
  /** Customer-facing location label, e.g. "Abuja (FCT)". */
  label: string;
  /** Name of the door-delivery row in `shipping_methods`. */
  methodName: string;
  /** Exact NIGERIAN_STATES values in this zone; null = all remaining states. */
  states: readonly string[] | null;
  /** Jumia Delivery published small-package base rate. */
  baseRate: number;
  /** baseRate + DELIVERY_MARKUP. */
  price: number;
  estimatedDelivery: string;
  /** Free door delivery from this discounted subtotal (existing store thresholds). */
  freeShippingThreshold: number;
}

export const DELIVERY_ZONES: readonly DeliveryZone[] = [
  {
    id: 'lagos',
    label: 'Lagos',
    methodName: 'Lagos Delivery',
    states: ['Lagos'],
    baseRate: 1400,
    price: 2900,
    estimatedDelivery: '1–2 business days',
    freeShippingThreshold: 250000,
  },
  {
    id: 'abuja',
    label: 'Abuja (FCT)',
    methodName: 'Abuja (FCT) Delivery',
    states: ['FCT - Abuja'],
    baseRate: 1700,
    price: 3200,
    estimatedDelivery: '2–3 business days',
    freeShippingThreshold: 350000,
  },
  {
    id: 'port-harcourt',
    label: 'Port Harcourt (Rivers)',
    methodName: 'Port Harcourt (Rivers) Delivery',
    states: ['Rivers'],
    baseRate: 1700,
    price: 3200,
    estimatedDelivery: '2–3 business days',
    freeShippingThreshold: 350000,
  },
  {
    id: 'aba',
    label: 'Aba (Abia)',
    methodName: 'Aba (Abia) Delivery',
    states: ['Abia'],
    baseRate: 1600,
    price: 3100,
    estimatedDelivery: '3–4 business days',
    freeShippingThreshold: 350000,
  },
  {
    id: 'kano',
    label: 'Kano',
    methodName: 'Kano Delivery',
    states: ['Kano'],
    baseRate: 1600,
    price: 3100,
    estimatedDelivery: '3–5 business days',
    freeShippingThreshold: 350000,
  },
  {
    id: 'other-states',
    label: 'Other states',
    methodName: 'Nationwide Delivery (Other States)',
    states: null,
    baseRate: 1600,
    price: 3100,
    estimatedDelivery: '3–5 business days',
    freeShippingThreshold: 350000,
  },
] as const;

/**
 * Resolve the delivery zone for a Nigerian state name. Returns null when no
 * state has been chosen yet (so checkout can prompt before showing a price).
 */
export function getDeliveryZoneForState(state?: string | null): DeliveryZone | null {
  const normalized = (state || '').trim().toLowerCase();
  if (!normalized) return null;
  return (
    DELIVERY_ZONES.find((zone) =>
      zone.states?.some((name) => name.toLowerCase() === normalized)
    ) ||
    DELIVERY_ZONES.find((zone) => zone.states === null) ||
    null
  );
}

/** Match an active shipping method row back to its location-based zone. */
export function getZoneByMethodName(methodName?: string | null): DeliveryZone | null {
  const normalized = (methodName || '').trim().toLowerCase();
  if (!normalized) return null;
  return DELIVERY_ZONES.find((zone) => zone.methodName.toLowerCase() === normalized) || null;
}

export function isPickupMethod(method?: Pick<ShippingMethod, 'name'> | null): boolean {
  return Boolean(method && /pickup/i.test(method.name));
}

/** Pickup option (Lagos) from the active shipping methods, if configured. */
export function getPickupMethod(methods: ShippingMethod[]): ShippingMethod | null {
  return methods.find((method) => isPickupMethod(method)) || null;
}

/** Door-delivery method matching the selected state, if configured. */
export function getDoorDeliveryMethod(
  methods: ShippingMethod[],
  state?: string | null
): ShippingMethod | null {
  const zone = getDeliveryZoneForState(state);
  if (!zone) return null;
  return methods.find((method) => method.name === zone.methodName) || null;
}
