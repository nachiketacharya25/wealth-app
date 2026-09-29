/**
 * Public identity of the deployment: canonical origin, name and copy shared by metadata,
 * the sitemap, robots.txt, llms.txt, structured data and social share images.
 *
 * SITE_URL is the canonical origin — your custom domain, with scheme and no path, set in
 * both the build and the runtime environment (sitemap, robots and share images are
 * generated at build time). On Vercel the production domain is used when it is unset.
 * Server-side only: SITE_URL is not exposed to the browser bundle.
 */

export const SITE = {
  name: "Meridian",
  title: "Meridian · Wealth command center",
  tagline: "Your entire financial life, in one place.",
  description:
    "One private dashboard for your net worth, investments, loans and spending. Built for India. Tracking and analytics only, not investment advice.",
  language: "en-IN",
  locale: "en_IN",
  themeColor: "#060709",
} as const;

function resolveSiteUrl(): URL {
  const configured = process.env.SITE_URL?.trim();
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  // Local fallback is fixed (not PORT-based) so build-time and request-time URLs always agree.
  const raw = configured || (vercel ? `https://${vercel}` : "http://localhost:3000");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`SITE_URL must be an absolute URL with a scheme (https://…); got "${raw}".`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`SITE_URL must use http or https; got "${raw}".`);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error(`SITE_URL must be an origin only, without a path, query or hash; got "${raw}".`);
  return new URL(url.origin);
}

/** Canonical origin, e.g. used as `metadataBase`. */
export const siteUrl = resolveSiteUrl();

/** Absolute URL on the canonical origin for a site-relative path. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, siteUrl).toString();
}
