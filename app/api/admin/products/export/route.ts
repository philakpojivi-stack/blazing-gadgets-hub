import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type ExportRow = {
  id: string;
  title: string;
  slug: string;
  sku: string | null;
  brand: string | null;
  price: number;
  sale_price: number | null;
  stock_quantity: number;
  status: string;
  availability_status: string | null;
  condition: string | null;
  category: { name: string } | null;
  description: string | null;
  short_description: string | null;
  created_at: string | null;
  updated_at: string | null;
};

function csvCell(value: unknown): string {
  const s =
    value === null || value === undefined
      ? ''
      : String(value).replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${s}"`;
}

/**
 * GET /api/admin/products/export
 * Streams every product as a CSV spreadsheet download for the admin.
 */
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('products')
    .select(
      'id,title,slug,sku,brand,price,sale_price,stock_quantity,status,availability_status,condition,description,short_description,created_at,updated_at,categories(name)'
    )
    .order('created_at', { ascending: false });

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const rows = (data || []) as unknown as ExportRow[];
  const header = [
    'ID',
    'Title',
    'Slug',
    'Category',
    'Brand',
    'SKU',
    'Price (NGN)',
    'Sale Price (NGN)',
    'Stock',
    'Status',
    'Availability',
    'Condition',
    'Short Description',
    'Description',
    'Created At',
    'Updated At',
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        r.title,
        r.slug,
        r.category?.name || '',
        r.brand || '',
        r.sku || '',
        r.price,
        r.sale_price ?? '',
        r.stock_quantity,
        r.status,
        r.availability_status || '',
        r.condition || '',
        r.short_description || '',
        r.description || '',
        r.created_at || '',
        r.updated_at || '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  // BOM keeps Excel happy with UTF-8 (₦ etc.).
  const csv = '\uFEFF' + lines.join('\r\n');
  const date = new Date().toISOString().slice(0, 10);

  await logAdminActivity(auth.admin.userId, 'export', 'products', null, { count: rows.length }).catch(
    () => {}
  );

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="products-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
