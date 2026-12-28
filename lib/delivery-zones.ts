import type { ShippingMethod } from '@/types';

/**
 * Structured, GIG Logistics-style door delivery pricing for Blazing Gadgets Hub.
 *
 * Every one of the 36 states and the FCT has its own route rate based on its
 * road distance from our Lagos hub:
 *   standard items: base fee for the first 1 kg + (billable kg - 1) × extra-per-kg rate
 *
 * Heavy/bulky items (deep freezers, refrigerators, washing machines, generators,
 * air conditioners — items our title-based estimator weighs at 15 kg or more)
 * are billed at the Jumia Delivery base rate for the destination state plus a
 * flat ₦1,500 additional difference, instead of the per-kg route rate. The
 * weight/heavy calculation is internal only and never shown to the customer.
 *
 * Billable weight is estimated from the parcel contents (see
 * `estimateOrderParcel`) so the storefront, checkout and server all agree.
 * Borno (Maiduguri) is a distinct route and is never merged with another state.
 *
 * Keep the matching `shipping_methods` rows in migration 037 aligned with this
 * table. The server recalculates every door-delivery fee from this table.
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
  /** Delivery fee for the first 1 kg. */
  baseFee: number;
  /** Fee added for each additional kg after the first. */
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
  { state: 'Lagos', hub: 'Lagos', distanceKm: 0, baseFee: 2500, extraPerKg: 500, estimatedDelivery: '1–2 business days' },
  { state: 'Ogun', hub: 'Abeokuta', distanceKm: 80, baseFee: 4000, extraPerKg: 600, estimatedDelivery: '1–2 business days' },
  { state: 'Oyo', hub: 'Ibadan', distanceKm: 130, baseFee: 5000, extraPerKg: 700, estimatedDelivery: '2 business days' },
  { state: 'Osun', hub: 'Osogbo', distanceKm: 230, baseFee: 5200, extraPerKg: 750, estimatedDelivery: '2–3 business days' },
  { state: 'Ekiti', hub: 'Ado-Ekiti', distanceKm: 360, baseFee: 5500, extraPerKg: 800, estimatedDelivery: '2–3 business days' },
  { state: 'Ondo', hub: 'Akure', distanceKm: 300, baseFee: 5500, extraPerKg: 800, estimatedDelivery: '2–3 business days' },

  // South South
  { state: 'Edo', hub: 'Benin City', distanceKm: 320, baseFee: 5500, extraPerKg: 800, estimatedDelivery: '2–3 business days' },
  { state: 'Delta', hub: 'Asaba', distanceKm: 460, baseFee: 5800, extraPerKg: 850, estimatedDelivery: '2–3 business days' },
  { state: 'Anambra', hub: 'Awka', distanceKm: 430, baseFee: 5800, extraPerKg: 850, estimatedDelivery: '2–3 business days' },
  { state: 'Imo', hub: 'Owerri', distanceKm: 530, baseFee: 6000, extraPerKg: 900, estimatedDelivery: '3 business days' },
  { state: 'Abia', hub: 'Umuahia', distanceKm: 560, baseFee: 6200, extraPerKg: 950, estimatedDelivery: '3 business days' },
  { state: 'Rivers', hub: 'Port Harcourt', distanceKm: 620, baseFee: 6500, extraPerKg: 1000, estimatedDelivery: '3–4 business days' },
  { state: 'Bayelsa', hub: 'Yenagoa', distanceKm: 700, baseFee: 6800, extraPerKg: 1050, estimatedDelivery: '3–4 business days' },
  { state: 'Akwa Ibom', hub: 'Uyo', distanceKm: 660, baseFee: 6500, extraPerKg: 1000, estimatedDelivery: '3–4 business days' },
  { state: 'Cross River', hub: 'Calabar', distanceKm: 750, baseFee: 7000, extraPerKg: 1100, estimatedDelivery: '3–4 business days' },

  // South East
  { state: 'Enugu', hub: 'Enugu', distanceKm: 500, baseFee: 6000, extraPerKg: 900, estimatedDelivery: '3 business days' },
  { state: 'Ebonyi', hub: 'Abakaliki', distanceKm: 540, baseFee: 6200, extraPerKg: 950, estimatedDelivery: '3 business days' },

  // North Central / Middle Belt
  { state: 'Kwara', hub: 'Ilorin', distanceKm: 310, baseFee: 5200, extraPerKg: 750, estimatedDelivery: '2–3 business days' },
  { state: 'Kogi', hub: 'Lokoja', distanceKm: 500, baseFee: 5500, extraPerKg: 800, estimatedDelivery: '3 business days' },
  { state: 'Benue', hub: 'Makurdi', distanceKm: 680, baseFee: 6800, extraPerKg: 1050, estimatedDelivery: '3–4 business days' },
  { state: 'Nasarawa', hub: 'Lafia', distanceKm: 700, baseFee: 6800, extraPerKg: 1050, estimatedDelivery: '3–4 business days' },
  { state: 'FCT - Abuja', hub: 'Abuja', distanceKm: 750, baseFee: 6500, extraPerKg: 1000, estimatedDelivery: '3–4 business days' },
  { state: 'Niger', hub: 'Minna', distanceKm: 760, baseFee: 6800, extraPerKg: 1050, estimatedDelivery: '3–4 business days' },
  { state: 'Plateau', hub: 'Jos', distanceKm: 950, baseFee: 7500, extraPerKg: 1150, estimatedDelivery: '4 business days' },

  // North West
  { state: 'Kaduna', hub: 'Kaduna', distanceKm: 950, baseFee: 7500, extraPerKg: 1150, estimatedDelivery: '4 business days' },
  { state: 'Kano', hub: 'Kano', distanceKm: 1150, baseFee: 8000, extraPerKg: 1250, estimatedDelivery: '4–5 business days' },
  { state: 'Kebbi', hub: 'Birnin Kebbi', distanceKm: 1050, baseFee: 8000, extraPerKg: 1200, estimatedDelivery: '4–5 business days' },
  { state: 'Zamfara', hub: 'Gusau', distanceKm: 1100, baseFee: 8200, extraPerKg: 1250, estimatedDelivery: '4–5 business days' },
  { state: 'Sokoto', hub: 'Sokoto', distanceKm: 1200, baseFee: 8500, extraPerKg: 1300, estimatedDelivery: '4–5 business days' },
  { state: 'Katsina', hub: 'Katsina', distanceKm: 1250, baseFee: 8500, extraPerKg: 1300, estimatedDelivery: '4–5 business days' },
  { state: 'Jigawa', hub: 'Dutse', distanceKm: 1300, baseFee: 8500, extraPerKg: 1300, estimatedDelivery: '4–5 business days' },

  // North East
  { state: 'Bauchi', hub: 'Bauchi', distanceKm: 1180, baseFee: 8200, extraPerKg: 1250, estimatedDelivery: '4–5 business days' },
  { state: 'Gombe', hub: 'Gombe', distanceKm: 1300, baseFee: 8500, extraPerKg: 1300, estimatedDelivery: '5 business days' },
  { state: 'Taraba', hub: 'Jalingo', distanceKm: 1200, baseFee: 8500, extraPerKg: 1300, estimatedDelivery: '4–5 business days' },
  { state: 'Adamawa', hub: 'Yola', distanceKm: 1400, baseFee: 9000, extraPerKg: 1400, estimatedDelivery: '5 business days' },
  { state: 'Yobe', hub: 'Damaturu', distanceKm: 1500, baseFee: 9000, extraPerKg: 1400, estimatedDelivery: '5 business days' },
  {
    state: 'Borno',
    hub: 'Maiduguri',
    distanceKm: 1600,
    baseFee: 9500,
    extraPerKg: 1500,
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
}

