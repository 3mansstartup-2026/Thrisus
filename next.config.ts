import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  devIndicators: {
    position: "bottom-right",
  },
  // Product media will be delivered via Cloudinary responsive URLs (see ADR-001).
  // Cloudflare's IMAGES binding is wired in wrangler.jsonc for any Next.js <Image /> usage.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
};

export default nextConfig;
