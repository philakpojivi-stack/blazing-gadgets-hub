import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { getHomepageData } from '@/lib/homepage-data';
import {
  SiteBuilderShell,
  type SiteBuilderInitialContents,
} from '@/components/admin/visual-builder/SiteBuilderShell';
import type { SiteBuilderPreviewData } from '@/components/admin/visual-builder/SitePageBuilder';
import type { SiteContent } from '@/components/admin/visual-builder/SiteFields';
import type { HomepageAdminEntities } from '@/lib/homepage-builder';
import { isSitePageId, type SitePageId } from '@/lib/site-builder';
import {
  getBrands,
  getPageContent,
  getProductReviews,
  getProducts,
  getShippingMethods,
} from '@/lib/data';
import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CART_CONTENT,
  DEFAULT_CHECKOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_FAQ_CONTENT,
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_NAVIGATION_CONTENT,
  DEFAULT_ORDER_CONTENT,
  DEFAULT_POLICIES_CONTENT,
  DEFAULT_PRODUCT_CONTENT,
  DEFAULT_SHOP_CONTENT,
  type AboutContent,
  type CartContent,
  type CheckoutContent,
  type ContactContent,
  type FaqContent,
  type FooterContent,
  type NavigationContent,
  type OrderContent,
  type PoliciesContent,
  type ProductContent,
  type ShopContent,
} from '@/lib/storefront-content';
import { getEffectivePrice } from '@/lib/utils';
import type { CartItem, HeroSlide, PromoBanner, SocialPost, Testimonial } from '@/types';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function getAdminEntities(): Promise<HomepageAdminEntities> {
  try {
    const admin = createAdminClient();
    const [slidesRes, bannersRes, testimonialsRes, socialRes] = await Promise.all([
      admin.from('hero_slides').select('*').order('sort_order', { ascending: true }),
      admin.from('promo_banners').select('*').order('created_at', { ascending: false }),
      admin.from('testimonials').select('*'),
      admin.from('social_posts').select('*').order('sort_order', { ascending: true }),
    ]);
    return {
      slides: (slidesRes.data ?? []) as HeroSlide[],
      banners: (bannersRes.data ?? []) as PromoBanner[],
      testimonials: (testimonialsRes.data ?? []) as Testimonial[],
      socialPosts: (socialRes.data ?? []) as SocialPost[],
    };
  } catch {
    return { slides: [], banners: [], testimonials: [], socialPosts: [] };
  }
}

async function getInitialContents(): Promise<SiteBuilderInitialContents> {
  const [
    shop,
    product,
    cart,
    checkout,
    order,
    about,
    faq,
    contact,
    policies,
    navigation,
    footer,
  ] = await Promise.all([
    getPageContent<ShopContent>('shop', DEFAULT_SHOP_CONTENT),
    getPageContent<ProductContent>('product', DEFAULT_PRODUCT_CONTENT),
    getPageContent<CartContent>('cart', DEFAULT_CART_CONTENT),
    getPageContent<CheckoutContent>('checkout', DEFAULT_CHECKOUT_CONTENT),
    getPageContent<OrderContent>('order', DEFAULT_ORDER_CONTENT),
    getPageContent<AboutContent>('about', DEFAULT_ABOUT_CONTENT),
    getPageContent<FaqContent>('faq', DEFAULT_FAQ_CONTENT),
    getPageContent<ContactContent>('contact', DEFAULT_CONTACT_CONTENT),
    getPageContent<PoliciesContent>('policies', DEFAULT_POLICIES_CONTENT),
    getPageContent<NavigationContent>('navigation', DEFAULT_NAVIGATION_CONTENT),
    getPageContent<FooterContent>('footer', DEFAULT_FOOTER_CONTENT),
  ]);
  return {
    shop: shop as unknown as SiteContent,
    product: product as unknown as SiteContent,
    cart: cart as unknown as SiteContent,
    checkout: checkout as unknown as SiteContent,
    order: order as unknown as SiteContent,
    about: about as unknown as SiteContent,
    faq: faq as unknown as SiteContent,
    contact: contact as unknown as SiteContent,
    policies: policies as unknown as SiteContent,
    navigation: navigation as unknown as SiteContent,
    footer: footer as unknown as SiteContent,
  };
}

async function getPreviewData(
  products: { products: import('@/types').Product[]; total: number },
  brands: string[],
  shippingMethods: Awaited<ReturnType<typeof getShippingMethods>>,
  homepage: Awaited<ReturnType<typeof getHomepageData>>
): Promise<SiteBuilderPreviewData> {
  const catalog = products.products;
  const sampleProduct = catalog[0] ?? null;
  const sampleReviews = sampleProduct ? await getProductReviews(sampleProduct.id) : [];
  const relatedProducts = sampleProduct
    ? catalog
        .filter(
          (item) =>
            item.id !== sampleProduct.id &&
            item.category_id &&
            item.category_id === sampleProduct.category_id
        )
        .slice(0, 4)
    : [];

  const cartPreviewItems: CartItem[] = catalog.slice(0, 2).map((item) => {
    const price = getEffectivePrice(item);
    return {
      id: `${item.id}-preview`,
      productId: item.id,
      variantId: null,
      slug: item.slug,
      title: item.title,
      image: item.images?.[0]?.image_url || '',
      price,
      originalPrice: item.price > price ? item.price : null,
      quantity: 1,
      maxStock: Math.max(1, item.stock_quantity || 1),
    };
  });

  return {
    categories: homepage.categories,
    categoryProductCounts: homepage.categoryProductCounts,
    products: catalog,
    totalProducts: products.total,
    brands,
    sampleProduct,
    sampleReviews,
    relatedProducts,
    shippingMethods,
    paymentOptions: {
      paystack: true,
      flutterwave: true,
      bank_transfer: true,
      pay_on_delivery: true,
    },
    cartPreviewItems,
  };
}

export default async function VisualBuilderPage({
  searchParams,
}: {
  searchParams?: { page?: string };
}) {
  const auth = await requireAdmin();
  if (!auth.ok) redirect('/admin/login');

  const [data, entities, contents, catalog, brands, shippingMethods] = await Promise.all([
    getHomepageData(),
    getAdminEntities(),
    getInitialContents(),
    getProducts({ sort: 'newest', limit: 24 }),
    getBrands(),
    getShippingMethods(),
  ]);

  const preview = await getPreviewData(catalog, brands, shippingMethods, data);
  const requestedPage = searchParams?.page;
  const initialPage: SitePageId =
    requestedPage && isSitePageId(requestedPage) ? requestedPage : 'home';

  return (
    <SiteBuilderShell
      initialHomeData={data}
      initialEntities={entities}
      initialContents={contents}
      initialSettings={data.settings}
      preview={preview}
      initialPage={initialPage}
    />
  );
}
