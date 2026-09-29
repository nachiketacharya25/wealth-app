import { describe, expect, it } from "vitest";
import { buildSeed } from "./seed";

describe("demo seed", () => {
  const now = new Date("2026-09-18T09:30:00Z");
  const data = buildSeed(now, "scrypt$x$y$z", "demo@example.com");

  it("is deterministic", () => {
    const again = buildSeed(now, "scrypt$x$y$z", "demo@example.com");
    expect(again.transactions.length).toBe(data.transactions.length);
    expect(again.accounts.map((a) => a.balance)).toEqual(data.accounts.map((a) => a.balance));
  });

  it("keeps balances plausible and never stores sensitive identifiers", () => {
    for (const a of data.accounts) {
      expect(a.balance).toBeGreaterThanOrEqual(0);
      if (a.maskedNumber) expect(a.maskedNumber).toMatch(/^X+/);
    }
    expect(data.transactions.length).toBeGreaterThan(4000);
    expect(data.transactions.every((t) => t.amount > 0 && Number.isInteger(t.amount))).toBe(true);
    expect(data.transactions.every((t) => t.postedAt <= now.toISOString())).toBe(true);
  });

  it("summary", () => {
    const fmt = (p: number) => "₹" + Math.round(p / 100).toLocaleString("en-IN");
    console.log("txns", data.transactions.length);
    for (const a of data.accounts) console.log(a.name.padEnd(22), fmt(a.balance));
    for (const h of data.holdings) console.log(h.symbol.padEnd(14), h.lots.length, "lots", h.lots.reduce((s, l) => s + l.quantity, 0).toFixed(3));
    for (const a of data.assets) console.log(a.name.padEnd(36), fmt(a.valuations.at(-1)!.value));
  });
});
