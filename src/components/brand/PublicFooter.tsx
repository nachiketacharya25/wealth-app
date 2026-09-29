import Link from "next/link";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/login", label: "Sign in" },
  { href: "/legal", label: "Legal & disclosures" },
  { href: "/legal#methodology", label: "Methodology" },
  { href: "/legal#data", label: "Your data" },
  { href: "/legal#grievance", label: "Grievances" },
] as const;

/** Footer for the public pages (sign-in, legal, 404): site links and the standing disclaimer. */
export function PublicFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("border-t border-line px-5 py-6 text-[12px] text-ink-3", className)}>
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
        <p>Tracking &amp; analytics only. Not investment advice.</p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="underline-offset-2 transition-colors hover:text-ink-2 hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
