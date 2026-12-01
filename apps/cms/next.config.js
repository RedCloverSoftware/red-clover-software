import { withPayload } from '@payloadcms/next/withPayload';

export default withPayload({
  reactStrictMode: true,
  poweredByHeader: false,
  // CMS images are already prepared uploads. No on-demand remote image fetcher.
  images: { unoptimized: true, remotePatterns: [] },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          // Preview can identify the editor origin, without exposing admin paths
          // or password-reset tokens in cross-origin referrers.
          { key: 'Referrer-Policy', value: 'strict-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          // Next/Payload needs inline bootstrap scripts. Restrict embedding
          // and active objects without a brittle permissive script policy.
          { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
          ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
        ],
      },
      {
        // Also confines previously uploaded SVG files when opened directly.
        // Existing media is retained; new uploads allow raster images only.
        source: '/api/media/file/:path*',
        headers: [{ key: 'Content-Security-Policy', value: "default-src 'none'; sandbox; base-uri 'none'; frame-ancestors 'none'" }],
      },
    ];
  },
  webpack: (config) => {
    config.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    };
    return config;
  },
}, { devBundleServerPackages: false });
