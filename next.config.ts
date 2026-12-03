import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle (.next/standalone) used by the Dockerfile.
  output: "standalone",
  poweredByHeader: false,
  images: {
    // Serve modern formats: smaller pages load faster, which helps SEO (Core Web Vitals).
    formats: ["image/avif", "image/webp"],
  },
  // mysql2 is a Node-only driver; keep it out of the bundler.
  serverExternalPackages: ["mysql2"],
  // Old package URLs → their current equivalents (keeps links and rankings)
  async redirects() {
    return [
      { source: "/services/signature-interior-detail", destination: "/services/premium-interior-detail", permanent: true },
      { source: "/services/signature-exterior-detail", destination: "/services/premium-exterior-detail", permanent: true },
      { source: "/fleet-results", destination: "/gallery", permanent: true },
      { source: "/contact", destination: "/book", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/booking/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
