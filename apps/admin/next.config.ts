import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@aurazone/ui",
    "@aurazone/api-client",
    "@aurazone/utils",
    "@aurazone/validators",
    "@aurazone/config-tailwind",
  ],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.amazonaws.com" },
      { protocol: "https", hostname: "**.aurazone.com" },
      { protocol: "https", hostname: "**.aurazone.shop" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
};

export default nextConfig;
