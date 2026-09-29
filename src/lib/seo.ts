import type { Metadata } from "next";
import { complianceConfig } from "@/config/compliance.config";
import { SITE, absoluteUrl } from "@/config/site";

/**
 * Per-page metadata: unique title and description plus a canonical URL (resolved against
 * `metadataBase`). Pages deliberately don't set `openGraph`/`twitter`: Next fills their
 * title and description from these fields and keeps the root share image, which an
 * explicit `openGraph` object would replace.
 */
export function pageMetadata({ title, description, path }: { title: string | { absolute: string }; description: string; path: string }): Metadata {
  return { title, description, alternates: { canonical: path } };
}

/* ───────────── schema.org structured data (JSON-LD) ───────────── */

type Node = Record<string, unknown>;

const ORGANIZATION_ID = absoluteUrl("/#organization");
const WEBSITE_ID = absoluteUrl("/#website");
const APP_ID = absoluteUrl("/#app");

export function jsonLdGraph(...nodes: Node[]): Node {
  return { "@context": "https://schema.org", "@graph": nodes };
}

/**
 * The publisher. Legal name, CIN, registered address and support contact come from
 * ComplianceConfig and appear only once they are published there — nothing is invented.
 * Meridian is an online service without customer premises, so this is an Organization,
 * not a LocalBusiness.
 */
export function organizationSchema(): Node {
  const c = complianceConfig;
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE.name,
    url: absoluteUrl("/"),
    logo: { "@type": "ImageObject", url: absoluteUrl("/icon-512.png"), width: 512, height: 512 },
    description: SITE.description,
    ...(c.entityName && { legalName: c.entityName }),
    ...(c.cin && { identifier: { "@type": "PropertyValue", propertyID: "CIN", value: c.cin } }),
    ...(c.registeredAddress && { address: { "@type": "PostalAddress", streetAddress: c.registeredAddress, addressCountry: "IN" } }),
    ...(c.grievance.email && { contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: c.grievance.email, areaServed: "IN" } }),
  };
}

export function websiteSchema(): Node {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: absoluteUrl("/"),
    name: SITE.name,
    description: SITE.description,
    inLanguage: SITE.language,
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function webApplicationSchema(): Node {
  return {
    "@type": "WebApplication",
    "@id": APP_ID,
    name: SITE.name,
    url: absoluteUrl("/"),
    description: SITE.description,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript and a current browser.",
    inLanguage: SITE.language,
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function webPageSchema({ path, name, description, about }: { path: string; name: string; description: string; about?: string }): Node {
  return {
    "@type": "WebPage",
    "@id": `${absoluteUrl(path)}#webpage`,
    url: absoluteUrl(path),
    name,
    description,
    inLanguage: SITE.language,
    isPartOf: { "@id": WEBSITE_ID },
    ...(about && { about: { "@id": about === "app" ? APP_ID : ORGANIZATION_ID } }),
  };
}

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbSchema(items: Crumb[]): Node {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.path) })),
  };
}
