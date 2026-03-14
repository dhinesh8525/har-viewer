import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable experimental features
  experimental: {
    // Enable optimizations
    optimizePackageImports: ['lucide-react', 'framer-motion', 'recharts'],
  },

  // Enable static exports for easy deployment
  output: process.env.STATIC_EXPORT === 'true' ? 'export' : undefined,

  // Disable image optimization for static export
  images: {
    unoptimized: process.env.STATIC_EXPORT === 'true',
  },

  // Headers for security
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
