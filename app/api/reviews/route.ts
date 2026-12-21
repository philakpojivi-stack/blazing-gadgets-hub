import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`review:${ip}`, 5, 10 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = (await request.json()) as {
      productId?: string;
      rating?: number;
      title?: string;
      body?: string;
    };

    const productId = (body.productId || '').trim();
    const rating = Number(body.rating);
    const title = (body.title || '').trim().slice(0, 120);
    const reviewBody = (body.body || '').trim();

    if (!productId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ error: 'Please choose a rating from 1 to 5.' }, { status: 400 });
    }
    if (reviewBody.length < 10 || reviewBody.length > 1500) {
      return NextResponse.json(
        { error: 'Your review should be between 10 and 1500 characters.' },
        { status: 400 }
      );
    }

    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Please sign in to your account to submit a review.' },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const { data: product } = await admin
      .from('products')
      .select('id')
      .eq('id', productId)
      .eq('status', 'active')
      .maybeSingle();
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    // Submitted via the user's own session so RLS enforces ownership and
    // forces is_verified = false. Verified badges are assigned by admins only.
    const { data, error } = await supabase
      .from('reviews')
      .insert({
        product_id: productId,
        user_id: user.id,
        rating,
        title: title || null,
        body: reviewBody,
        is_verified: false,
      })
      .select('id, product_id, rating, title, body, is_verified, created_at, user_id')
      .single();

    if (error) {
      console.error('Review insert error:', error);
      return NextResponse.json({ error: 'Could not submit your review.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, review: data });
  } catch (err) {
    console.error('Review route error:', err);
    return NextResponse.json({ error: 'Could not submit your review.' }, { status: 500 });
  }
}
