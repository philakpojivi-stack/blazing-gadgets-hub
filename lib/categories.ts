import type { Category } from '@/types';

/**
 * Categories are stored as a self-referencing tree:
 *   Phones and Tablets
 *     Mobile Phones
 *     Tablets
 *     Mobile Accessories
 *   Laptops
 *     Laptops
 *     Laptop Accessories
 *   Electronics
 *     Audio and Wearables
 *       Speakers
 *       Headphones and Earbuds
 *       Smartwatches and Wearables
 *     Smart Home and Entertainment
 *     Projectors
 *     Cameras and Photography
 *     Security and Surveillance
 *     Accessories and Connectivity
 *   Appliances
 *     Air Conditioners
 *     Fridges and Freezers
 *     Washing Machines and Dryers
 *     Kitchen Appliances
 *     Home Appliances
 *     Fans and Cooling
 *   Solar and Power
 *     Power Banks and Chargers
 *     Solar and Inverters
 *     Generator and Backup Power
 *     Stabilizers and UPS
 *   Storage, Routers and MiFi
 *     Storage Drives
 *     Memory Cards and Flash
 *     Routers and Networking
 *     MiFi Devices
 *
 * Main groups sit at the top level and carry their own subcategories.
 */

export interface CategoryTreeItem {
  id: string;
  name: string;
  slug?: string;
  parent_id: string | null;
  sort_order?: number | null;
}

export function getChildCategories<T extends CategoryTreeItem>(
  categories: T[],
  parentId: string | null
): T[] {
  return categories
    .filter((category) => (category.parent_id ?? null) === parentId)
    .sort(
      (a, b) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name)
    );
}

/**
 * Main category groups shown across the storefront (header, homepage tiles,
 * category directory, filters, search and footer).
 *
 * Specific groups such as Phones and Tablets, Laptops, Electronics,
 * Appliances, Solar and Power and Storage, Routers and MiFi are top-level
 * categories with their own subcategories, so the storefront spreads them out
 * instead of bundling everything under one umbrella department.
 */
export function getStorefrontCategoryGroups<T extends CategoryTreeItem>(
  categories: T[]
): T[] {
  return getChildCategories(categories, null);
}

/** Includes the category itself and every descendant at any depth. */
export function getCategoryDescendantIds(
  categories: CategoryTreeItem[],
  categoryId: string
): string[] {
  const childrenByParent = new Map<string, string[]>();
  categories.forEach((category) => {
    if (!category.parent_id) return;
    const list = childrenByParent.get(category.parent_id) ?? [];
    list.push(category.id);
    childrenByParent.set(category.parent_id, list);
  });

  const ids: string[] = [];
  const seen = new Set<string>();
  const queue = [categoryId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    if (seen.has(current)) continue;
    seen.add(current);
    ids.push(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      if (!seen.has(childId)) queue.push(childId);
    }
  }
  return ids;
}

export function isCategoryWithin(
  categories: CategoryTreeItem[],
  categoryId: string,
  ancestorId: string
): boolean {
  return getCategoryDescendantIds(categories, ancestorId).includes(categoryId);
}

export interface CategoryOption<T extends CategoryTreeItem = Category> {
  category: T;
  depth: number;
}

/** Depth-first list of categories with indentation depth for select inputs. */
export function flattenCategoryOptions<T extends CategoryTreeItem>(
  categories: T[]
): CategoryOption<T>[] {
  const options: CategoryOption<T>[] = [];
  const seen = new Set<string>();

  const walk = (parentId: string | null, depth: number) => {
    for (const category of getChildCategories(categories, parentId)) {
      if (seen.has(category.id)) continue;
      seen.add(category.id);
      options.push({ category, depth });
      walk(category.id, depth + 1);
    }
  };

  walk(null, 0);
  return options;
}
