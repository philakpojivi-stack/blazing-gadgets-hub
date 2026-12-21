import { NextResponse } from 'next/server';
import { getCategories, getProducts } from '@/lib/data';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';
import { getEffectivePrice } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`search:${ip}`, 60, 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') || '').trim().slice(0, 80);
  if (!q) {
    return NextResponse.json({ products: [], categories: [] });
  }

  try {
    const lower = q.toLowerCase();
    const [productRes, categories] = await Promise.all([
      getProducts({ search: q, limit: 6 }),
      getCategories(),
    ]);

    const matchedCategories = categories
      .filter(
        (c) =>
          c.name.toLowerCase().includes(lower) ||
          (c.description || '').toLowerCase().includes(lower)
      )
      .slice(0, 3);

    return NextResponse.json({
      products: productRes.products.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        price: getEffectivePrice(p),
        originalPrice: p.sale_price && getEffectivePrice(p) < p.price ? p.price : null,
        image: p.images?.[0]?.image_url || null,
        category: p.category?.name || null,
        availability: p.availability_status || 'in_stock',
      })),
      categories: matchedCategories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
      })),
    });
  } catch (err) {
    console.error('Search error:', err);
    return NextResponse.json({ products: [], categories: [] }, { status: 500 });
  }
}
