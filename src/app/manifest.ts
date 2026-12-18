import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "THRISHU’S ORNAMENTS",
    short_name: "THRISHU’S",
    description:
      "Handcrafted royal imitation jewelry — Kundan chokers, temple harams, pearl jhumkas, and festive bangles.",
    start_url: "/",
    display: "standalone",
    background_color: "#250045",
    theme_color: "#250045",
    icons: [
      {
        src: "/images/brand/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/images/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
