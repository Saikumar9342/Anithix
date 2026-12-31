import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@fontsource/space-grotesk/400.css";
import "./globals.css";
import "./brand.css";
const jersey = localFont({src:"./fonts/Jersey15-Regular.woff2",variable:"--font-jersey",weight:"400",display:"swap"});

export const metadata: Metadata = {
  title: {
    default: "ANITHIX — Building Intelligent Products For The Future",
    template: "%s | ANITHIX",
  },
  description:
    "Anithix builds AI-powered software, automation platforms, and developer tools designed for the next generation of creators and businesses.",
  keywords: ["Anithix", "AI software", "Graviton", "Atom", "Orbis", "intelligent products"],
  authors: [{ name: "Anithix", url: "https://anithix.com" }],
  creator: "Anithix",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://anithix.com",
    title: "ANITHIX — Building Intelligent Products For The Future",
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
