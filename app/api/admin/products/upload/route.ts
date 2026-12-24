import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

/**
 * POST /api/admin/products/upload — multipart upload for product images.
 * Runs with the service role, so uploads never depend on storage RLS policies.
 * Returns the public URL of the stored image.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Send the image as multipart form data.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No image file was provided.' }, { status: 400 });
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: 'Image is too large. Please use a file under 5 MB.' },
      { status: 413 }
    );
  }

  const contentType = file.type || '';
  if (!ALLOWED_TYPES.includes(contentType)) {
    return NextResponse.json(
      { error: 'Unsupported image type. Use JPG, PNG, WebP, GIF or AVIF.' },
      { status: 415 }
    );
  }

  const admin = createAdminClient();
  const safeName = (file.name || 'image').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error } = await admin.storage.from('product-images').upload(path, bytes, {
      contentType,
      upsert: false,
    });
    if (error) {
      return NextResponse.json(
        { error: `Upload failed: ${error.message}` },
        { status: 502 }
      );
    }

    const { data } = admin.storage.from('product-images').getPublicUrl(path);
    return NextResponse.json({ ok: true, url: data.publicUrl, path });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Image upload failed.' },
      { status: 500 }
    );
  }
}
