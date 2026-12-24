import type { Product } from '@/types';
import { getEffectivePrice } from '@/lib/utils';

/**
 * Number of Featured products shown in the homepage preview grid.
 * The complete (current) Featured collection lives at /featured.
 */
export const FEATURED_PREVIEW_LIMIT = 4;

/**
 * Order published Featured products for display:
 *  1. highest-value featured product first,
 *  2. then the highest-value product from each different category,
 *  3. then any remaining featured products by value.
 *
 * This keeps the preview grid visually varied (for example, a laptop next to a
 * smartphone or power bank) instead of stacking near-identical items together.
 * It never adds, removes or reorders which products are Featured in the DB.
 */
export function orderFeaturedForDisplay(products: Product[]): Product[] {
  const sorted = [...products].sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
  const picked: Product[] = [];
  const pickedIds = new Set<string>();
  const seenCategories = new Set<string>();

  for (const product of sorted) {
    const key = product.category_id || product.category?.id || `product:${product.id}`;
    if (!seenCategories.has(key)) {
      seenCategories.add(key);
      picked.push(product);
      pickedIds.add(product.id);
    }
  }

  for (const product of sorted) {
    if (!pickedIds.has(product.id)) {
      picked.push(product);
      pickedIds.add(product.id);
    }
  }

  return picked;
}
