import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { Providers } from '@/components/Providers';
import { getSeoSettings, getSiteSettings } from '@/lib/data';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

// Space Grotesk is the display face for headings, prices and the wordmark —
// the same pairing used by Correct Gadgets (Inter body + Space Grotesk display).
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const fallbackSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://blazinggadgetshub.com.ng';

export async function generateMetadata(): Promise<Metadata> {
  const [seo, settings] = await Promise.all([getSeoSettings(), getSiteSettings()]);
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    fallbackSiteUrl
  ).replace(/\/+$/, '');
  const siteName = settings.site_name || 'Blazing Gadgets Hub';
  const title = `${siteName} — ${settings.tagline || 'Smart Tech. Better Life.'}`;
  const description = seo.default_meta_description || settings.tagline || '';
  const ogImage = seo.og_default_image_url || settings.logo_url || undefined;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: title,
      template: `%s | ${siteName}`,
    },
    description,
    keywords: [
      siteName,
      'buy laptops Nigeria',
      'buy phones Nigeria',
      'power banks Nigeria',
      'solar and inverters Nigeria',
      'gadgets Nigeria',
      'electronics store Nigeria',
    ],
    applicationName: siteName,
    icons: settings.favicon_url ? { icon: settings.favicon_url } : undefined,
    openGraph: {
      type: 'website',
      locale: 'en_NG',
      url: siteUrl,
      siteName,
      title,
      description,
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
    alternates: {
      canonical: '/',
    },
    robots: {
      index: true,
      follow: true,
    },
    ...(seo.search_console_meta
      ? { verification: { google: seo.search_console_meta.trim() } }
      : {}),
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#5B2E91',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const seo = await getSeoSettings();
  const gaId = (seo.ga_tracking_id || '').trim();
  const pixelId = (seo.fb_pixel_id || '').trim();
  const validGa = /^G-[A-Z0-9]+$/i.test(gaId);
  const validPixel = /^\d{6,20}$/.test(pixelId);

  return (
    <html lang="en-NG" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="bg-background-primary text-text-primary antialiased">
        <Providers>{children}</Providers>
        {validGa && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${gaId}');`}
            </Script>
          </>
        )}
        {validPixel && (
          <Script id="meta-pixel-init" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '${pixelId}');fbq('track', 'PageView');`}
          </Script>
        )}
      </body>
    </html>
  );
}
