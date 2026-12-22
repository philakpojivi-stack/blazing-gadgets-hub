import nodemailer from 'nodemailer';

export type EmailProviderName = 'resend' | 'smtp';

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  from?: string;
}

export interface EmailResult {
  ok: boolean;
  provider?: EmailProviderName;
  id?: string;
  skipped?: boolean;
  error?: string;
}

const DEFAULT_FROM_NAME = 'Blazing Gadgets Hub';
const DEFAULT_BUSINESS_EMAIL = 'blazinggadgetshub@gmail.com';
const DEFAULT_RESEND_API_URL = 'https://api.resend.com/emails';

function env(name: string): string {
  return (process.env[name] || '').trim();
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
}

function getSmtpConfig(): SmtpConfig | null {
  const gmailUser = env('GMAIL_USER');
  const gmailPass = env('GMAIL_APP_PASSWORD');
  if (gmailUser && gmailPass) {
    return {
      host: env('SMTP_HOST') || 'smtp.gmail.com',
      port: Number(env('SMTP_PORT') || 465),
      secure: env('SMTP_SECURE') ? env('SMTP_SECURE') === 'true' : true,
      user: gmailUser,
      pass: gmailPass,
    };
  }

  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASS') || env('SMTP_PASSWORD');
  if (!host || !user || !pass) return null;

  const port = Number(env('SMTP_PORT') || 587);
  const secure = env('SMTP_SECURE') ? env('SMTP_SECURE') === 'true' : port === 465;
  return { host, port, secure, user, pass };
}

/**
 * Which transactional email provider is configured, if any.
 * Resend (HTTPS API) takes priority over SMTP when both are present.
 */
export function getEmailProvider(): EmailProviderName | null {
  if (env('RESEND_API_KEY')) return 'resend';
  if (getSmtpConfig()) return 'smtp';
  return null;
}

export function isEmailConfigured(): boolean {
  return getEmailProvider() !== null;
}

/**
 * Inbox that receives contact-form enquiries and new-order notifications.
 * Defaults to the store's business inbox.
 */
export function getBusinessEmail(fallback?: string | null): string {
  return (
    env('ORDER_NOTIFICATION_EMAIL') ||
    env('EMAIL_TO') ||
    (fallback || '').trim() ||
    DEFAULT_BUSINESS_EMAIL
  );
}

function getFromAddress(provider: EmailProviderName | null): string {
  const explicit = env('EMAIL_FROM');
  if (explicit) return explicit;

  const name = env('EMAIL_FROM_NAME') || DEFAULT_FROM_NAME;
  if (provider === 'smtp') {
    const user = env('SMTP_USER') || env('GMAIL_USER');
    if (user) return `${name} <${user}>`;
  }

  // Resend allows onboarding@resend.dev to deliver to the account owner's
  // inbox without domain verification. Set EMAIL_FROM once the domain is
  // verified in Resend (e.g. "Blazing Gadgets Hub <orders@blazinggadgetshub.com.ng>").
  return `${name} <onboarding@resend.dev>`;
}

function describeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  return typeof err === 'string' ? err : 'Unknown email error';
}

async function sendWithResend(
  apiKey: string,
  from: string,
  message: EmailMessage,
  recipients: string[]
): Promise<EmailResult> {
  const response = await fetch(env('RESEND_API_URL') || DEFAULT_RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: recipients,
      subject: message.subject,
      html: message.html,
      text: message.text,
      reply_to: message.replyTo || undefined,
    }),
  });

  let payload: { id?: string; message?: string; error?: string } = {};
  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    throw new Error(
      payload.message || payload.error || `Resend responded with status ${response.status}.`
    );
  }

  return { ok: true, provider: 'resend', id: payload.id };
}

async function sendWithSmtp(
  config: SmtpConfig,
  from: string,
  message: EmailMessage,
  recipients: string[]
): Promise<EmailResult> {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
  });

  const info = await transporter.sendMail({
    from,
    to: recipients.join(', '),
    subject: message.subject,
    html: message.html,
    text: message.text,
    replyTo: message.replyTo || undefined,
  });

  return { ok: true, provider: 'smtp', id: info.messageId };
}

/**
 * Sends a transactional email through the configured provider.
 * Never throws: callers can keep saving orders/messages even if email is down.
 */
export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  const recipients = (Array.isArray(message.to) ? message.to : [message.to])
    .map((value) => value.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    return { ok: false, error: 'No email recipient was provided.' };
  }

  const provider = getEmailProvider();
  if (!provider) {
    console.warn(
      '[email] No email provider configured. Set RESEND_API_KEY, or GMAIL_USER + GMAIL_APP_PASSWORD, or SMTP_HOST + SMTP_USER + SMTP_PASS.'
    );
    return { ok: false, skipped: true, error: 'Email service is not configured.' };
  }

  try {
    if (provider === 'resend') {
      const from = message.from || getFromAddress('resend');
      return await sendWithResend(env('RESEND_API_KEY'), from, message, recipients);
    }

    const smtpConfig = getSmtpConfig();
    if (!smtpConfig) {
      return { ok: false, skipped: true, error: 'SMTP is not configured.' };
    }
    const from = message.from || getFromAddress('smtp');
    return await sendWithSmtp(smtpConfig, from, message, recipients);
  } catch (err) {
    const error = describeError(err);
    console.error(`[email] Failed to send "${message.subject}" via ${provider}:`, error);
    return { ok: false, provider, error };
  }
}
