import Link from "next/link";
import { cn } from "@/lib/cn";

/** The Meridian mark: a gold meridian through a ring, over an ivory wave. Decorative; label the link around it. */
export function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={cn("shrink-0", className)}>
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="#d4af6a" strokeWidth="1.5" />
      <path d="M12 1.5v21" stroke="#d4af6a" strokeWidth="1.5" />
      <path d="M5 16.5c2.2-3.2 4.6-3.2 7 0s4.8 3.2 7 0" fill="none" stroke="#f4efe6" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Wordmark linking home. Dependency-free so static pages can use it without shipping app-shell JavaScript. */
export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-1" aria-label="Meridian home">
      <LogoMark />
      {!collapsed && <span className="font-display text-[22px] leading-none tracking-wide text-gold-static">Meridian</span>}
    </Link>
  );
}
