import type { NextConfig } from "next";

const firebaseProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "testpro-80599";
const firebaseAuthOrigin = `https://${firebaseProjectId}.firebaseapp.com`;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: `${firebaseAuthOrigin}/__/auth/:path*`,
      },
      {
        source: "/__/firebase/init.json",
        destination: `${firebaseAuthOrigin}/__/firebase/init.json`,
      },
    ];
  },
};

export default nextConfig;
