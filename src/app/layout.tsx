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
  title: "THRISUS Royal Adornments — Bridal & Festive Imitation Jewelry",
  description:
    "Mobile-first royal imitation jewelry storefront featuring Kundan chokers, temple harams, jhumkas, and transparent INR pricing.",
  icons: {
    icon: "/thirisus%20logo.png",
    apple: "/thirisus%20logo.png",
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
