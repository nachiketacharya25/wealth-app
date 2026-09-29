import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/config/site";

/**
 * Public, indexable pages only. Everything else sits behind sign-in and is marked noindex;
 * "/" redirects signed-out visitors to /login, so it isn't listed. No <lastmod>: Google only
 * uses it when it reflects real content changes, and a build timestamp doesn't.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: absoluteUrl("/login") }, { url: absoluteUrl("/legal") }];
}
