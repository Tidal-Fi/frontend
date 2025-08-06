import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    // Enable strict TypeScript checking
    tsconfigPath: './tsconfig.json',
  },
  experimental: {
    // Enable Turbopack for faster development builds
    turbo: {
      resolveAlias: {
        '@/*': './src/*',
      },
    },
  },
  // Enable React strict mode
  reactStrictMode: true,
  // Optimize images
  images: {
    formats: ['image/webp', 'image/avif'],
  },
};

export default nextConfig;
