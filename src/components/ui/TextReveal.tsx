import { Fragment } from "react";

/**
 * Word-by-word reveal: each word rises out of a mask and de-blurs (`.reveal-word` in globals.css).
 * Pure CSS, so it plays before hydration, renders the same markup on server and client, and is
 * switched off by the global reduced-motion rule. The words stay real text separated by real
 * spaces, so screen readers and crawlers read the title exactly once.
 */
export function TextReveal({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <span className={className}>
      {text.split(" ").map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span className="reveal-mask">
            <span className="reveal-word" style={{ animationDelay: `${delay + i * 0.07}s` }}>
              {w}
            </span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}
