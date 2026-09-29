"use client";
import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/primitives";

/** Error fallback inside the app shell, so navigation stays available. */
export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <Card className="mx-auto mt-6 max-w-xl px-6 py-10 text-center">
      <div className="mx-auto mb-5 grid size-12 place-items-center rounded-full border border-neg/30 bg-neg-soft">
        <AlertTriangle className="size-5 text-neg" aria-hidden />
      </div>
      <h1 className="font-display text-[28px] leading-tight tracking-tight">This view couldn&apos;t load</h1>
      <p className="mt-2 text-sm text-ink-2">An unexpected error stopped this page from rendering. Your data hasn&apos;t changed.</p>
      {error.digest && <p className="mt-2 font-mono text-[11px] text-ink-3">Reference {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <button className="btn-gold" onClick={() => retry()}>
          Try again
        </button>
        <Link href="/" className="btn">
          Go to overview
        </Link>
      </div>
    </Card>
  );
}
