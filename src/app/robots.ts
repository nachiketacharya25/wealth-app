import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/config/site";

// Signed-in pages stay crawlable so crawlers can see their noindex tags (they redirect to /login anyway).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
