import type { ShippingMethod } from '@/types';

/**
 * Location-based door delivery pricing for Blazing Gadgets Hub.
 *
 * Flat door-delivery rates by destination (always charged — no free threshold):
 *   Lagos                                                     ₦2,000
 *   South East, South West, South South & Middle Belt        ₦5,000
 *   Far North                                                 ₦7,500
 *
 * Keep the matching `shipping_methods` rows in migration 017
 * (methodName, price, estimated_delivery, free_shipping_threshold) aligned
 * with this table; the server recalculates every order from those rows.
 */
export interface DeliveryZone {
  id: string;
  /** Customer-facing location label, e.g. "Far North". */
  label: string;
  /** Name of the door-delivery row in `shipping_methods`. */
  methodName: string;
  /** Exact NIGERIAN_STATES values in this zone; null = all remaining states. */
  states: readonly string[] | null;
  price: number;
  estimatedDelivery: string;
  /** Free door delivery from this subtotal, or null when never free. */
  freeShippingThreshold: number | null;
}

export const DELIVERY_ZONES: readonly DeliveryZone[] = [
  {
    id: 'lagos',
    label: 'Lagos',
    methodName: 'Lagos Delivery',
    states: ['Lagos'],
    price: 2000,
    estimatedDelivery: '1–2 business days',
    freeShippingThreshold: null,
  },
  {
    id: 'south-and-middle-belt',
    label: 'South East, South West, South South & Middle Belt',
    methodName: 'South & Middle Belt Delivery',
    states: [
      // South East
      'Abia',
      'Anambra',
      'Ebonyi',
      'Enugu',
      'Imo',
      // South South
      'Akwa Ibom',
      'Bayelsa',
      'Cross River',
      'Delta',
      'Edo',
      'Rivers',
      // South West (Lagos has its own zone)
      'Ekiti',
      'Ogun',
      'Ondo',
      'Osun',
      'Oyo',
      // Middle Belt / North Central
      'Benue',
      'FCT - Abuja',
      'Kogi',
      'Kwara',
      'Nasarawa',
      'Niger',
      'Plateau',
    ],
    price: 5000,
    estimatedDelivery: '2–4 business days',
    freeShippingThreshold: null,
  },
  {
    id: 'far-north',
    label: 'Far North',
    methodName: 'Far North Delivery',
    states: [
      // North East
      'Adamawa',
      'Bauchi',
      'Borno',
      'Gombe',
      'Taraba',
      'Yobe',
      // North West
      'Jigawa',
      'Kaduna',
      'Kano',
      'Katsina',
      'Kebbi',
      'Sokoto',
      'Zamfara',
    ],
    price: 7500,
    estimatedDelivery: '3–5 business days',
    freeShippingThreshold: null,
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
