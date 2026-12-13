/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  // Server Actions body limit for admin editor
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};
export default nextConfig;
