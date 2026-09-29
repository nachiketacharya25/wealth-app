import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, IBM_Plex_Mono, Manrope, Geist } from "next/font/google";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE, siteUrl } from "@/config/site";
import { jsonLdGraph, organizationSchema, websiteSchema } from "@/lib/seo";
import "./globals.css";
import { cn } from "@/lib/utils";

// Manrope sets the interface and every figure (tabular numerals; ₹ comes from its latin-ext file).
// Bodoni Moda is for headings and the wordmark only: it has no ₹ glyph, so never use it for amounts.
// IBM Plex Mono sets tickers, references and keyboard hints; it's small print, so it loads on use instead of being preloaded.
const geist = Geist({subsets:['latin'],variable:'--font-sans'});
const display = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--font-display-face", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: "400", variable: "--font-mono-face", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: SITE.title, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  // Stops mobile browsers turning rupee amounts into phone-number links.
  formatDetection: { telephone: false, email: false, address: false },
  openGraph: { type: "website", siteName: SITE.name, locale: SITE.locale },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
};

export const viewport: Viewport = { themeColor: SITE.themeColor, colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={SITE.language} className={cn(display.variable, mono.variable, "font-sans", geist.variable)}>
      <body className="min-h-dvh">
        <JsonLd data={jsonLdGraph(organizationSchema(), websiteSchema())} />
        {children}
      </body>
    </html>
  );
}
