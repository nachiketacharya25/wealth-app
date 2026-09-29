import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

if (!isDev && !process.env.SITE_URL && !process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  console.warn("⚠ SITE_URL is not set: canonical URLs, sitemap.xml, robots.txt, llms.txt and share images will point at localhost. Set it to your domain (see README → Custom domain & search).");
}

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'" + (isDev ? " ws: wss:" : ""),
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // No source maps in production builds: none are served to browsers, and none are written for the server bundle.
  productionBrowserSourceMaps: false,
  experimental: { serverSourceMaps: false, turbopackSourceMaps: isDev },
  // Let the dev server be opened via loopback or a LAN IP (e.g. from a phone) without
  // Next blocking its dev assets — which would leave pages un-hydrated.
  allowedDevOrigins: ["127.0.0.1", "0.0.0.0", "192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        source: "/api/(.*)",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
