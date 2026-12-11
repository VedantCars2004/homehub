import type { NextConfig } from 'next';
const config: NextConfig = {
  // Vercel inspects config before the build, so its output must not depend on NODE_ENV.
  // Keep local production artifacts separate from a running development server.
  distDir:
    process.env.VERCEL === '1'
      ? '.next'
      : process.env.NODE_ENV === 'development'
        ? '.next'
        : '.next-production',
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self), screen-wake-lock=(self)',
          },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};
export default config;
