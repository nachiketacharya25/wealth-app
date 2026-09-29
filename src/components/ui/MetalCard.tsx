"use client";
import { Tilt } from "./Tilt";

const FINISH: Record<string, { bg: string; ink: string; sub: string }> = {
  gold: {
    bg: "linear-gradient(125deg,#3b2c12 0%,#8c6a2f 18%,#e8cf93 38%,#b98f45 52%,#f3dfad 66%,#7a5a24 86%,#3b2c12 100%)",
    ink: "#1d1406",
    sub: "rgba(29,20,6,0.7)",
  },
  graphite: {
    bg: "linear-gradient(125deg,#0f1115 0%,#2a2e36 22%,#4a4f5a 40%,#1b1e24 58%,#3a3f49 76%,#0f1115 100%)",
    ink: "#f4efe6",
    sub: "rgba(244,239,230,0.6)",
  },
};

/** A credit card rendered as a physical metal card. Decorative; details are repeated in text beside it. */
export function MetalCard({ name, holder, masked, finish = "graphite", network = "VISA" }: { name: string; holder: string; masked?: string; finish?: keyof typeof FINISH; network?: string }) {
  const f = FINISH[finish];
  return (
    <Tilt max={12}>
      <div
        className="relative aspect-[1.586] w-full overflow-hidden rounded-[16px] p-5 shadow-[0_30px_60px_-25px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.08)_inset]"
        style={{ background: f.bg, color: f.ink }}
        aria-hidden
      >
        {/* brushed-metal grain */}
        <div className="absolute inset-0 opacity-[0.18] mix-blend-overlay" style={{ backgroundImage: "repeating-linear-gradient(90deg,rgba(255,255,255,0.35) 0 1px,transparent 1px 3px)" }} />
        <div className="absolute -right-16 -top-24 size-64 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="font-display text-[20px] leading-none tracking-wide">{name}</span>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" opacity={0.7}>
              <path d="M8.5 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M15.5 2.5a13 13 0 0 1 0 19" strokeLinecap="round" />
            </svg>
          </div>
          <svg width="44" height="34" viewBox="0 0 44 34">
            <defs>
              <linearGradient id="chip" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#f6e2ae" />
                <stop offset="0.5" stopColor="#c9a25a" />
                <stop offset="1" stopColor="#8a6a2e" />
              </linearGradient>
            </defs>
            <rect x="0.5" y="0.5" width="43" height="33" rx="6" fill="url(#chip)" stroke="rgba(0,0,0,0.25)" />
            <path d="M0 12h14M0 22h14M30 12h14M30 22h14M14 0v34M30 0v34M14 17h16" stroke="rgba(0,0,0,0.28)" fill="none" />
          </svg>
          <div>
            <div className="num text-[17px] tracking-[0.18em]">•••• •••• •••• {masked?.slice(-4) ?? "••••"}</div>
            <div className="mt-2 flex items-end justify-between">
              <span className="text-[11px] uppercase tracking-[0.2em]" style={{ color: f.sub }}>
                {holder}
              </span>
              <span className="text-[15px] font-bold italic tracking-wide">{network}</span>
            </div>
          </div>
        </div>
      </div>
    </Tilt>
  );
}
