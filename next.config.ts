import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_BUILD_DIST_DIR || '.next',
  turbopack: { root: process.cwd() },
  poweredByHeader: false,
  serverExternalPackages: ['tesseract.js', '@tesseract.js-data/eng'],
  outputFileTracingIncludes: {
    '/api/checkout/proof': [
      './node_modules/tesseract.js-core/**/*',
      './node_modules/@tesseract.js-data/eng/**/*.traineddata.gz',
    ],
  },
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  async rewrites() {
    return [{
      source: '/',
      destination: '/markdown',
      has: [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }],
    }];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
      ],
    }];
  },
};
export default nextConfig;
