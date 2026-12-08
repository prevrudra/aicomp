import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL ?? "http://localhost:8080";

// The content security policy is set per page view in proxy.ts
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=()" },
];

const nextConfig: NextConfig = {
  output: process.env.STANDALONE ? "standalone" : undefined, // self-contained server for the Docker image
  poweredByHeader: false,
  experimental: { proxyTimeout: 120_000 }, // a storm can wait behind others on a slow server
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  rewrites: async () => [{ source: "/api/:path*", destination: `${backend}/api/:path*` }],
};

export default nextConfig;
