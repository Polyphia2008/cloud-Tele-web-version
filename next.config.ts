import type { NextConfig } from "next"; // Địa chỉ backend TeleCloud (Go). Được "nướng" vào rewrite lúc build.
const BACKEND = (process.env.BACKEND_URL || "http://127.0.0.1:8091").replace(
  /\/$/,
  "",
);
const nextConfig: NextConfig = {
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  experimental: { proxyTimeout: 15 * 60 * 1000 },
  async rewrites() {
    // Toàn bộ API/stream/download/WebSocket của backend Go đi qua /tc/* (cùng origin => cookie + CSRF hoạt động)
    return [{ source: "/tc/:path*", destination: `${BACKEND}/:path*` }];
  },
};
export default nextConfig;
