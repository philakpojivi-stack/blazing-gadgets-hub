import {
  getActivePromoBanner,
  getCategories,
  getCategoryProductCounts,
  getHeroSlides,
  getPageContent,
  getProducts,
  getSiteSettings,
  getSocialPosts,
  getTestimonials,
} from '@/lib/data';
import {
  DEFAULT_HOMEPAGE_CONTENT,
  normalizeHomepageContent,
  type HomepageContent,
} from '@/lib/storefront-content';
import { FEATURED_PREVIEW_LIMIT, orderFeaturedForDisplay } from '@/lib/featured';
import { getEffectivePrice, isSaleActive } from '@/lib/utils';
import type {
  Category,
  HeroSlide,
  Product,
  PromoBanner,
  SiteSettings,
  SocialPost,
  Testimonial,
} from '@/types';

export interface HomepageData {
  settings: SiteSettings;
  slides: HeroSlide[];
  heroProducts: Product[];
  categories: Category[];
  categoryProductCounts: Record<string, number>;
  featured: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
  deals: Product[];
  promoBanner: PromoBanner | null;
  testimonials: Testimonial[];
  socialPosts: SocialPost[];
  content: HomepageContent;
}

/**
 * Loads every data source the homepage (and the admin visual builder preview)
 * needs, using the exact same selection rules as the live storefront page.
 */
export async function getHomepageData(): Promise<HomepageData> {
  const [
    settings,
    slides,
    categories,
    catalogRes,
    featuredRes,
    promoBanner,
    testimonials,
    socialPosts,
    content,
    categoryProductCounts,
  ] = await Promise.all([
    getSiteSettings(),
    getHeroSlides(),
    getCategories(),
    // One catalogue read powers the homepage shelves, so the page can never
    // show "Products coming soon" while active products exist in the store.
    getProducts({ sort: 'newest', limit: 60 }),
    // Read every published Featured product directly, independent of the
    // newest-60 window, so older featured items and edits are never missed.
    getProducts({ featuredOnly: true, limit: 500 }),
    getActivePromoBanner(),
    getTestimonials(),
    getSocialPosts(),
    getPageContent<HomepageContent>('home', DEFAULT_HOMEPAGE_CONTENT),
    getCategoryProductCounts(),
  ]);

  const catalog = catalogRes.products;

  // Only real, active products explicitly marked Featured in the admin can
  // appear in the homepage preview or the product-backed hero slides.
  // Nothing is padded or substituted from the rest of the catalogue. The
  // homepage shows just a short preview; the full set lives at /featured.
  const featured = orderFeaturedForDisplay(
    featuredRes.products.filter((p) => p.is_featured && p.status === 'active')
  );

  const heroProducts = [...featured]
    .sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a))
    .filter((p) => p.images?.[0]?.image_url)
    .slice(0, 5);

  // New arrivals: newest active products that are not already in the Featured
  // preview, so the top of the homepage does not repeat the same items.
  const featuredPreviewIds = new Set(
    featured.slice(0, FEATURED_PREVIEW_LIMIT).map((p) => p.id)
  );
  const newArrivalPool = catalog.filter((p) => !featuredPreviewIds.has(p.id));
  const newArrivals = (newArrivalPool.length >= 4 ? newArrivalPool : catalog).slice(0, 12);

  const deals = catalog.filter((p) => isSaleActive(p)).slice(0, 8);
  const bestSellers = [...catalog]
    .sort((a, b) => (b.total_orders || 0) - (a.total_orders || 0))
    .slice(0, 10);

  return {
    settings,
    slides,
    heroProducts,
    categories,
    categoryProductCounts,
    featured,
    newArrivals,
    bestSellers,
    deals,
    promoBanner,
    testimonials,
    socialPosts,
    content: normalizeHomepageContent(content),
  };
}
