'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
  ImageIcon,
  MapPin,
  Minus,
  Package,
  Play,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import type { Product, Review, SiteSettings } from '@/types';
import type { ProductContent } from '@/lib/storefront-content';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useWishlist } from '@/hooks/useWishlist';
import { Button } from '@/components/ui/Button';
import { ProductCard } from '@/components/storefront/ProductCard';
import { VariantSelector } from '@/components/storefront/VariantSelector';
import {
  SolarInverterShowcase,
  isSolarOrInverterProduct,
} from '@/components/storefront/SolarInverterShowcase';
import { WhatsAppButton } from '@/components/storefront/WhatsAppButton';
import { useProductVariant } from '@/hooks/useProductVariant';
import {
  HEAVY_ITEM_RATE_PER_KG,
  calculateDeliveryFee,
  estimateOrderParcel,
  getDeliveryZoneForState,
} from '@/lib/delivery-zones';
import { parseVideoEmbed } from '@/lib/video-url';
import { NIGERIAN_STATES, formatCurrency, formatDate } from '@/lib/utils';

interface PdpClientProps {
  product: Product;
  initialReviews: Review[];
  relatedProducts: Product[];
  settings: SiteSettings;
  content: ProductContent;
}

const AVAILABILITY_BADGE: Record<string, string> = {
  in_stock: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  supplier_available: 'bg-amber-50 text-amber-700 border-amber-200',
  out_of_stock: 'bg-neutral-100 text-neutral-600 border-neutral-200',
};

function Stars({ value, className = 'w-4 h-4' }: { value: number; className?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-champagne_gold" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${className} ${n <= Math.round(value) ? 'fill-current' : 'text-neutral-300'}`}
        />
      ))}
    </span>
  );
}

