import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_AVAILABILITY = new Set(['in_stock', 'supplier_available', 'out_of_stock']);

interface InventoryUpdate {
  id: string;
  stock_quantity: number;
  availability_status: string;
}

/**
 * POST /api/admin/inventory
 * Updates stock quantity and availability for one or more products. Used by
 * per-row manual Save and by the inventory autosave hook.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: { rows?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (!Array.isArray(body.rows) || body.rows.length === 0) {
    return NextResponse.json({ error: 'No inventory rows to update.' }, { status: 400 });
  }
  if (body.rows.length > 500) {
    return NextResponse.json({ error: 'Too many rows in one update.' }, { status: 400 });
  }

  const updates: InventoryUpdate[] = [];
  for (const raw of body.rows) {
    if (!raw || typeof raw !== 'object') {
      return NextResponse.json({ error: 'Invalid inventory row.' }, { status: 400 });
    }
    const row = raw as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    const stock = Number(row.stock_quantity);
    const availability = typeof row.availability_status === 'string' ? row.availability_status : '';
    if (!id) {
      return NextResponse.json({ error: 'A product id is required for each row.' }, { status: 400 });
    }
    if (!Number.isFinite(stock) || stock < 0) {
      return NextResponse.json(
        { error: 'Stock quantity must be zero or more.' },
        { status: 400 }
      );
    }
    if (!ALLOWED_AVAILABILITY.has(availability)) {
      return NextResponse.json({ error: 'Invalid availability status.' }, { status: 400 });
    }
    updates.push({
      id,
      stock_quantity: Math.floor(stock),
      availability_status: availability,
    });
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();
  for (const update of updates) {
    const { error } = await admin
      .from('products')
      .update({
        stock_quantity: update.stock_quantity,
        availability_status: update.availability_status,
        updated_at: now,
      })
      .eq('id', update.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  }

  await logAdminActivity(auth.admin.userId, 'inventory.update', 'products', null, {
    ids: updates.map((u) => u.id),
    count: updates.length,
  });

  try {
    revalidatePath('/', 'layout');
  } catch {
    // Storefront reads products dynamically; revalidation is best-effort.
  }

  return NextResponse.json({ ok: true, updated: updates.length });
}
