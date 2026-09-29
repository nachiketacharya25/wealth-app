"use client";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

/** Fallback for unexpected errors outside the signed-in app shell (sign-in, legal). */
export default function RootError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto w-full max-w-3xl px-5 pt-8">
        <Logo />
      </header>
      <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-16">
        <p className="eyebrow text-accent">Something went wrong</p>
        <h1 className="mt-2 font-display text-[34px] leading-tight tracking-tight">This page couldn&apos;t load</h1>
        <p className="mt-3 max-w-xl text-ink-2">An unexpected error stopped this page from loading. Your data hasn&apos;t changed. Try again, or head back to the start.</p>
        {error.digest && <p className="mt-2 font-mono text-[11px] text-ink-3">Reference {error.digest}</p>}
        <div className="mt-7 flex flex-wrap gap-2">
          <button className="btn-gold" onClick={() => retry()}>
            Try again
          </button>
          <Link href="/" className="btn">
            Go to overview
          </Link>
        </div>
      </main>
    </div>
  );
}
