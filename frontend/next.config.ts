import type { NextConfig } from "next";

const backendOrigin = process.env.BHARATAUTO_BACKEND_ORIGIN ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  // FIX: Use afterFiles so local Next.js API routes (e.g. /api/agent-reasoning)
  // take precedence over the Java backend proxy. Anything not handled locally
  // still falls through to /api/* on the Spring Boot backend.
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        {
          source: "/api/:path*",
          destination: `${backendOrigin}/api/:path*`,
        },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;