/** Published Jumia Delivery small-package base rate by destination state. */
const JUMIA_BASE_RATES: Record<string, number> = {
  Lagos: 1400,
  'FCT - Abuja': 1700,
  Rivers: 1700,
  Abia: 1600,
  Kano: 1600,
};

/** Base rate used for every other state on the Jumia Delivery table. */
export const JUMIA_DEFAULT_BASE_RATE = 1600;

/** Flat markup added on top of the Jumia rate for heavy/bulky items. */
export const HEAVY_ITEM_ADDITIONAL_FEE = 1500;

/** Jumia Delivery base rate for a route's destination state. */
export function getJumiaBaseRate(zone: DeliveryZone): number {
  return JUMIA_BASE_RATES[zone.state] ?? JUMIA_DEFAULT_BASE_RATE;
}

/** Items estimated at or above this weight are billed as heavy/bulky freight. */
export const HEAVY_ITEM_MIN_WEIGHT_KG = 15;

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

/** True when a title is estimated as heavy/bulky freight (≥ 15 kg). */
export function isHeavyItemTitle(title: string): boolean {
  return estimateItemWeightKg(title) >= HEAVY_ITEM_MIN_WEIGHT_KG;
}

export interface ParcelWeightBreakdown {
  /** Raw estimated weight of all items in kg (unrounded). */
  rawWeightKg: number;
  /** Billable total weight in whole kg (minimum 1). */
  billableWeightKg: number;
  /** Billable weight of heavy/bulky items, in whole kg (0 when none). */
  billableHeavyWeightKg: number;
  /** Billable weight of standard items, in whole kg. */
  billableStandardWeightKg: number;
  /** True when the parcel contains at least one heavy/bulky item. */
  hasHeavyItems: boolean;
}

