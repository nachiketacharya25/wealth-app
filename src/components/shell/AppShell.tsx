"use client";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import { cn } from "@/lib/cn";
import { useMountedTransition } from "@/lib/use-mounted-transition";
import { Header } from "./Header";
import { NAV } from "./nav";
import { ShellContext } from "./ShellContext";
import { Sidebar } from "./Sidebar";

// Overlays load on demand (cmdk and friends stay out of the first-load bundle) and are
// prefetched once the page is idle, so the first open is still instant.
const loadPalette = () => import("./CommandPalette");
const loadAssistant = () => import("./AssistantPanel");
const loadAddAsset = () => import("@/components/forms/AddAssetDialog");
const CommandPalette = dynamic(() => loadPalette().then((m) => m.CommandPalette), { ssr: false });
const AssistantPanel = dynamic(() => loadAssistant().then((m) => m.AssistantPanel), { ssr: false });
const AddAssetDialog = dynamic(() => loadAddAsset().then((m) => m.AddAssetDialog), { ssr: false });

export function AppShell({ user, children }: { user: { name: string; email: string }; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [palette, setPalette] = useState(false);
  const [assistant, setAssistant] = useState<{ open: boolean; q?: string }>({ open: false });
  const [addAsset, setAddAsset] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const chord = useRef<{ key: string; at: number } | null>(null);
  // Each overlay mounts on its first open and then stays mounted so its exit animation can run.
  const [mounted, setMounted] = useState({ palette: false, assistant: false, addAsset: false });
  useEffect(() => {
    if (palette || assistant.open || addAsset) setMounted((m) => ({ palette: m.palette || palette, assistant: m.assistant || assistant.open, addAsset: m.addAsset || addAsset }));
  }, [palette, assistant.open, addAsset]);
  useEffect(() => {
    const prefetch = () => void Promise.all([loadPalette(), loadAssistant(), loadAddAsset()]).catch(() => {});
    const id = window.requestIdleCallback ? window.requestIdleCallback(prefetch, { timeout: 4000 }) : window.setTimeout(prefetch, 1500);
    return () => (window.cancelIdleCallback ? window.cancelIdleCallback(id as number) : clearTimeout(id as number));
  }, []);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("meridian.sidebar") === "collapsed");
    } catch {}
  }, []);
  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem("meridian.sidebar", c ? "expanded" : "collapsed");
      } catch {}
      return !c;
    });

  // ⌘K / Ctrl+K palette, "/" search, and "g <x>" navigation chords
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.closest("input, textarea, select, [contenteditable=true]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        setPalette(true);
        return;
      }
      const now = Date.now();
      if (chord.current?.key === "g" && now - chord.current.at < 800) {
        const hit = NAV.find((n) => n.key === `g ${e.key.toLowerCase()}`);
        chord.current = null;
        if (hit) router.push(hit.href);
        return;
      }
      if (e.key === "g") chord.current = { key: "g", at: now };
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  useEffect(() => setMobileNav(false), [pathname]);

  const openAssistant = useCallback((q?: string) => setAssistant({ open: true, q }), []);
  const api = useMemo(() => ({ openPalette: () => setPalette(true), openAssistant, openAddAsset: () => setAddAsset(true) }), [openAssistant]);

  const { mounted: navMounted, phase: navPhase } = useMountedTransition(mobileNav, 220);
  const pageRef = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!pageRef.current) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.fromTo(
        pageRef.current,
        { opacity: 0, y: 10, filter: "blur(6px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: reduce ? 0 : 0.45, ease: "power2.out", clearProps: "filter" },
      );
    },
    { dependencies: [pathname] },
  );

  return (
    <ShellContext.Provider value={api}>
      <SmoothScroll />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-surface-2 focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="ambient" />
      </div>
      <div className="relative z-10 flex min-h-dvh">
        <aside
          style={{ width: collapsed ? 68 : 232, transition: "width 250ms cubic-bezier(0.2, 0.8, 0.2, 1)" }}
          className="sticky top-0 hidden h-dvh shrink-0 overflow-hidden border-r border-line bg-canvas/60 backdrop-blur-xl lg:block"
        >
          <Sidebar collapsed={collapsed} onToggle={toggle} />
        </aside>

        {navMounted && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className={cn("t-modal-overlay absolute inset-0 bg-black/60", navPhase === "open" && "is-open")} onClick={() => setMobileNav(false)} />
            <aside
              className={cn(
                "t-drawer-left",
                navPhase === "open" && "is-open",
                navPhase === "closing" && "is-closing",
                "absolute inset-y-0 left-0 w-[248px] border-r border-line bg-canvas",
              )}
            >
              <Sidebar collapsed={false} onNavigate={() => setMobileNav(false)} />
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <Header user={user} onMenu={() => setMobileNav(true)} />
          <main id="main" className={cn("mx-auto w-full max-w-[1440px] flex-1 px-4 pb-16 pt-6 md:px-8")}>
            <div key={pathname} ref={pageRef}>
              {children}
            </div>
          </main>
        </div>
      </div>

      {mounted.palette && <CommandPalette open={palette} onClose={() => setPalette(false)} onAsk={openAssistant} onAddAsset={() => setAddAsset(true)} />}
      {mounted.assistant && <AssistantPanel open={assistant.open} initialQuestion={assistant.q} onClose={() => setAssistant({ open: false })} />}
      {mounted.addAsset && <AddAssetDialog open={addAsset} onClose={() => setAddAsset(false)} />}
    </ShellContext.Provider>
  );
}
