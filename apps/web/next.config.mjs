const backend = process.env.API_URL || 'http://127.0.0.1:4000';
const permissions = (camera) => `camera=${camera}, microphone=(), geolocation=(), display-capture=()`;

export default {
  devIndicators: false,
  logging: { incomingRequests: false },
  productionBrowserSourceMaps: false,
  async rewrites() {
    return [{ source: '/backend/:path*', destination: backend + '/:path*' }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: permissions('()') },
          ...(process.env.NODE_ENV === 'production' ? [
            { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          ] : []),
        ],
      },
      {
        source: '/exam/attempt/:id',
        headers: [{ key: 'Permissions-Policy', value: permissions('(self)') }],
      },
    ];
  },
};
