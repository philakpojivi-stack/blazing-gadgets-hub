import type { ShippingMethod } from '@/types';

/**
 * Structured door delivery pricing for Blazing Gadgets Hub.
 *
 * Every one of the 36 states and the FCT has its own route rate based on its
 * road distance from our Lagos hub (Lagos ₦2,000 rising to ₦6,000 at the
 * longest route).
 *
 * Small and medium items are charged the standard route rate for one item;
 * when two or more small/medium items are ordered, that route rate is doubled.
 * Heavy items (Appliances, Electronics and Solar & Power items estimated at
 * 15 kg+, such as fridges, washing machines, air conditioners and generators)
 * use the same northern heavy-item calculation in eastern routes: a flat
 * ₦7,150 per item within the 950 km distance band (Middle Belt / North Central
 * and East — South East plus South South) and ₦8,650 per item for Far North
 * routes. An East route beyond 950 km adds the same ₦1,500 long-distance step.
 * Lagos and South West keep the normal state route rate per item.
 *
 * Weight, distance-band and heavy-item rules are internal pricing inputs only;
 * the customer sees the final delivery fee and never the calculation.
 *
 * Billable weight is estimated from the parcel contents (see
 * `estimateOrderParcel`) so the storefront, checkout and server all agree.
 * Borno (Maiduguri) is a distinct route and is never merged with another state.
 *
 * Keep the matching `shipping_methods` rows aligned with this table. The
 * server recalculates every door-delivery fee from this table.
 */
export interface DeliveryZone {
  id: string;
  /** Exact state value from NIGERIAN_STATES, e.g. "Lagos" or "FCT - Abuja". */
  state: string;
  /** Customer-facing location label, e.g. "Borno (Maiduguri)". */
  label: string;
  /** Delivery hub / destination city used for the route. */
  hub: string;
  /** Approximate road distance from Lagos in kilometres. */
  distanceKm: number;
  /** Name of the door-delivery row in `shipping_methods`. */
  methodName: string;
  /** Standard route rate for the state (small/medium base fee). */
  baseFee: number;
  /** Legacy per-kg field; delivery pricing no longer bills per kg. */
  extraPerKg: number;
  /** Alias kept for existing UI: same as `baseFee`. */
  price: number;
  estimatedDelivery: string;
  /** Free door delivery from this subtotal, or null when never free. */
  freeShippingThreshold: number | null;
  /** Exact NIGERIAN_STATES values served by this route. */
  states: readonly string[];
}

interface StateRateRow {
  state: string;
  hub: string;
  distanceKm: number;
  baseFee: number;
  extraPerKg: number;
  estimatedDelivery: string;
  methodName?: string;
  label?: string;
}

