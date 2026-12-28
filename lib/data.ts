import { createServerSupabaseClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_HERO_SLIDES,
  DEFAULT_PROMO_BANNER,
  DEFAULT_SHIPPING_METHODS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SOCIAL_POSTS,
  DEFAULT_TESTIMONIALS,
} from '@/lib/fallback-data';
import type {
  Category,
  HeroSlide,
  Product,
  PromoBanner,
  Review,
  SeoSettings,
  ShippingMethod,
  SiteSettings,
  SocialPost,
  Testimonial,
} from '@/types';
import { mergePageContent } from '@/lib/storefront-content';
import { getCategoryDescendantIds } from '@/lib/categories';
import { getAvailabilityInfo, getEffectivePrice, isSaleActive } from '@/lib/utils';

type ProductRow = Product & {
  reviews?: { rating: number }[] | null;
};

const PRODUCT_SELECT =
  '*, category:categories(*), images:product_images(*), options:product_options(*, values:product_option_values(*)), variants:product_variants(*), reviews(rating)';

function normalizeProduct(row: ProductRow): Product {
  const ratings = Array.isArray(row.reviews) ? row.reviews : [];
  const reviewCount = ratings.length;
  const avgRating =
    reviewCount > 0
      ? Number((ratings.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(2))
      : 0;

  // Source/listing links are admin-only reference data and must never be
  // serialized into public pages or storefront client payloads.
  const { reviews: _reviews, source_url: _sourceUrl, ...rest } = row;
  return {
    ...(rest as Product),
    images: [...(row.images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    use_cases: Array.isArray(row.use_cases) ? row.use_cases : [],
    key_features: Array.isArray(row.key_features) ? row.key_features : [],
    compatibility: Array.isArray(row.compatibility) ? row.compatibility : [],
    package_contents: Array.isArray(row.package_contents) ? row.package_contents : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    specifications: Array.isArray(row.specifications) ? row.specifications : [],
    availability_status: row.availability_status || 'in_stock',
    avg_rating: avgRating,
    review_count: reviewCount,
  };
}

export interface ProductQueryOptions {
  categorySlug?: string;
  brand?: string;
  condition?: 'new' | 'used' | 'refurbished';
  origin?: 'local' | 'global';
  sort?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStockOnly?: boolean;
  availability?: 'in_stock' | 'supplier_available' | 'out_of_stock';
  dealsOnly?: boolean;
  featuredOnly?: boolean;
  limit?: number;
  offset?: number;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  if (!isSupabaseServerConfigured()) return DEFAULT_SITE_SETTINGS;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase.from('site_settings').select('*').limit(1).single();
    if (error || !data) return DEFAULT_SITE_SETTINGS;
    return { ...DEFAULT_SITE_SETTINGS, ...(data as SiteSettings) };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function getHeroSlides(): Promise<HeroSlide[]> {
  if (!isSupabaseServerConfigured()) return DEFAULT_HERO_SLIDES;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('hero_slides')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error || !data) return [];
    return data as HeroSlide[];
  } catch {
    return [];
  }
}

export async function getCategories(): Promise<Category[]> {
  if (!isSupabaseServerConfigured()) return DEFAULT_CATEGORIES;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error || !data) return [];
    return data as Category[];
  } catch {
    return [];
  }
}

/** Active product counts keyed by category id (for honest category tiles). */
export async function getCategoryProductCounts(): Promise<Record<string, number>> {
  if (!isSupabaseServerConfigured()) return {};
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('products')
      .select('category_id')
      .eq('status', 'active');
    if (error || !data) return {};
    const counts: Record<string, number> = {};
    for (const row of data as { category_id: string | null }[]) {
      if (!row.category_id) continue;
      counts[row.category_id] = (counts[row.category_id] || 0) + 1;
    }
    return counts;
  } catch {
    return {};
  }
}

