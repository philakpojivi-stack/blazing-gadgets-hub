import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getSiteSettings } from '@/lib/data';
import { getBusinessEmail, sendEmail } from '@/lib/email';
import { renderContactEnquiryEmail } from '@/lib/email-templates';
import {
  checkRateLimit,
  getClientIp,
  isHoneypotFilled,
  isValidEmail,
  tooManyRequests,
} from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`contact:${ip}`, 5, 10 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      subject?: string;
      message?: string;
      honeypot?: string;
    };
    if (isHoneypotFilled(body.honeypot)) {
      return NextResponse.json({ success: true });
    }

    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const subject = (body.subject || '').trim().slice(0, 150);
    const message = (body.message || '').trim();

    if (name.length < 2) {
      return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (message.length < 10 || message.length > 3000) {
      return NextResponse.json(
        { error: 'Your message should be between 10 and 3000 characters.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin.from('contact_messages').insert({
      name,
      email,
      subject: subject || null,
      message,
    });
    if (error) {
      console.error('Contact insert error:', error);
      return NextResponse.json({ error: 'Could not send your message right now.' }, { status: 500 });
    }

    // Email the store inbox. The message is already saved in contact_messages,
    // so a temporary email outage does not lose the enquiry.
    let emailDelivered = false;
    try {
      const settings = await getSiteSettings();
      const businessEmail = getBusinessEmail(settings.contact_email);
      const enquiryEmail = renderContactEnquiryEmail({
        name,
        email,
        subject,
        message,
        submittedAt: new Date().toISOString(),
        siteName: settings.site_name,
        siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
      });
      const result = await sendEmail({
        to: businessEmail,
        replyTo: email,
        subject: enquiryEmail.subject,
        html: enquiryEmail.html,
        text: enquiryEmail.text,
      });
      emailDelivered = result.ok;
      if (!result.ok) {
        console.error(`Contact email not delivered to ${businessEmail}:`, result.error);
      }
    } catch (emailError) {
      console.error('Contact email error:', emailError);
    }

    return NextResponse.json({ success: true, emailDelivered });
  } catch (err) {
    console.error('Contact error:', err);
    return NextResponse.json({ error: 'Could not send your message right now.' }, { status: 500 });
  }
}