function slugifyState(state: string): string {
  return state
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const STATE_RATES: readonly StateRateRow[] = [
  // South West
  { state: 'Lagos', hub: 'Lagos', distanceKm: 0, baseFee: 2000, extraPerKg: 0, estimatedDelivery: '1–2 business days' },
  { state: 'Ogun', hub: 'Abeokuta', distanceKm: 80, baseFee: 2200, extraPerKg: 0, estimatedDelivery: '1–2 business days' },
  { state: 'Oyo', hub: 'Ibadan', distanceKm: 130, baseFee: 2300, extraPerKg: 0, estimatedDelivery: '2 business days' },
  { state: 'Osun', hub: 'Osogbo', distanceKm: 230, baseFee: 2600, extraPerKg: 0, estimatedDelivery: '2–3 business days' },
  { state: 'Ekiti', hub: 'Ado-Ekiti', distanceKm: 360, baseFee: 2900, extraPerKg: 0, estimatedDelivery: '2–3 business days' },
  { state: 'Ondo', hub: 'Akure', distanceKm: 300, baseFee: 2750, extraPerKg: 0, estimatedDelivery: '2–3 business days' },

  // South South
  { state: 'Edo', hub: 'Benin City', distanceKm: 320, baseFee: 2800, extraPerKg: 0, estimatedDelivery: '2–3 business days' },
  { state: 'Delta', hub: 'Asaba', distanceKm: 460, baseFee: 3150, extraPerKg: 0, estimatedDelivery: '2–3 business days' },
  { state: 'Anambra', hub: 'Awka', distanceKm: 430, baseFee: 3100, extraPerKg: 0, estimatedDelivery: '2–3 business days' },
  { state: 'Imo', hub: 'Owerri', distanceKm: 530, baseFee: 3300, extraPerKg: 0, estimatedDelivery: '3 business days' },
  { state: 'Abia', hub: 'Umuahia', distanceKm: 560, baseFee: 3400, extraPerKg: 0, estimatedDelivery: '3 business days' },
  { state: 'Rivers', hub: 'Port Harcourt', distanceKm: 620, baseFee: 3550, extraPerKg: 0, estimatedDelivery: '3–4 business days' },
  { state: 'Bayelsa', hub: 'Yenagoa', distanceKm: 700, baseFee: 3750, extraPerKg: 0, estimatedDelivery: '3–4 business days' },
  { state: 'Akwa Ibom', hub: 'Uyo', distanceKm: 660, baseFee: 3650, extraPerKg: 0, estimatedDelivery: '3–4 business days' },
  { state: 'Cross River', hub: 'Calabar', distanceKm: 750, baseFee: 3900, extraPerKg: 0, estimatedDelivery: '3–4 business days' },

  // South East
  { state: 'Enugu', hub: 'Enugu', distanceKm: 500, baseFee: 3250, extraPerKg: 0, estimatedDelivery: '3 business days' },
  { state: 'Ebonyi', hub: 'Abakaliki', distanceKm: 540, baseFee: 3350, extraPerKg: 0, estimatedDelivery: '3 business days' },

  // North Central / Middle Belt
  { state: 'Kwara', hub: 'Ilorin', distanceKm: 310, baseFee: 2800, extraPerKg: 0, estimatedDelivery: '2–3 business days' },
  { state: 'Kogi', hub: 'Lokoja', distanceKm: 500, baseFee: 3250, extraPerKg: 0, estimatedDelivery: '3 business days' },
  { state: 'Benue', hub: 'Makurdi', distanceKm: 680, baseFee: 3700, extraPerKg: 0, estimatedDelivery: '3–4 business days' },
  { state: 'Nasarawa', hub: 'Lafia', distanceKm: 700, baseFee: 3750, extraPerKg: 0, estimatedDelivery: '3–4 business days' },
  { state: 'FCT - Abuja', hub: 'Abuja', distanceKm: 750, baseFee: 3900, extraPerKg: 0, estimatedDelivery: '3–4 business days' },
  { state: 'Niger', hub: 'Minna', distanceKm: 760, baseFee: 3900, extraPerKg: 0, estimatedDelivery: '3–4 business days' },
  { state: 'Plateau', hub: 'Jos', distanceKm: 950, baseFee: 4400, extraPerKg: 0, estimatedDelivery: '4 business days' },

  // North West
  { state: 'Kaduna', hub: 'Kaduna', distanceKm: 950, baseFee: 4400, extraPerKg: 0, estimatedDelivery: '4 business days' },
  { state: 'Kano', hub: 'Kano', distanceKm: 1150, baseFee: 4900, extraPerKg: 0, estimatedDelivery: '4–5 business days' },
  { state: 'Kebbi', hub: 'Birnin Kebbi', distanceKm: 1050, baseFee: 4600, extraPerKg: 0, estimatedDelivery: '4–5 business days' },
  { state: 'Zamfara', hub: 'Gusau', distanceKm: 1100, baseFee: 4750, extraPerKg: 0, estimatedDelivery: '4–5 business days' },
  { state: 'Sokoto', hub: 'Sokoto', distanceKm: 1200, baseFee: 5000, extraPerKg: 0, estimatedDelivery: '4–5 business days' },
  { state: 'Katsina', hub: 'Katsina', distanceKm: 1250, baseFee: 5100, extraPerKg: 0, estimatedDelivery: '4–5 business days' },
  { state: 'Jigawa', hub: 'Dutse', distanceKm: 1300, baseFee: 5250, extraPerKg: 0, estimatedDelivery: '4–5 business days' },

  // North East
  { state: 'Bauchi', hub: 'Bauchi', distanceKm: 1180, baseFee: 4950, extraPerKg: 0, estimatedDelivery: '4–5 business days' },
  { state: 'Gombe', hub: 'Gombe', distanceKm: 1300, baseFee: 5250, extraPerKg: 0, estimatedDelivery: '5 business days' },
  { state: 'Taraba', hub: 'Jalingo', distanceKm: 1200, baseFee: 5000, extraPerKg: 0, estimatedDelivery: '4–5 business days' },
  { state: 'Adamawa', hub: 'Yola', distanceKm: 1400, baseFee: 5500, extraPerKg: 0, estimatedDelivery: '5 business days' },
  { state: 'Yobe', hub: 'Damaturu', distanceKm: 1500, baseFee: 5750, extraPerKg: 0, estimatedDelivery: '5 business days' },
  {
    state: 'Borno',
    hub: 'Maiduguri',
    distanceKm: 1600,
    baseFee: 6000,
    extraPerKg: 0,
    estimatedDelivery: '5–6 business days',
    methodName: 'Borno (Maiduguri) Delivery',
    label: 'Borno (Maiduguri)',
  },
];

export const DELIVERY_ZONES: readonly DeliveryZone[] = STATE_RATES.map((rate) => ({
  id: slugifyState(rate.state),
  state: rate.state,
  label: rate.label || rate.state,
  hub: rate.hub,
  distanceKm: rate.distanceKm,
  methodName: rate.methodName || `${rate.state} Delivery`,
  baseFee: rate.baseFee,
  extraPerKg: rate.extraPerKg,
  price: rate.baseFee,
  estimatedDelivery: rate.estimatedDelivery,
  freeShippingThreshold: null,
  states: [rate.state],
})) as readonly DeliveryZone[];

const STATE_ALIASES: Record<string, string> = {
  abuja: 'FCT - Abuja',
  fct: 'FCT - Abuja',
  'fct - abuja': 'FCT - Abuja',
  'federal capital territory': 'FCT - Abuja',
  maiduguri: 'Borno',
  'borno (maiduguri)': 'Borno',
};

function normalizeStateName(state?: string | null): string {
  const normalized = (state || '').trim().toLowerCase();
  if (!normalized) return '';
  return (STATE_ALIASES[normalized] || normalized).toLowerCase();
}

/**
 * Resolve the delivery route for a Nigerian state name. Returns null when no
 * state has been chosen yet (so checkout can prompt before showing a price).
 */
export function getDeliveryZoneForState(state?: string | null): DeliveryZone | null {
  const normalized = normalizeStateName(state);
  if (!normalized) return null;
  return (
    DELIVERY_ZONES.find((zone) => zone.state.toLowerCase() === normalized) ||
    DELIVERY_ZONES.find((zone) => zone.states.some((name) => name.toLowerCase() === normalized)) ||
    null
  );
}

/** Match an active shipping method row back to its state route. */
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

/** True for destinations outside Lagos (all other 35 states and the FCT). */
export function isOutsideLagosState(state?: string | null): boolean {
  const zone = getDeliveryZoneForState(state);
  if (!zone) return false;
  return zone.state !== 'Lagos';
}

export interface ParcelLine {
  title: string;
  quantity: number;
  /** Immediate/top-level category slug, used to confirm heavy-item eligibility. */
  categorySlug?: string | null;
  /** Immediate/top-level category name, used as a fallback to the slug. */
  categoryName?: string | null;
}

/** Appliances, electronics and solar/power items at or above this weight are heavy. */
export const HEAVY_ITEM_MIN_WEIGHT_KG = 15;

/** Retained for display/back-compat; pricing is driven by heavy item counts. */
export const VERY_LARGE_ITEM_MIN_WEIGHT_KG = 30;

/** Heavy-item delivery pricing (appliances, electronics, solar & power). */
export const HEAVY_ITEM_DELIVERY_RATE = 7150;
export const FAR_NORTH_HEAVY_EXTRA = 1500;
export const MULTI_ITEM_DELIVERY_MULTIPLIER = 2;

/** North Central / Middle Belt states: heavy items are ₦7,150 each. */
export const MIDDLE_BELT_STATES: readonly string[] = [
  'Kwara',
  'Kogi',
  'Benue',
  'Nasarawa',
  'FCT - Abuja',
  'Niger',
  'Plateau',
];

/** North West + North East states: heavy items are ₦8,650 each. */
export const FAR_NORTH_STATES: readonly string[] = [
  'Kaduna',
  'Kano',
  'Kebbi',
  'Zamfara',
  'Sokoto',
  'Katsina',
  'Jigawa',
  'Bauchi',
  'Gombe',
  'Taraba',
  'Adamawa',
  'Yobe',
  'Borno',
];

/** South East + South South states: heavy items use the same northern calculation. */
export const EAST_STATES: readonly string[] = [
  'Abia',
  'Anambra',
  'Ebonyi',
  'Enugu',
  'Imo',
  'Akwa Ibom',
  'Bayelsa',
  'Cross River',
  'Delta',
  'Edo',
  'Rivers',
];

/** Routes beyond this distance use the Far North long-distance heavy step. */
export const HEAVY_ITEM_LONG_DISTANCE_KM = 950;

export type DeliveryRegion = 'middle-belt' | 'far-north' | 'east' | 'other';

/** Classify a route into the heavy-item pricing region. */
export function getDeliveryRegion(zone: DeliveryZone): DeliveryRegion {
  if (MIDDLE_BELT_STATES.includes(zone.state)) return 'middle-belt';
  if (FAR_NORTH_STATES.includes(zone.state)) return 'far-north';
  if (EAST_STATES.includes(zone.state)) return 'east';
  return 'other';
}

export function isMiddleBeltZone(zone: DeliveryZone): boolean {
  return getDeliveryRegion(zone) === 'middle-belt';
}

export function isFarNorthZone(zone: DeliveryZone): boolean {
  return getDeliveryRegion(zone) === 'far-north';
}

export function isEastZone(zone: DeliveryZone): boolean {
  return getDeliveryRegion(zone) === 'east';
}

/**
 * Single heavy-item delivery fee for a route (internal pricing only):
 * - Middle Belt / North Central: ₦7,150
 * - East (South East + South South): ₦7,150 within the 950 km band; routes
 *   beyond 950 km add the same ₦1,500 long-distance step as Far North
 * - Far North: ₦8,650 (₦7,150 + ₦1,500)
 * - Lagos and South West: the normal route rate
 */
export function getHeavyItemUnitFee(zone: DeliveryZone): number {
  const region = getDeliveryRegion(zone);
  if (region === 'middle-belt') return HEAVY_ITEM_DELIVERY_RATE;
  if (region === 'far-north') return HEAVY_ITEM_DELIVERY_RATE + FAR_NORTH_HEAVY_EXTRA;
  if (region === 'east') {
    return (
      HEAVY_ITEM_DELIVERY_RATE +
      (zone.distanceKm > HEAVY_ITEM_LONG_DISTANCE_KM ? FAR_NORTH_HEAVY_EXTRA : 0)
    );
  }
  return zone.baseFee;
}

/**
 * Categories covered by heavy-item pricing. The storefront passes a product's
 * immediate category slug (subcategory or top level), while the server passes
 * the resolved top-level category; both match this set.
 */
const HEAVY_ITEM_CATEGORY_SLUGS: ReadonlySet<string> = new Set([
  // Appliances
  'appliances',
  'air-conditioners',
  'fans-and-cooling',
  'fridges-and-freezers',
  'home-appliances',
  'kitchen-appliances',
  'washing-machines-and-dryers',
  // Electronics
  'electronics',
  'accessories-and-connectivity',
  'audio-and-wearables',
  'cables-and-adapters',
  'cameras-and-photography',
  'everyday-gadgets',
  'headphones-and-earbuds',
  'projectors',
  'security-and-surveillance',
  'smart-home-and-entertainment',
  'gaming-and-streaming',
  'smart-home',
  'speakers',
  'smartwatches-and-wearables',
  'tvs-and-home-theatre',
  // Solar and Power
  'power-and-solar-solutions',
  'generators-and-backup-power',
  'power-banks-and-chargers',
  'solar-and-inverters',
  'stabilizers-and-ups',
]);

const HEAVY_ITEM_CATEGORY_NAMES: ReadonlySet<string> = new Set([
  // Appliances
  'appliances',
  'air conditioners',
  'fans and cooling',
  'fridges and freezers',
  'home appliances',
  'kitchen appliances',
  'washing machines and dryers',
  // Electronics
  'electronics',
  'accessories and connectivity',
  'audio and wearables',
  'cables and adapters',
  'cameras and photography',
  'everyday gadgets',
  'headphones and earbuds',
  'projectors',
  'security and surveillance',
  'smart home and entertainment',
  'gaming and streaming',
  'smart home',
  'speakers',
  'smartwatches and wearables',
  'tvs and home theatre',
  // Solar and Power
  'solar and power',
  'solar & power',
  'generators and backup power',
  'generator and backup power',
  'power banks and chargers',
  'solar and inverters',
  'stabilizers and ups',
]);

export function isHeavyItemCategorySlug(slug?: string | null): boolean {
  const normalized = (slug || '').trim().toLowerCase();
  return normalized.length > 0 && HEAVY_ITEM_CATEGORY_SLUGS.has(normalized);
}

export function isHeavyItemCategoryName(name?: string | null): boolean {
  const normalized = (name || '').trim().toLowerCase();
  return normalized.length > 0 && HEAVY_ITEM_CATEGORY_NAMES.has(normalized);
}

/** True when a title is estimated at or above the heavy freight threshold. */
export function isHeavyParcelItemTitle(title: string): boolean {
  return estimateItemWeightKg(title) >= HEAVY_ITEM_MIN_WEIGHT_KG;
}

/**
 * Estimate the shipping weight of one item in kilograms from its product
 * title. Shared by the storefront and the server so the quoted fee matches.
 * Values are intentionally conservative package weights, not net device specs.
 * Titles are read for size clues (kVA for generators, door style for fridges,
 * AC type) so heavy items are weighed as accurately as possible before checkout.
 */
export function estimateItemWeightKg(title: string): number {
  const t = (title || '').toLowerCase();

  // Generators: size from the kVA rating when the title states it.
  if (/generator|gen\s+set/.test(t)) {
    const kvaMatch = t.match(/(\d+(?:\.\d+)?)\s*kva\b/);
    if (!kvaMatch) return 25;
    const kva = Number(kvaMatch[1]);
    if (!Number.isFinite(kva) || kva <= 0) return 25;
    if (kva <= 1.5) return 20;
    if (kva <= 3) return 30;
    if (kva <= 5) return 45;
    if (kva <= 10) return 80;
    return 120;
  }

  // Air conditioners: type drives the outdoor + indoor unit weight.
  if (/air[\s-]?conditioner|split\s+ac|standing\s+ac|window\s+ac|\bac\s+unit\b/.test(t)) {
    if (/standing|floor[\s-]?standing|tower|vertical/.test(t)) return 35;
    if (/window/.test(t)) return 20;
    return 25;
  }

  // Refrigeration & laundry (largest packaged items in the catalogue).
  if (/refrigerator|fridge|freezer/.test(t)) {
    if (/side[\s-]?by[\s-]?side/.test(t)) return 60;
    if (/double[\s-]?door|french[\s-]?door/.test(t)) return 45;
    return 30;
  }
  if (/washing\s+machine|dryer/.test(t)) return 30;
  if (/mattress/.test(t)) return 25;
  if (/treadmill/.test(t)) return 45;
  if (/bicycle|bike/.test(t)) return 18;
  if (/sewing\s+machine/.test(t)) return 12;
  if (/water\s+dispenser/.test(t)) return 12;

  // Kitchen appliances: freestanding cookers/ovens are bulky; countertop ones are not.
  if (/gas\s+cooker|standing\s+cooker|electric\s+oven|baking\s+oven/.test(t)) return 30;
  if (/air\s+cooler/.test(t)) return 8;

  // Other power equipment and home appliances
  if (/solar\s+panel|inverter|power\s+station/.test(t)) return 10;
  if (/battery/.test(t)) return 8;
  if (/stabilizer|\bups\b/.test(t)) return 5;

  // Home entertainment and appliances
  if (/television|smart\s+tv|led\s+tv|oled|qled|\btv\b/.test(t)) return 7;
  if (/monitor/.test(t)) return 4;
  if (/soundbar|home\s+theatre|subwoofer|speaker/.test(t)) return 3;
  if (/printer|scanner/.test(t)) return 6;
  if (/projector/.test(t)) return 2;
  if (/microwave|oven/.test(t)) return 8;
  if (/rice\s+cooker|air\s+fryer/.test(t)) return 4;
  if (/blender|kettle|standing\s+fan|table\s+fan|ceiling\s+fan/.test(t)) return 3;

  // Computing and gadgets
  if (/laptop|notebook|macbook|chromebook/.test(t)) return 2;
  if (/desktop|all[\s-]in[\s-]one\s+pc/.test(t)) return 5;
  if (/tablet|\bipad\b/.test(t)) return 0.8;
  if (/router|mifi|modem/.test(t)) return 0.6;
  if (/power\s+bank/.test(t)) return 0.5;
  if (/smartphone|\bphone\b|iphone|galaxy|redmi|pixel|tecno|infinix|itel|nokia/.test(t)) return 0.4;
  if (/smart\s*watch|\bwatch\b/.test(t)) return 0.3;
  if (/earbuds|earphone|headphone|headset/.test(t)) return 0.4;
  if (/keyboard/.test(t)) return 1;
  if (/mouse|charger|cable|adapter|memory\s+card|flash\s+drive|\busb\b|hub/.test(t)) return 0.2;

  return 0.6;
}

/**
 * True when an item qualifies as heavy freight: it must be in an eligible
 * category (Appliances, Electronics or Solar & Power) and have an estimated
 * weight of at least 15 kg. Lines without category metadata (older saved
 * carts) fall back to the weight threshold alone.
 */
export function isHeavyItemTitle(
  title: string,
  categorySlug?: string | null,
  categoryName?: string | null
): boolean {
  if (!isHeavyParcelItemTitle(title)) return false;
  const hasCategory = Boolean((categorySlug || '').trim() || (categoryName || '').trim());
  if (!hasCategory) return true;
  return isHeavyItemCategorySlug(categorySlug) || isHeavyItemCategoryName(categoryName);
}

export interface ParcelWeightBreakdown {
  /** Raw estimated weight of all items in kg (unrounded). */
  rawWeightKg: number;
  /** Estimated total weight in whole kg (minimum 1). */
  billableWeightKg: number;
  /** Estimated weight of heavy items, in whole kg (0 when none). */
  billableHeavyWeightKg: number;
  /** Estimated weight of small/medium items, in whole kg. */
  billableStandardWeightKg: number;
  /** True when the parcel contains at least one heavy item. */
  hasHeavyItems: boolean;
  /** Total number of units in the parcel (sum of quantities). */
  itemCount: number;
  /** Number of units estimated as very large freight (30 kg+). */
  veryLargeItemCount: number;
  /** Number of units charged at the heavy-item delivery rate. */
  heavyItemCount: number;
  /** Number of small/medium units charged at the standard route rate. */
  standardItemCount: number;
}

/**
 * Estimate parcel weight split into heavy and small/medium portions, and count
 * units for heavy-item and multi-item delivery pricing.
 */
export function estimateOrderParcel(lines: ParcelLine[]): ParcelWeightBreakdown {
  let heavyRaw = 0;
  let standardRaw = 0;
  let itemCount = 0;
  let veryLargeItemCount = 0;
  let heavyItemCount = 0;
  for (const line of lines || []) {
    const qty = Math.max(1, Math.floor(Number(line.quantity) || 1));
    const itemWeight = estimateItemWeightKg(line.title);
    const heavy = isHeavyItemTitle(line.title, line.categorySlug, line.categoryName);
    itemCount += qty;
    if (itemWeight >= VERY_LARGE_ITEM_MIN_WEIGHT_KG) veryLargeItemCount += qty;
    if (heavy) {
      heavyItemCount += qty;
      heavyRaw += itemWeight * qty;
    } else {
      standardRaw += itemWeight * qty;
    }
  }
  const standardItemCount = Math.max(0, itemCount - heavyItemCount);
  const billableHeavyWeightKg = heavyRaw > 0 ? Math.ceil(heavyRaw - 1e-9) : 0;
  const billableStandardWeightKg = standardRaw > 0 ? Math.ceil(standardRaw - 1e-9) : 0;
  return {
    rawWeightKg: heavyRaw + standardRaw,
    billableWeightKg: Math.max(1, billableHeavyWeightKg + billableStandardWeightKg),
    billableHeavyWeightKg,
    billableStandardWeightKg,
    hasHeavyItems: heavyItemCount > 0,
    itemCount: Math.max(1, itemCount),
    veryLargeItemCount,
    heavyItemCount,
    standardItemCount,
  };
}

/**
 * Total estimated parcel weight in whole kilograms (minimum 1 kg). Kept for
 * display and for callers that only need the combined weight.
 */
export function estimateOrderWeightKg(lines: ParcelLine[]): number {
  return estimateOrderParcel(lines).billableWeightKg;
}

/**
 * Door-delivery fee for a route and parcel.
 *
 * - Each heavy item (Appliances, Electronics, Solar & Power at 15 kg+) is
 *   charged its single-item heavy fee: ₦7,150 in Middle Belt / North Central
 *   and East within the 950 km band, ₦8,650 in Far North (and East beyond
 *   950 km), and the normal state route rate in Lagos and South West.
 * - One small/medium item is charged the normal state route rate; two or more
 *   small/medium items are charged double that route rate.
 * - Heavy and small/medium portions of a mixed cart are added together.
 */
export function calculateDeliveryFee(
  zone: DeliveryZone,
  parcel: ParcelWeightBreakdown
): number {
  const heavyCount = Math.max(0, Math.floor(Number(parcel.heavyItemCount) || 0));
  const standardCount = Math.max(
    0,
    Math.floor(
      Number(
        parcel.standardItemCount ??
          Math.max(0, Math.floor(Number(parcel.itemCount) || 0) - heavyCount)
      ) || 0
    )
  );
  let fee = 0;
  if (heavyCount > 0) fee += heavyCount * getHeavyItemUnitFee(zone);
  if (standardCount > 0) {
    fee +=
      zone.baseFee * (standardCount >= 2 ? MULTI_ITEM_DELIVERY_MULTIPLIER : 1);
  }
  return Number(fee.toFixed(2));
}

export interface EstimatedDeliveryQuote {
  zone: DeliveryZone;
  billableWeightKg: number;
  billableHeavyWeightKg: number;
  parcel: ParcelWeightBreakdown;
  fee: number;
}

/** Convenience helper for UI that quotes one state with a list of items. */
export function estimateDeliveryForState(
  state: string | null | undefined,
  lines: ParcelLine[]
): EstimatedDeliveryQuote | null {
  const zone = getDeliveryZoneForState(state);
  if (!zone) return null;
  const parcel = estimateOrderParcel(lines);
  return {
    zone,
    billableWeightKg: parcel.billableWeightKg,
    billableHeavyWeightKg: parcel.billableHeavyWeightKg,
    parcel,
    fee: calculateDeliveryFee(zone, parcel),
  };
}
