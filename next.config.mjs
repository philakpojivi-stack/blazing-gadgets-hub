/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      // Friendly aliases for legacy / ad-hoc links people may share.
      { source: '/shop', destination: '/products', permanent: true },
      { source: '/store', destination: '/products', permanent: true },
      { source: '/login', destination: '/account/login', permanent: false },
      { source: '/register', destination: '/account/login?mode=signup', permanent: false },
      { source: '/signup', destination: '/account/login?mode=signup', permanent: false },
      { source: '/terms', destination: '/policies/terms', permanent: true },
      { source: '/privacy', destination: '/policies/privacy', permanent: true },
      { source: '/returns', destination: '/policies/returns', permanent: true },
      { source: '/shipping', destination: '/policies/shipping', permanent: true },
      { source: '/warranty', destination: '/policies/warranty', permanent: true },
      { source: '/track', destination: '/order-lookup', permanent: false },
    ];
  },
  images: {
    // Product artwork shipped in /public/products is served as local SVG.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'plus.unsplash.com',
      },
      // Admins can paste any HTTP(S) image URL from the admin dashboard.
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;
