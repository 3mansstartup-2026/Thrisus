import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { LanguageProvider } from "@/components/layout/LanguageContext";
import { StorefrontRootShell } from "@/components/layout/StorefrontShell";
import { getActiveAnnouncementPromoMessage } from "@/lib/catalog/service";
import "./globals.css";

const displayFont = localFont({
  src: [
    {
      path: "./fonts/playfair-display-latin.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "./fonts/playfair-display-italic-latin.woff2",
      weight: "400 700",
      style: "italic",
    },
  ],
  variable: "--font-thrisus-display",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

const sansFont = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-thrisus-sans",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  title: "THRISHU’S ORNAMENTS — Bridal & Festive Imitation Jewelry",
  description:
    "Mobile-first royal imitation jewelry storefront by THRISHU’S ORNAMENTS featuring Kundan chokers, temple harams, jhumkas, and transparent INR pricing.",
  applicationName: "THRISHU’S ORNAMENTS",
  openGraph: {
    title: "THRISHU’S ORNAMENTS — Bridal & Festive Imitation Jewelry",
    description:
      "Handcrafted Kundan chokers, temple harams, jhumkas, and festive bangles crafted by THRISHU’S ORNAMENTS.",
    siteName: "THRISHU’S ORNAMENTS",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "THRISHU’S ORNAMENTS — Bridal & Festive Imitation Jewelry",
    description:
      "Handcrafted Kundan chokers, temple harams, jhumkas, and festive bangles crafted by THRISHU’S ORNAMENTS.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const announcementMessage = await getActiveAnnouncementPromoMessage().catch(
    () => undefined
  );

  return (
    <html lang="en" className={`${displayFont.variable} ${sansFont.variable}`}>
      <body>
        <LanguageProvider>
          <StorefrontRootShell announcementMessage={announcementMessage}>
            {children}
          </StorefrontRootShell>
        </LanguageProvider>
      </body>
    </html>
  );
}