export function PdpClient({
  product,
  initialReviews,
  relatedProducts,
  settings,
  content,
}: PdpClientProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const images = useMemo(() => product.images ?? [], [product.images]);
  const [activeImage, setActiveImage] = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const imgWrapRef = useRef<HTMLDivElement>(null);

  // Auto-scroll product images when more than one image is available.
  useEffect(() => {
    if (images.length <= 1 || galleryPaused || zoom) return;
    const timer = window.setInterval(() => {
      setActiveImage((prev) => (prev + 1) % images.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [images.length, galleryPaused, zoom]);

  const videoEmbed = useMemo(
    () => parseVideoEmbed(product.video_url || ''),
    [product.video_url]
  );

  const [quantity, setQuantity] = useState(1);
  const [deliveryState, setDeliveryState] = useState('Lagos');
  const [reviews, setReviews] = useState<Review[]>(initialReviews);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  const {
    options: variationOptions,
    variants: variationVariants,
    hasChoices,
    selections: variantSelections,
    onSelectionsChange: setVariantSelections,
    selectedVariant,
    allSelected,
    selectionValid,
    remainingOptionNames,
    availability,
    price,
    compareAtPrice,
    discount,
    maxStock: maxQty,
    variantLabel,
    variantInfo,
  } = useProductVariant(product);
  // The product can only be bought once the product itself is purchasable and
  // any required option combination is valid and in stock.
  const productPurchasable = availability.purchasable;

  useEffect(() => {
    setQuantity((q) => Math.min(Math.max(1, q), maxQty));
  }, [maxQty]);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return product.avg_rating ?? 0;
    return Number(
      (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(2)
    );
  }, [reviews, product.avg_rating]);

  const currencySymbol = settings.currency_symbol || '₦';
  const currencyCode = settings.currency_code || 'NGN';
  const deliveryZone =
    getDeliveryZoneForState(deliveryState) || getDeliveryZoneForState('Lagos');
  const parcel = useMemo(
    () => estimateOrderParcel([{ title: product.title, quantity }]),
    [product.title, quantity]
  );
  const parcelWeightKg = parcel.billableWeightKg;
  const heavyWeightKg = parcel.billableHeavyWeightKg;
  const doorDeliveryFee = deliveryZone
    ? calculateDeliveryFee(deliveryZone, parcelWeightKg, heavyWeightKg)
    : 0;

  const buildCartItem = () => ({
    productId: product.id,
    variantId: selectedVariant?.id ?? null,
    slug: product.slug,
    title: product.title,
    image: images[0]?.image_url || '',
    price,
    originalPrice:
      compareAtPrice !== null && compareAtPrice > price ? compareAtPrice : null,
    quantity,
    maxStock: maxQty,
    variantLabel,
    variantInfo,
  });

  const ensureSelectionsReady = () => {
    if (!selectionValid) {
      showToast(
        allSelected
          ? 'That option combination is not available. Please choose a different option.'
          : `Please select ${remainingOptionNames.join(', ')} first.`,
        'error'
      );
      return false;
    }
    return true;
  };

  const handleAddToCart = () => {
    if (!productPurchasable) return;
    if (!ensureSelectionsReady()) return;
    addItem(buildCartItem());
    showToast(
      variantLabel ? `${product.title} (${variantLabel}) added to cart` : `${product.title} added to cart`,
      'success'
    );
  };

  const handleBuyNow = () => {
    if (!productPurchasable) return;
    if (!ensureSelectionsReady()) return;
    addItem(buildCartItem());
    router.push('/checkout');
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = imgWrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setOrigin({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setReviewSuccess(null);
    setSubmittingReview(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          rating,
          title: reviewTitle,
          body: reviewBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || 'Could not submit your review.');
      } else {
        setReviews((prev) => [data.review as Review, ...prev]);
        setReviewTitle('');
        setReviewBody('');
        setRating(5);
        setReviewSuccess('Thank you! Your review has been submitted for verification.');
      }
    } catch {
      setReviewError('Could not submit your review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const activeImageUrl = images[activeImage]?.image_url || images[0]?.image_url || null;
  const wishlisted = isWishlisted(product.id);
  const descriptionIsHtml = Boolean(product.description && /<[a-z][\s\S]*>/i.test(product.description));

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 pt-6 pb-24 lg:py-10">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12px] text-text-secondary mb-6">
        <Link href="/" className="hover:text-royal_purple">Home</Link>
        <ChevronRight className="w-3 h-3" />
        <Link href="/products" className="hover:text-royal_purple"><span data-bg-field="breadcrumbShopLabel">{content.breadcrumbShopLabel}</span></Link>
        {product.category && (
          <>
            <ChevronRight className="w-3 h-3" />
            <Link href={`/products?category=${product.category.slug}`} className="hover:text-royal_purple">
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="w-3 h-3" />
        <span className="text-text-primary font-medium line-clamp-1">{product.title}</span>
      </nav>

      <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
        {/* GALLERY & WALKTHROUGH VIDEO */}
        <div
          onMouseEnter={() => setGalleryPaused(true)}
          onMouseLeave={() => setGalleryPaused(false)}
          className="space-y-4"
        >
          <div
            ref={imgWrapRef}
            onMouseEnter={() => setZoom(true)}
            onMouseLeave={() => setZoom(false)}
            onMouseMove={handleMouseMove}
            className="relative aspect-square rounded-2xl overflow-hidden bg-soft_lavender_grey border border-border-subtle"
          >
            {activeImageUrl ? (
              <Image
                src={activeImageUrl}
                alt={images[activeImage]?.alt_text || product.title}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority
                className="object-cover transition-transform duration-300 cursor-zoom-in"
                style={
                  zoom
                    ? { transform: 'scale(1.8)', transformOrigin: `${origin.x}% ${origin.y}%` }
                    : undefined
                }
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-text-secondary gap-2">
                <ImageIcon className="w-12 h-12 stroke-[1.3]" />
                <span className="text-[13px] font-medium"><span data-bg-field="imageFallbackText">{content.imageFallbackText}</span></span>
              </div>
            )}
            {discount > 0 && (
              <span className="absolute left-4 top-4 px-2.5 py-1 rounded-full bg-royal_purple text-white text-[12px] font-bold">
                -{discount}%
              </span>
            )}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImage((prev) => (prev - 1 + images.length) % images.length)
                  }
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-text-primary shadow-sm flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImage((prev) => (prev + 1) % images.length)}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-text-primary shadow-sm flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-sm">
                  {images.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setActiveImage(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === activeImage ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="grid grid-cols-5 gap-2.5">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`relative aspect-square rounded-xl overflow-hidden bg-soft_lavender_grey border-2 transition-colors cursor-pointer ${
                    idx === activeImage ? 'border-royal_purple' : 'border-transparent hover:border-royal_purple/30'
                  }`}
                  aria-label={`View image ${idx + 1}`}
                >
                  <Image src={img.image_url} alt={img.alt_text || `${product.title} image ${idx + 1}`} fill sizes="100px" className="object-cover" />
                </button>
              ))}
            </div>
          )}

          {videoEmbed && (
            <div className="rounded-2xl overflow-hidden border border-border-subtle bg-black">
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#16121F] text-white text-[12px] font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                  Product Video Walkthrough
                </span>
                <span className="text-white/60 text-[11px]">Autoplaying (muted)</span>
              </div>
              <div className="relative aspect-video w-full bg-black">
                {videoEmbed.type === 'iframe' ? (
                  <iframe
                    src={videoEmbed.src}
                    title={`${product.title} video walkthrough`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                ) : (
                  <video
                    src={videoEmbed.src}
                    autoPlay
                    muted
                    loop
                    playsInline
                    controls
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* DETAILS */}
        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              {(product.brand || product.category) && (
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-1.5">
                  {product.brand || product.category?.name}
                </p>
              )}
              <h1 className="font-display font-extrabold text-[26px] sm:text-[32px] leading-tight tracking-tight text-text-primary">
                {product.title}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => void toggleWishlist(product.id, product.title)}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className="shrink-0 w-11 h-11 rounded-full border border-border-subtle bg-white flex items-center justify-center text-text-secondary hover:text-royal_purple transition-colors cursor-pointer"
            >
              <Heart className={`w-5 h-5 ${wishlisted ? 'fill-royal_purple text-royal_purple' : ''}`} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3 text-[13px] text-text-secondary">
            {reviews.length > 0 ? (
              <>
                <Stars value={avgRating} />
                <span className="font-semibold text-text-primary">{avgRating.toFixed(1)}</span>
                <span>({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})</span>
              </>
            ) : (
              <span><span data-bg-field="noReviewsYet">{content.noReviewsYet}</span></span>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-3">
            <span className="font-display font-extrabold text-[30px] leading-none text-text-primary">
              {formatCurrency(price, currencySymbol, currencyCode)}
            </span>
            {compareAtPrice !== null && compareAtPrice > price && (
              <>
                <span className="text-[16px] text-text-secondary line-through">
                  {formatCurrency(compareAtPrice, currencySymbol, currencyCode)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-royal_purple-soft text-royal_purple text-[12px] font-bold">
                  Save {discount}%
                </span>
              </>
            )}
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border ${AVAILABILITY_BADGE[availability.status]}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {availability.label}
              </span>
              {product.is_featured && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border border-champagne_gold/50 bg-champagne_gold/20 text-[#6B4E00]">
                  <Star className="w-3.5 h-3.5 fill-champagne_gold text-champagne_gold" />
                  Featured
                </span>
              )}
              <span
                className={`inline-flex items-center px-3 py-1.5 rounded-full text-[12px] font-semibold border ${
                  product.condition === 'used'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : product.condition === 'refurbished'
                    ? 'bg-teal-50 text-teal-800 border-teal-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {product.condition === 'used'
                  ? 'Used (Pre-owned)'
                  : product.condition === 'refurbished'
                  ? 'Refurbished'
                  : 'Brand New'}
              </span>
              {product.is_international && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                  <Globe className="w-3.5 h-3.5" />
                  Global · 7–14 Working Days
                </span>
              )}
            </div>
            <p className="text-[13px] text-text-secondary leading-relaxed">{availability.description}</p>
            {product.is_international && (
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-[13px] text-sky-900 flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Global / International Dispatch (7–14 Working Days)</p>
                  <p className="text-[12px] text-sky-800 mt-0.5">
                    Sourced directly from our international partner warehouse upon order. Please
                    allow 7–14 working days for international transit and local delivery.
                  </p>
                </div>
              </div>
            )}
          </div>

          {product.short_description && (
            <p className="mt-4 text-[15px] text-text-secondary leading-relaxed whitespace-pre-line">
              {product.short_description}
            </p>
          )}

          {hasChoices && (
            <div className="mt-5 rounded-2xl border border-border-subtle bg-[#FAF8FD] p-4">
              <VariantSelector
                product={product}
                options={variationOptions}
                variants={variationVariants}
                selections={variantSelections}
                onSelectionsChange={setVariantSelections}
                remainingOptionNames={remainingOptionNames}
                allSelected={allSelected}
                selectionValid={selectionValid}
                selectedVariant={selectedVariant}
              />
            </div>
          )}

          {/* Quantity & CTA */}
          <div className="mt-6 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-[13px] font-medium text-text-secondary"><span data-bg-field="quantityLabel">{content.quantityLabel}</span></span>
              <div className="inline-flex items-center border border-border-subtle rounded-xl bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-11 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-[14px] font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-11 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                variant="primary"
                size="lg"
                onClick={handleAddToCart}
                disabled={!productPurchasable}
                className="w-full"
              >
                <ShoppingCart className="w-4 h-4" />
                {!productPurchasable
                  ? <span data-bg-field="outOfStockLabel">{content.outOfStockLabel}</span>
                  : !selectionValid
                  ? allSelected
                    ? 'Combination unavailable'
                    : 'Select options'
                  : <span data-bg-field="addToCartLabel">{content.addToCartLabel}</span>}
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={handleBuyNow}
                disabled={!productPurchasable}
                className="w-full"
              >
                <Zap className="w-4 h-4" />
                <span data-bg-field="buyNowLabel">{content.buyNowLabel}</span>
              </Button>
            </div>
            <WhatsAppButton
              settings={settings}
              productTitle={product.title}
              label={content.whatsappEnquiryLabel}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-text-secondary">
            <div className="flex items-center gap-2 rounded-xl bg-background-lavender px-3.5 py-2.5">
              <ShieldCheck className="w-4 h-4 text-royal_purple shrink-0" />
              <span data-bg-field="secureNote">{content.secureNote}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-background-lavender px-3.5 py-2.5">
              <Truck className="w-4 h-4 text-royal_purple shrink-0" />
              <span data-bg-field="deliveryNote">{content.deliveryNote}</span>
            </div>
          </div>

          {(selectedVariant?.sku || product.sku || product.category) && (
            <dl className="mt-5 pt-4 border-t border-border-subtle grid grid-cols-2 gap-2 text-[12px]">
              {(selectedVariant?.sku || product.sku) && (
                <div>
                  <dt className="text-text-secondary">SKU</dt>
                  <dd className="font-medium text-text-primary">
                    {selectedVariant?.sku || product.sku}
                  </dd>
                </div>
              )}
              {product.category && (
                <div>
                  <dt className="text-text-secondary">Category</dt>
                  <dd className="font-medium text-text-primary">
                    <Link href={`/products?category=${product.category.slug}`} className="hover:text-royal_purple">
                      {product.category.name}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>

      {/* PRODUCT INFORMATION SECTIONS */}
      <div className="mt-12 lg:mt-16 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-2xl border border-border-subtle bg-white p-6">
            <h2 className="font-display font-bold text-[20px] mb-3"><span data-bg-field="overviewTitle">{content.overviewTitle}</span></h2>
            {product.description ? (
              descriptionIsHtml ? (
                <div
                  className="prose-store text-[15px] text-text-secondary leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: product.description }}
                />
              ) : (
                <p className="text-[15px] text-text-secondary leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              )
            ) : (
              <p className="text-[14px] text-text-secondary">
                <span data-bg-field="overviewEmpty">{content.overviewEmpty}</span>
              </p>
            )}
          </section>

          {product.use_cases.length > 0 && (
            <section className="rounded-2xl border border-border-subtle bg-white p-6">
              <h2 className="font-display font-bold text-[20px] mb-3"><span data-bg-field="useCasesTitle">{content.useCasesTitle}</span></h2>
              <ul className="space-y-2.5">
                {product.use_cases.map((useCase, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-[14px] text-text-secondary leading-relaxed">
                    <Check className="w-4 h-4 text-royal_purple shrink-0 mt-0.5" />
                    <span>{useCase}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {product.key_features.length > 0 && (
            <section className="rounded-2xl border border-border-subtle bg-white p-6">
              <h2 className="font-display font-bold text-[20px] mb-3"><span data-bg-field="featuresTitle">{content.featuresTitle}</span></h2>
              <ul className="grid sm:grid-cols-2 gap-2.5">
                {product.key_features.map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-[14px] text-text-secondary leading-relaxed">
                    <Check className="w-4 h-4 text-royal_purple shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isSolarOrInverterProduct(product) && (
            <SolarInverterShowcase product={product} settings={settings} />
          )}

          {product.specifications.length > 0 && (
            <section className="rounded-2xl border border-border-subtle bg-white p-6">
              <h2 className="font-display font-bold text-[20px] mb-3"><span data-bg-field="specsTitle">{content.specsTitle}</span></h2>
              <div className="overflow-x-auto">
                <table className="w-full text-[14px]">
                  <tbody className="divide-y divide-border-subtle">
                    {product.specifications.map((spec, idx) => (
                      <tr key={idx}>
                        <th scope="row" className="text-left py-2.5 pr-4 font-medium text-text-primary align-top w-[40%]">
                          {spec.label}
                        </th>
                        <td className="py-2.5 text-text-secondary">{spec.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {(product.compatibility.length > 0 || product.package_contents.length > 0) && (
            <div className="grid sm:grid-cols-2 gap-6">
              {product.compatibility.length > 0 && (
                <section className="rounded-2xl border border-border-subtle bg-white p-6">
                  <h2 className="font-display font-bold text-[18px] mb-3"><span data-bg-field="compatibilityTitle">{content.compatibilityTitle}</span></h2>
                  <ul className="space-y-2">
                    {product.compatibility.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-[14px] text-text-secondary leading-relaxed">
                        <Check className="w-4 h-4 text-royal_purple shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {product.package_contents.length > 0 && (
                <section className="rounded-2xl border border-border-subtle bg-white p-6">
                  <h2 className="font-display font-bold text-[18px] mb-3"><span data-bg-field="boxTitle">{content.boxTitle}</span></h2>
                  <ul className="space-y-2">
                    {product.package_contents.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-[14px] text-text-secondary leading-relaxed">
                        <Package className="w-4 h-4 text-royal_purple shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {/* REVIEWS */}
          <section id="reviews" className="rounded-2xl border border-border-subtle bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <h2 className="font-display font-bold text-[20px]"><span data-bg-field="reviewsTitle">{content.reviewsTitle}</span></h2>
              {reviews.length > 0 && (
                <div className="flex items-center gap-2 text-[13px] text-text-secondary">
                  <Stars value={avgRating} />
                  <span className="font-semibold text-text-primary">{avgRating.toFixed(1)}</span>
                  <span>from {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}</span>
                </div>
              )}
            </div>

            {reviews.length === 0 ? (
              <p className="text-[14px] text-text-secondary mb-6">
                <span data-bg-field="reviewsEmpty">{content.reviewsEmpty}</span>
              </p>
            ) : (
              <div className="space-y-4 mb-8">
                {reviews.map((review) => (
                  <div key={review.id} className="rounded-xl bg-background-lavender p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <Stars value={review.rating} className="w-3.5 h-3.5" />
                        {review.is_verified ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                            Verified Purchase
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[11px] font-medium">
                            Customer Review
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] text-text-secondary">{formatDate(review.created_at)}</span>
                    </div>
                    {review.title && (
                      <p className="font-semibold text-[14px] text-text-primary">{review.title}</p>
                    )}
                    <p className="text-[14px] text-text-secondary leading-relaxed mt-1 whitespace-pre-line">{review.body}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-border-subtle pt-6">
              <h3 className="font-display font-bold text-[16px] mb-3"><span data-bg-field="writeReviewTitle">{content.writeReviewTitle}</span></h3>
              {!user ? (
                <p data-bg-field="signInPrompt" className="text-[14px] text-text-secondary">
                  {content.signInPrompt.includes('sign in') ? (
                    <>
                      {content.signInPrompt.split('sign in')[0]}
                      <Link href="/account/login" className="text-royal_purple font-semibold hover:underline">
                        sign in
                      </Link>
                      {content.signInPrompt.split('sign in')[1]}
                    </>
                  ) : (
                    <>
                      <Link href="/account/login" className="text-royal_purple font-semibold hover:underline">
                        {content.signInPrompt}
                      </Link>
                    </>
                  )}
                </p>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-4">
                  <div>
                    <p className="text-[13px] font-medium text-text-primary mb-1.5">Your rating</p>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={`w-6 h-6 ${n <= rating ? 'fill-champagne_gold text-champagne_gold' : 'text-neutral-300'}`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="review-title" className="block text-[13px] font-medium text-text-primary mb-1.5">
                      Review title (optional)
                    </label>
                    <input
                      id="review-title"
                      type="text"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      maxLength={120}
                      placeholder="Summarise your experience"
                      className="w-full h-11 px-3.5 rounded-xl border border-border-subtle text-[14px] focus:outline-none focus:border-royal_purple"
                    />
                  </div>
                  <div>
                    <label htmlFor="review-body" className="block text-[13px] font-medium text-text-primary mb-1.5">
                      Your review
                    </label>
                    <textarea
                      id="review-body"
                      required
                      minLength={10}
                      maxLength={1500}
                      rows={4}
                      value={reviewBody}
                      onChange={(e) => setReviewBody(e.target.value)}
                      placeholder="What did you like or dislike? How do you use this product?"
                      className="w-full px-3.5 py-3 rounded-xl border border-border-subtle text-[14px] focus:outline-none focus:border-royal_purple resize-y"
                    />
                  </div>
                  {reviewError && <p className="text-[13px] text-destructive font-medium">{reviewError}</p>}
                  {reviewSuccess && <p className="text-[13px] text-success font-medium">{reviewSuccess}</p>}
                  <Button type="submit" variant="primary" isLoading={submittingReview}>
                    <span data-bg-field="submitReviewLabel">{content.submitReviewLabel}</span>
                  </Button>
                </form>
              )}
            </div>
          </section>
        </div>

        {/* SIDEBAR: Warranty & Delivery */}
        <aside className="lg:col-span-4 space-y-5">
          <section className="rounded-2xl border border-border-subtle bg-white p-5">
            <h2 className="font-display font-bold text-[17px] mb-2 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-royal_purple" />
              <span data-bg-field="warrantyTitle">{content.warrantyTitle}</span>
            </h2>
            <p data-bg-field="warrantyDefault" className="text-[13px] text-text-secondary leading-relaxed whitespace-pre-line">
              {product.warranty_info || content.warrantyDefault}
            </p>
            <Link href="/policies/warranty" className="inline-block mt-2 text-[13px] font-semibold text-royal_purple hover:underline">
              <span data-bg-field="warrantyLinkLabel">{content.warrantyLinkLabel}</span> →
            </Link>
          </section>

          <section className="rounded-2xl border border-border-subtle bg-white p-5">
            <h2 className="font-display font-bold text-[17px] mb-2 flex items-center gap-2">
              <Truck className="w-5 h-5 text-royal_purple" />
              <span data-bg-field="deliveryTitle">{content.deliveryTitle}</span>
            </h2>
            <p data-bg-field="deliveryDefault" className="text-[13px] text-text-secondary leading-relaxed whitespace-pre-line">
              {product.delivery_info || content.deliveryDefault}
            </p>

            <div className="mt-3 rounded-xl border border-border-subtle bg-background-lavender p-3.5">
              <label
                htmlFor="pdp-delivery-state"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-royal_purple"
              >
                Delivery fee by location
              </label>
              <select
                id="pdp-delivery-state"
                value={deliveryState}
                onChange={(e) => setDeliveryState(e.target.value)}
                className="h-10 w-full rounded-lg border border-border-subtle bg-white px-3 text-[13px] text-text-primary focus:border-royal_purple focus:outline-none focus:ring-2 focus:ring-royal_purple/15"
              >
                {NIGERIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {deliveryZone && (
                <>
                  <div className="mt-2.5 flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-[11.5px] text-text-secondary">
                        <MapPin className="h-3 w-3 shrink-0 text-royal_purple" />
                        Door delivery to {deliveryZone.label}
                      </p>
                      <p className="font-display text-[20px] font-bold leading-tight text-text-primary">
                        {formatCurrency(doorDeliveryFee, currencySymbol, currencyCode)}
                      </p>
                    </div>
                    <div className="text-left text-[11.5px] leading-snug text-text-secondary sm:text-right">
                      <p>{deliveryZone.estimatedDelivery}</p>
                      <p>
                        {heavyWeightKg > 0
                          ? `Heavy/bulky ${heavyWeightKg} kg × ${formatCurrency(
                              HEAVY_ITEM_RATE_PER_KG,
                              currencySymbol,
                              currencyCode
                            )}/kg`
                          : 'Standard GIG Logistics rate'}{' '}
                        · ~{deliveryZone.distanceKm.toLocaleString('en-NG')} km from Lagos
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11.5px] leading-relaxed text-text-secondary">
                    {heavyWeightKg > 0
                      ? `Estimated parcel ${parcelWeightKg} kg — heavy/bulky items are billed at ${formatCurrency(
                          HEAVY_ITEM_RATE_PER_KG,
                          currencySymbol,
                          currencyCode
                        )}/kg nationwide.`
                      : 'Weight-based door delivery rate from our Lagos hub.'}
                    {deliveryZone.state !== 'Lagos' &&
                      ' Pay on Delivery outside Lagos requires the delivery fee online by card before dispatch; the balance is paid on delivery.'}
                  </p>
                </>
              )}
            </div>

            <Link href="/policies/shipping" className="inline-block mt-2 text-[13px] font-semibold text-royal_purple hover:underline">
              <span data-bg-field="deliveryLinkLabel">{content.deliveryLinkLabel}</span> →
            </Link>
          </section>

          <section className="rounded-2xl border border-border-subtle bg-white p-5">
            <h2 className="font-display font-bold text-[17px] mb-2"><span data-bg-field="paymentTitle">{content.paymentTitle}</span></h2>
            <ul className="space-y-2 text-[13px] text-text-secondary">
              {content.paymentPoints.map((point, idx) => (
                <li key={idx} data-bg-field={`paymentPoints.${idx}`} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-royal_purple shrink-0 mt-0.5" />{' '}
                  {point.replace('{phone}', settings.contact_phone || 'phone')}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      {/* RELATED PRODUCTS */}
      {relatedProducts.length > 0 && (
        <section className="mt-14 lg:mt-20">
          <div className="flex items-end justify-between gap-3 mb-5">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-1"><span data-bg-field="relatedEyebrow">{content.relatedEyebrow}</span></p>
              <h2 className="font-display font-extrabold text-[24px] sm:text-[30px] tracking-tight"><span data-bg-field="relatedTitle">{content.relatedTitle}</span></h2>
            </div>
            <Link href="/products" className="text-[14px] font-semibold text-royal_purple hover:underline shrink-0">
              <span data-bg-field="relatedLinkLabel">{content.relatedLinkLabel}</span> →
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-5">
            {relatedProducts.map((p, idx) => (
              <ProductCard
                key={p.id}
                product={p}
                index={idx}
                currencySymbol={currencySymbol}
                currencyCode={currencyCode}
              />
            ))}
          </div>
        </section>
      )}

      {/* STICKY MOBILE ADD-TO-CART BAR */}
      <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-border-subtle px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(31,27,36,0.2)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.08em] text-text-secondary truncate">
            {product.title}
          </p>
          <p className="font-display font-extrabold text-[17px] text-text-primary leading-tight">
            {formatCurrency(price, currencySymbol, currencyCode)}
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          disabled={!productPurchasable}
          onClick={handleAddToCart}
          className="shrink-0 h-11 px-5"
        >
          <ShoppingCart className="w-4 h-4" />
          {productPurchasable ? 'Add to Cart' : 'Out of Stock'}
        </Button>
      </div>
    </div>
  );
}
