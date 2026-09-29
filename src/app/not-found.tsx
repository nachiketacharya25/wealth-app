import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { PublicFooter } from "@/components/brand/PublicFooter";

// Next.js also adds its own `noindex` to 404 responses; this replaces the site-wide
// "index, follow" (and googlebot) tags so the directives never disagree.
export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you were looking for doesn't exist or has moved.",
  robots: { index: false, follow: true },
};

const DESTINATIONS = [
  { href: "/", label: "Overview", hint: "Net worth, allocation and cash flow" },
  { href: "/transactions", label: "Transactions", hint: "Every rupee in one searchable ledger" },
  { href: "/investments", label: "Investments", hint: "Holdings, returns and XIRR" },
  { href: "/legal", label: "Legal & disclosures", hint: "Methodology and your data rights" },
] as const;

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="ambient absolute" />
      </div>
      <header className="relative mx-auto w-full max-w-3xl px-5 pt-8">
        <Logo />
      </header>
      <main id="main" className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16">
        {/* A lower optical size keeps Bodoni's hairlines visible at display sizes on a dark background. */}
        <p aria-hidden className="font-display text-[96px] font-semibold leading-none tracking-tight text-gold-static [font-variation-settings:'opsz'_36] sm:text-[128px]">
          404
        </p>
        <h1 className="mt-5 font-display text-[34px] leading-tight tracking-tight">Page not found</h1>
        <p className="mt-3 max-w-xl text-ink-2">The page you were looking for doesn&apos;t exist or has moved. Check the address, or pick up from one of these:</p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {DESTINATIONS.map((d) => (
            <li key={d.href}>
              <Link href={d.href} className="card card-hover group flex items-center justify-between gap-4 px-4 py-3.5">
                <span>
                  <span className="block text-[14px] font-medium text-ink">{d.label}</span>
                  <span className="mt-0.5 block text-xs text-ink-3">{d.hint}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <PublicFooter className="relative" />
    </div>
  );
}