export async function getBrands(): Promise<string[]> {
  if (!isSupabaseServerConfigured()) return [];
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('products')
      .select('brand')
      .eq('status', 'active')
      .not('brand', 'is', null);
    if (error || !data) return [];
    const set = new Set<string>();
    for (const row of data as { brand: string | null }[]) {
      const brand = (row.brand || '').trim();
      if (brand) set.add(brand);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

export async function getProducts(
  options?: ProductQueryOptions
): Promise<{ products: Product[]; total: number }> {
  if (!isSupabaseServerConfigured()) {
    return { products: [], total: 0 };
  }

  try {
    const supabase = createServerSupabaseClient();
    let query = supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('status', 'active')
      .order('created_at', { ascending: false });

    if (options?.brand) {
      query = query.eq('brand', options.brand);
    }

    if (options?.categorySlug) {
      const { data: categories } = await supabase
        .from('categories')
        .select('id, slug, parent_id, name, sort_order');
      const all = (categories ?? []) as Array<{
        id: string;
        slug: string;
        parent_id: string | null;
        name: string;
        sort_order: number;
      }>;
      const match = all.find((c) => c.slug === options.categorySlug);
      if (!match) return { products: [], total: 0 };
      const ids = getCategoryDescendantIds(all, match.id);
      query = query.in('category_id', ids);
    }

    // Fetch active catalog and apply tokenised relevance search below so
    // multi-word queries ("hp laptop", "32 inch tv") match across fields.
    const { data, error } = await query.limit(500);
    if (error || !data) return { products: [], total: 0 };

    let products = (data as ProductRow[]).map(normalizeProduct);
    const searchScores = new Map<string, number>();

    if (options?.search?.trim()) {
      const rawQuery = options.search.trim().toLowerCase();
      const stopWords = new Set(['the', 'and', 'for', 'with', 'in', 'of', 'to', 'a', 'an']);
      const tokens = rawQuery
        .split(/[\s,./_-]+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && !stopWords.has(t));

      const SYNONYMS: Record<string, string[]> = {
        phone: ['smartphone', 'mobile', 'iphone', 'android', 'galaxy', 'redmi', 'tecno', 'infinix'],
        iphone: ['apple', 'ios', 'phone'],
        laptop: ['notebook', 'macbook', 'computer', 'pc'],
        notebook: ['laptop', 'macbook'],
        tv: ['television', 'smart tv', 'led', 'oled', 'qled'],
        television: ['tv', 'smart tv'],
        earbuds: ['earphone', 'earphones', 'airpods', 'headset', 'headphone', 'headphones'],
        earphone: ['earbuds', 'headset', 'headphone'],
        charger: ['adapter', 'power bank', 'fast charge', 'usb-c'],
        solar: ['inverter', 'pv', 'mppt', 'battery', 'hybrid'],
        inverter: ['solar', 'hybrid', 'backup', 'kva', 'ups'],
      };

      const scoreProduct = (p: Product): { score: number; matchedTokens: number } => {
        const title = (p.title || '').toLowerCase();
        const brand = (p.brand || '').toLowerCase();
        const catName = (p.category?.name || '').toLowerCase();
        const catSlug = (p.category?.slug || '').toLowerCase();
        const tagsText = (p.tags || []).join(' ').toLowerCase();
        const shortDesc = (p.short_description || '').toLowerCase();
        const desc = (p.description || '').toLowerCase();

        let score = 0;
        let matchedTokens = 0;

        if (title.includes(rawQuery)) score += 50;
        else if (shortDesc.includes(rawQuery)) score += 20;

        for (const token of tokens) {
          const candidates = [token, ...(SYNONYMS[token] || [])];
          let tokenScore = 0;
          for (const c of candidates) {
            const weight = c === token ? 1 : 0.65;
            if (title.includes(c)) tokenScore = Math.max(tokenScore, 14 * weight);
            else if (brand.includes(c)) tokenScore = Math.max(tokenScore, 12 * weight);
            else if (catName.includes(c) || catSlug.includes(c)) {
              tokenScore = Math.max(tokenScore, 9 * weight);
            } else if (tagsText.includes(c)) tokenScore = Math.max(tokenScore, 7 * weight);
            else if (shortDesc.includes(c)) tokenScore = Math.max(tokenScore, 4 * weight);
            else if (desc.includes(c)) tokenScore = Math.max(tokenScore, 2 * weight);
          }
          if (tokenScore > 0) {
            matchedTokens += 1;
            score += tokenScore;
          }
        }

        return { score, matchedTokens };
      };

      const scored = products
        .map((p) => ({ p, ...scoreProduct(p) }))
        .filter((entry) => entry.score > 0);

      const fullMatches =
        tokens.length > 1 ? scored.filter((entry) => entry.matchedTokens === tokens.length) : scored;
      const chosen = fullMatches.length > 0 ? fullMatches : scored;

      for (const entry of chosen) {
        searchScores.set(entry.p.id, entry.score);
      }
      products = chosen.map((entry) => entry.p);
    }

    if (options?.dealsOnly) {
      products = products.filter((p) => isSaleActive(p));
    }

    if (options?.featuredOnly) {
      products = products.filter((p) => p.is_featured);
    }

    if (options?.condition) {
      products = products.filter((p) => (p.condition || 'new') === options.condition);
    }
    if (options?.origin === 'local') {
      products = products.filter((p) => !p.is_international);
    }
    if (options?.origin === 'global') {
      products = products.filter((p) => p.is_international === true);
    }

    if (options?.minPrice !== undefined) {
      products = products.filter((p) => getEffectivePrice(p) >= options.minPrice!);
    }
    if (options?.maxPrice !== undefined) {
      products = products.filter((p) => getEffectivePrice(p) <= options.maxPrice!);
    }
    if (options?.minRating !== undefined && options.minRating > 0) {
      products = products.filter((p) => (p.avg_rating ?? 0) >= options.minRating!);
    }
    if (options?.inStockOnly) {
      products = products.filter((p) => getAvailabilityInfo(p).status !== 'out_of_stock');
    }
    if (options?.availability) {
      products = products.filter((p) => getAvailabilityInfo(p).status === options.availability);
    }

    const sort = options?.sort || (options?.search?.trim() ? 'relevance' : 'newest');
    products.sort((a, b) => {
      if (sort === 'relevance' && searchScores.size > 0) {
        const diff = (searchScores.get(b.id) || 0) - (searchScores.get(a.id) || 0);
        if (diff !== 0) return diff;
      }
      switch (sort) {
        case 'price-asc':
          return getEffectivePrice(a) - getEffectivePrice(b);
        case 'price-desc':
          return getEffectivePrice(b) - getEffectivePrice(a);
        case 'popular':
        case 'best-selling':
          return (b.total_orders || 0) - (a.total_orders || 0);
        case 'rating':
          return (b.avg_rating ?? 0) - (a.avg_rating ?? 0);
        case 'name':
          return a.title.localeCompare(b.title);
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

    const total = products.length;
    const start = Math.max(0, options?.offset ?? 0);
    const end = options?.limit ? start + options.limit : undefined;
    return { products: products.slice(start, end), total };
  } catch {
    return { products: [], total: 0 };
  }
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!isSupabaseServerConfigured()) return null;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('slug', slug)
      .eq('status', 'active')
      .maybeSingle();
    if (error || !data) return null;
    return normalizeProduct(data as ProductRow);
  } catch {
    return null;
  }
}

export async function getProductReviews(productId: string): Promise<Review[]> {
  if (!isSupabaseServerConfigured()) return [];
  try {
    const supabase = createServerSupabaseClient();
    const { data } = await supabase
      .from('reviews')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false });
    return (data as Review[]) ?? [];
  } catch {
    return [];
  }
}

export async function getActivePromoBanner(): Promise<PromoBanner | null> {
  if (!isSupabaseServerConfigured()) return DEFAULT_PROMO_BANNER;
  try {
    const supabase = createServerSupabaseClient();
    const now = Date.now();
    const { data, error } = await supabase
      .from('promo_banners')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false });
    if (error || !data) return null;
    const active = (data as PromoBanner[]).find((b) => {
      if (b.start_date && new Date(b.start_date).getTime() > now) return false;
      if (b.end_date && new Date(b.end_date).getTime() < now) return false;
      return true;
    });
    return active ?? null;
  } catch {
    return null;
  }
}

