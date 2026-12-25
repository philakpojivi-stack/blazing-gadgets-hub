import type { Category } from '@/types';

/**
 * Categories are stored as a self-referencing tree:
 *   Electronics
 *     Computing
 *       Laptops
 *   Household & Office Items
 *     Home Appliances
 *
 * These helpers keep every category surface (storefront, filters, product
 * form and admin) working with the same hierarchy rules.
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
