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

type RouteContext = { params: { productId: string } };

/**
 * PATCH /api/admin/products/:productId — update a product (fields, images, cost).
 * Body: { product: {...}, images: string[], costPrice?: number }
 * A body of { status } alone is also accepted (publish / unpublish).
 */
export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const productId = context.params.productId;
  if (!productId) {
    return NextResponse.json({ error: 'Product id is required.' }, { status: 400 });
  }

  type ProductPatchBody = Partial<SaveProductInput> & {
    status?: unknown;
    is_featured?: unknown;
  };
  let body: ProductPatchBody;
  try {
    body = (await request.json()) as ProductPatchBody;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const admin = createAdminClient();

  try {
    // Featured-only update (toggle from the products list).
    if (body.is_featured !== undefined && body.status === undefined && !body.product) {
      const nextFeatured = body.is_featured === true;
      const { data: current, error: readError } = await admin
        .from('products')
        .select('id, status')
        .eq('id', productId)
        .maybeSingle();
      if (readError) {
        return NextResponse.json({ error: readError.message }, { status: 500 });
      }
      if (!current) {
        return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
      }
      if (nextFeatured && current.status !== 'active') {
        return NextResponse.json(
          { error: 'Publish this product first, then mark it as Featured.' },
          { status: 400 }
        );
      }
      const { error } = await admin
        .from('products')
        .update({ is_featured: nextFeatured, updated_at: new Date().toISOString() })
        .eq('id', productId);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      await logAdminActivity(
        auth.admin.userId,
        nextFeatured ? 'product.feature' : 'product.unfeature',
        'product',
        productId,
        { is_featured: nextFeatured }
      );
      return NextResponse.json({ ok: true, is_featured: nextFeatured });
    }

    // Status-only update (publish / unpublish from the products list).
    if (body.status !== undefined && !body.product) {
      const status = body.status === 'active' ? 'active' : 'draft';
      const update: Record<string, unknown> = {
        status,
        updated_at: new Date().toISOString(),
      };
      // A draft can never remain Featured; republishing requires re-selecting it.
      if (status !== 'active') update.is_featured = false;
      const { data: updated, error } = await admin
        .from('products')
        .update(update)
        .eq('id', productId)
        .select('id, status, is_featured')
        .maybeSingle();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      if (!updated) {
        return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
      }
      await logAdminActivity(auth.admin.userId, 'product.status', 'product', productId, {
        status,
        is_featured: updated.is_featured,
      });
      return NextResponse.json({
        ok: true,
        status: updated.status,
        is_featured: updated.is_featured,
      });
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

    const slug = await uniqueSlug(
      (typeof input.slug === 'string' && input.slug) || (typeof input.title === 'string' ? input.title : '') || 'product',
      productId
    );
    const payload = buildProductPayload(input, slug, status);

    const { data: updated, error } = await admin
      .from('products')
      .update(payload)
      .eq('id', productId)
      .select('id, slug, status')
      .single();
    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || 'Product not found.' },
        { status: error?.message?.includes('no rows') ? 404 : 500 }
      );
    }

    if (Array.isArray(body.images)) {
      const imageError = await syncProductImages(productId, imageUrlList(body.images));
      if (imageError) {
        return NextResponse.json(
          { error: `Product updated, but images could not be saved: ${imageError}`, partial: true },
          { status: 207 }
        );
      }
    }

    const costError = await syncProductCost(productId, cost.value);
    if (costError) {
      return NextResponse.json(
        { error: `Product updated, but cost price could not be saved: ${costError}`, partial: true },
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
          { error: `Product updated, but variations could not be saved: ${variationError}`, partial: true },
          { status: 207 }
        );
      }
    }

    await logAdminActivity(auth.admin.userId, 'product.update', 'product', productId, {
      title: payload.title,
      status,
    });

    return NextResponse.json({
      ok: true,
      id: productId,
      slug: updated.slug,
      status: updated.status,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not update the product.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/products/:productId — remove a product.
 * product_images rows are removed by ON DELETE CASCADE.
 */
export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const productId = context.params.productId;
  if (!productId) {
    return NextResponse.json({ error: 'Product id is required.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from('products').delete().eq('id', productId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logAdminActivity(auth.admin.userId, 'product.delete', 'product', productId, {});
  return NextResponse.json({ ok: true });
}
