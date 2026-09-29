"use client";
import { Eye, EyeOff } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { DemoBadge } from "@/components/ui/primitives";
import { useShake } from "@/lib/use-shake";

const ERRORS: Record<string, string> = {
  invalid: "Email or password is incorrect.",
  rate: "Too many attempts. Please wait a few minutes and try again.",
  failed: "Sign-in failed. Please try again.",
};

function Form({ demoEmail, demoPassword }: { demoEmail: string; demoPassword: string | null }) {
  const params = useSearchParams();
  const next = params.get("next") ?? "/";
  const [error, setError] = useState<string | null>(ERRORS[params.get("error") ?? ""] ?? null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const password = useShake<HTMLSpanElement>();

  // Progressive enhancement: without JS the form posts natively and the server redirects.
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), password: f.get("password"), next }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error?.message ?? "Sign-in failed. Please try again.");
      // Full navigation so the new session cookie is used for the server-rendered shell.
      window.location.assign(body?.data?.next ?? "/");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
      password.shake();
    }
  };

  return (
    <div className="relative w-full max-w-[400px]">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <DemoBadge />
      </div>
      <div className="lux-card lux-border p-7">
        <p className="eyebrow text-accent">Welcome back</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight text-ink">Sign in to Meridian</h1>
        <p className="mt-1 text-sm text-ink-2">Your entire financial life, in one place.</p>
        <form method="post" action="/api/v1/auth/login" onSubmit={submit} className="mt-7 space-y-4">
          <input type="hidden" name="next" value={next} />
          <label className="block">
            <span className="mb-1.5 block text-xs text-ink-2">Email</span>
            <input name="email" type="email" autoComplete="username" required defaultValue={demoPassword ? demoEmail : ""} className="input h-11" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs text-ink-2">Password</span>
            <span ref={password.ref} className="t-input relative block">
              <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required className="input h-11 pr-10" autoFocus />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-3 hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
                <span className="t-icon-swap" data-state={show ? "b" : "a"}>
                  <span className="t-icon" data-icon="a"><Eye className="size-4" /></span>
                  <span className="t-icon" data-icon="b"><EyeOff className="size-4" /></span>
                </span>
              </button>
            </span>
          </label>
          {error && (
            <p role="alert" className="fade-in-up rounded-md border border-neg/30 bg-neg-soft px-3 py-2 text-sm text-ink">
              {error}
            </p>
          )}
          <button className="btn-gold h-11 w-full justify-center" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        {demoPassword && (
          <p className="mt-5 rounded-md border border-line bg-canvas/60 px-3 py-2.5 text-xs text-ink-3">
            Demo workspace · password <code className="font-mono text-accent">{demoPassword}</code>
          </p>
        )}
      </div>
      <p className="mt-6 text-center text-[11px] leading-relaxed text-ink-3">Meridian never asks for bank passwords, UPI PINs, card CVVs or OTPs.</p>
    </div>
  );
}

export function LoginForm(props: { demoEmail: string; demoPassword: string | null }) {
  return (
    <Suspense>
      <Form {...props} />
    </Suspense>
  );
}
