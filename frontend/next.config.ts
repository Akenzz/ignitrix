import type { NextConfig } from "next";

const backendOrigin = process.env.BHARATAUTO_BACKEND_ORIGIN ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  // FIX: Proxy relative /api requests to the Java backend while preserving frontend-relative URLs.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
