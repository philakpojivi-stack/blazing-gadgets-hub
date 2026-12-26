import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildXlsx, type XlsxCell } from '@/lib/xlsx';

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
  source_url: string | null;
  created_at: string | null;
  updated_at: string | null;
  product_images: { image_url: string; sort_order: number | null }[] | null;
};

function csvCell(value: unknown): string {
  const s =
    value === null || value === undefined
      ? ''
      : String(value).replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${s}"`;
}

const HEADER = [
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
  'Image URL',
  'Source Link',
];

/**
 * GET /api/admin/products/export
 * Exports every product as a downloadable spreadsheet.
 *   - default / ?format=csv  -> UTF-8 CSV (opens in Excel/Sheets)
 *   - ?format=xlsx           -> real .xlsx workbook
 */
export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('products')
    .select(
      'id,title,slug,sku,brand,price,sale_price,stock_quantity,status,availability_status,condition,description,short_description,source_url,created_at,updated_at,categories(name),product_images(image_url,sort_order)'
    )
    .order('created_at', { ascending: false });

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const rows = (data || []) as unknown as ExportRow[];
  const records: XlsxCell[][] = rows.map((r) => {
    const image =
      [...(r.product_images || [])].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      )[0]?.image_url || '';
    return [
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
      image,
      r.source_url || '',
    ];
  });

  const date = new Date().toISOString().slice(0, 10);
  const format = (new URL(request.url).searchParams.get('format') || 'csv').toLowerCase();

  await logAdminActivity(auth.admin.userId, 'export', 'products', null, {
    count: rows.length,
    format: format === 'xlsx' || format === 'excel' ? 'xlsx' : 'csv',
  }).catch(() => {});

  if (format === 'xlsx' || format === 'excel') {
    const workbook = buildXlsx('Products', [HEADER, ...records]);
    return new Response(new Uint8Array(workbook), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="products-${date}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const lines = [HEADER.map(csvCell).join(',')];
  for (const record of records) {
    lines.push(record.map(csvCell).join(','));
  }

  // BOM keeps Excel happy with UTF-8 (₦ etc.).
  const csv = '\uFEFF' + lines.join('\r\n');

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="products-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
