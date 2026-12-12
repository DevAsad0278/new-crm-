import type { NextConfig } from "next";

// All API traffic goes to the NestJS backend (same-origin via rewrite so the httpOnly session cookie just works).
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/api/v1/:path*", destination: `${BACKEND_URL}/api/v1/:path*` }],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