export async function getTestimonials(): Promise<Testimonial[]> {
  if (!isSupabaseServerConfigured()) return DEFAULT_TESTIMONIALS;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase.from('testimonials').select('*').eq('is_active', true);
    if (error || !data) return [];
    return data as Testimonial[];
  } catch {
    return [];
  }
}

export async function getSocialPosts(): Promise<SocialPost[]> {
  if (!isSupabaseServerConfigured()) return DEFAULT_SOCIAL_POSTS;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('social_posts')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error || !data) return [];
    return data as SocialPost[];
  } catch {
    return [];
  }
}

export async function getShippingMethods(): Promise<ShippingMethod[]> {
  if (!isSupabaseServerConfigured()) return DEFAULT_SHIPPING_METHODS;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('shipping_methods')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error || !data) return [];
    return data as ShippingMethod[];
  } catch {
    return [];
  }
}

export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  id: 'default',
  meta_title_template: '{Page Title} | {Site Name}',
  default_meta_description:
    'Shop laptops, smartphones, power solutions, audio, accessories and smart gadgets in Nigeria. Clear Naira pricing, verified product information and nationwide delivery from Blazing Gadgets Hub.',
  og_default_image_url: null,
  ga_tracking_id: null,
  fb_pixel_id: null,
  search_console_meta: null,
  robots_txt:
    'User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /account/\nDisallow: /cart\nDisallow: /checkout/\nDisallow: /order-confirmation/\nDisallow: /order-lookup',
  updated_at: new Date(0).toISOString(),
};

export async function getSeoSettings(): Promise<SeoSettings> {
  if (!isSupabaseServerConfigured()) return DEFAULT_SEO_SETTINGS;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase.from('seo_settings').select('*').limit(1).maybeSingle();
    if (error || !data) return DEFAULT_SEO_SETTINGS;
    return { ...DEFAULT_SEO_SETTINGS, ...(data as SeoSettings) };
  } catch {
    return DEFAULT_SEO_SETTINGS;
  }
}

export async function getPageContent<T>(slug: string, defaults: T): Promise<T> {
  if (!isSupabaseServerConfigured()) return defaults;
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('page_content')
      .select('content, is_published')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    if (error || !data || !data.content) return defaults;
    return mergePageContent(defaults, data.content);
  } catch {
    return defaults;
  }
}
