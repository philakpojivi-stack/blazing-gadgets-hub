import { NextResponse } from 'next/server';
import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  buildProductPayload,
  parseCostPrice,
  syncProductCost,
  syncProductImages,
  syncProductVariations,
  uniqueSlug,
  validateProductInput,
  validateVariationsPayload,
  variationsTouched,
  imageUrlList,
  type SaveProductInput,
} from '@/lib/admin-products';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/admin/products — create a product (draft or published).
 * Body: { product: {...form fields}, images: string[], costPrice?: number }
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: SaveProductInput;
  try {
    body = (await request.json()) as SaveProductInput;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const input = body.product || {};
  const validationError = validateProductInput(input);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const cost = parseCostPrice(body.costPrice);
  if (!cost.ok) {
    return NextResponse.json({ error: cost.error }, { status: 400 });
  }

  const hasVariations = variationsTouched(input);
  if (hasVariations) {
    const variationValidationError = validateVariationsPayload(input.options, input.variants);
    if (variationValidationError) {
      return NextResponse.json({ error: variationValidationError }, { status: 400 });
    }
  }

  const status = input.status === 'active' ? 'active' : 'draft';
  const admin = createAdminClient();

  try {
    const slug = await uniqueSlug(
      (typeof input.slug === 'string' && input.slug) || (typeof input.title === 'string' ? input.title : '') || 'product'
    );
    const payload = buildProductPayload(input, slug, status);

    const { data: created, error } = await admin
      .from('products')
      .insert(payload)
      .select('id, slug, status')
      .single();
    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || 'Could not create the product.' },
        { status: 500 }
      );
    }

    const productId = created.id as string;

    const imageError = await syncProductImages(productId, imageUrlList(body.images));
    if (imageError) {
      return NextResponse.json(
        {
          error: `Product created, but images could not be saved: ${imageError}`,
          id: productId,
          slug: created.slug,
          partial: true,
        },
        { status: 207 }
      );
    }

    const costError = await syncProductCost(productId, cost.value);
    if (costError) {
      return NextResponse.json(
        {
          error: `Product created, but cost price could not be saved: ${costError}`,
          id: productId,
          slug: created.slug,
          partial: true,
        },
        { status: 207 }
      );
    }

    if (hasVariations) {
      const variationError = await syncProductVariations(
        productId,
        input.options ?? [],
        input.variants ?? []
      );
      if (variationError) {
        return NextResponse.json(
          {
            error: `Product created, but variations could not be saved: ${variationError}`,
            id: productId,
            slug: created.slug,
            partial: true,
          },
          { status: 207 }
        );
      }
    }

    await logAdminActivity(auth.admin.userId, 'product.create', 'product', productId, {
      title: payload.title,
      status,
    });

    return NextResponse.json({
      ok: true,
      id: productId,
      slug: created.slug,
      status: created.status,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not create the product.' },
      { status: 500 }
    );
  }
}