/**
 * Estimate parcel weight split into heavy/bulky and standard portions. Each
 * portion is rounded up to whole kilograms; the heavy portion triggers the
 * flat Jumia rate + ₦1,500 heavy fee and the standard portion uses the route's
 * first-kg base fee + extra-per-kg tier.
 */
export function estimateOrderParcel(lines: ParcelLine[]): ParcelWeightBreakdown {
  let heavyRaw = 0;
  let standardRaw = 0;
  for (const line of lines || []) {
    const qty = Math.max(1, Math.floor(Number(line.quantity) || 1));
    const itemWeight = estimateItemWeightKg(line.title);
    if (itemWeight >= HEAVY_ITEM_MIN_WEIGHT_KG) heavyRaw += itemWeight * qty;
    else standardRaw += itemWeight * qty;
  }
  const billableHeavyWeightKg = heavyRaw > 0 ? Math.ceil(heavyRaw - 1e-9) : 0;
  const billableStandardWeightKg = standardRaw > 0 ? Math.ceil(standardRaw - 1e-9) : 0;
  return {
    rawWeightKg: heavyRaw + standardRaw,
    billableWeightKg: Math.max(1, billableHeavyWeightKg + billableStandardWeightKg),
    billableHeavyWeightKg,
    billableStandardWeightKg,
    hasHeavyItems: heavyRaw > 0,
  };
}

/**
 * Total billable parcel weight in whole kilograms (minimum 1 kg). Kept for
 * display and for callers that only need the combined weight.
 */
export function estimateOrderWeightKg(lines: ParcelLine[]): number {
  return estimateOrderParcel(lines).billableWeightKg;
}

/**
 * Door-delivery fee for a route.
 *
 * - Standard weight: base fee for the first kg + extra-per-kg rate for each
 *   additional kg.
 * - Heavy/bulky items (`billableHeavyWeightKg` > 0): Jumia Delivery base rate
 *   for the destination state + a flat ₦1,500 additional difference.
 */
export function calculateDeliveryFee(
  zone: DeliveryZone,
  billableWeightKg: number,
  billableHeavyWeightKg = 0
): number {
  const heavyKg = Math.max(0, Math.floor(Number(billableHeavyWeightKg) || 0));
  if (heavyKg > 0) {
    return Number((getJumiaBaseRate(zone) + HEAVY_ITEM_ADDITIONAL_FEE).toFixed(2));
  }
  const totalKg = Math.max(1, Math.ceil(Number(billableWeightKg) || 1));
  return Number((zone.baseFee + (totalKg - 1) * zone.extraPerKg).toFixed(2));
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
    fee: calculateDeliveryFee(
      zone,
      parcel.billableWeightKg,
      parcel.billableHeavyWeightKg
    ),
  };
}
