/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
    // Article images uploaded via the newsroom live on ImgBB
    remotePatterns: [{ protocol: 'https', hostname: 'i.ibb.co' }],
  },
  experimental: { serverActions: { bodySizeLimit: '4mb' } },
};
export default nextConfig;
