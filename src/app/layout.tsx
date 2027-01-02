import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@fontsource/space-grotesk/400.css";
import "./globals.css";
import "./brand.css";
const jersey = localFont({src:"./fonts/Jersey15-Regular.woff2",variable:"--font-jersey",weight:"400",display:"swap"});

export const metadata: Metadata = {
  title: {
    default: "ANITHIX — Personal product brand by Sai Kumar",
    template: "%s | ANITHIX",
  },
  description:
    "Anithix is the personal product brand of Sai Kumar Pasumarthi, an independent developer building creative, AI-enabled and digital tools.",
  keywords: ["Anithix", "AI software", "Graviton", "Atom", "Orbis", "intelligent products"],
  authors: [{ name: "Anithix", url: "https://anithix.com" }],
  creator: "Anithix",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://anithix.com",
    title: "ANITHIX — Personal product brand by Sai Kumar",
    description: "Explore the Anithix ecosystem — AI-powered software and developer tools.",
    siteName: "ANITHIX",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#08080a",
  width: "device-width",
  initialScale: 1,
};

import { BrandProvider } from "@/components/brand/BrandProvider";
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={jersey.variable}>
      <body suppressHydrationWarning>
        <BrandProvider>{children}</BrandProvider>
      </body>
    </html>
  );
}
