"use client";
import { ChevronsLeft, Scale } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { NAV } from "./nav";

export function Sidebar({ collapsed, onToggle, onNavigate }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav aria-label="Primary" className="flex h-full flex-col gap-1 px-3 py-4">
      <div className="mb-5 flex h-8 items-center justify-between">
        <Logo collapsed={collapsed} />
        {onToggle && !collapsed && (
          <button onClick={onToggle} className="btn btn-ghost size-7 justify-center p-0" aria-label="Collapse sidebar">
            <ChevronsLeft className="size-4" />
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-0.5">
        {NAV.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13px] font-medium transition-colors",
                  active ? "text-accent-bright" : "text-ink-3 hover:text-ink-2",
                  collapsed && "justify-center px-0",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-md border border-accent/20 bg-[linear-gradient(90deg,rgba(212,175,106,0.16),rgba(212,175,106,0.02))] shadow-[0_0_24px_-8px_rgba(212,175,106,0.45)]"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  >
                    <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-gradient-to-b from-accent-bright to-accent-deep" />
                  </motion.span>
                )}
                <Icon className={cn("relative size-4 shrink-0", active && "text-accent")} aria-hidden />
                {!collapsed && <span className="relative">{item.label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto flex flex-col gap-2">
        <Link
          href="/legal"
          onClick={onNavigate}
          className={cn("flex h-9 items-center gap-3 rounded-md px-2.5 text-[12px] text-ink-3 transition-colors hover:text-ink-2", collapsed && "justify-center px-0")}
          title="Legal & disclosures"
        >
          <Scale className="size-4 shrink-0" aria-hidden />
          {!collapsed && "Legal & disclosures"}
        </Link>
        {collapsed && onToggle && (
          <button onClick={onToggle} className="btn btn-ghost mx-auto size-8 justify-center p-0" aria-label="Expand sidebar">
            <ChevronsLeft className="size-4 rotate-180" />
          </button>
        )}
        {!collapsed && (
          <p className="px-2.5 text-[10.5px] leading-relaxed text-ink-3">
            Tracking &amp; analytics only. Not investment advice. Not a SEBI-registered adviser.
          </p>
        )}
      </div>
    </nav>
  );
}
