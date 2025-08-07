import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    // Enable strict TypeScript checking
    tsconfigPath: './tsconfig.json',
  },
  // Enable Turbopack for faster development builds (now stable)
  turbopack: {
    resolveAlias: {
      '@/*': './src/*',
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
