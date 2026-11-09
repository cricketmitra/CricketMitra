/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@cricketmitra/shared'],
  typescript: {
    // Already verified by tsc in CI
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
