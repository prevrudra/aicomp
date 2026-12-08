import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  output: process.env.STANDALONE ? "standalone" : undefined, // self-contained server for the Docker image
  experimental: { proxyTimeout: 120_000 }, // a storm can wait behind others on a slow server
  rewrites: async () => [{ source: "/api/:path*", destination: `${backend}/api/:path*` }],
};

export default nextConfig;
