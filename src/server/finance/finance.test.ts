import { describe, expect, it } from "vitest";
import { amortizationSchedule, emiAmount, outstandingOn } from "./amortization";
import { concentration, positions } from "./portfolio";
import { cagr, xirr } from "./returns";

describe("xirr", () => {
  it("matches a known single-period return", () => {
    const r = xirr([
      { date: "2024-01-01", amount: -100000 },
      { date: "2025-01-01", amount: 110000 },
    ]);
    expect(r).toBeCloseTo(0.1, 2); // 366-day leap year → just under 10%
  });

  it("handles monthly SIP flows", () => {
    const flows = Array.from({ length: 12 }, (_, i) => ({ date: `2024-${String(i + 1).padStart(2, "0")}-05`, amount: -10000 }));
    flows.push({ date: "2025-01-05", amount: 130000 });
    const r = xirr(flows)!;
    expect(r).toBeGreaterThan(0.15);
    expect(r).toBeLessThan(0.2);
  });

  it("returns null when there is no sign change", () => {
    expect(xirr([{ date: "2024-01-01", amount: -1 }, { date: "2024-02-01", amount: -1 }])).toBeNull();
  });

  it("handles losses", () => {
    expect(xirr([{ date: "2024-01-01", amount: -100 }, { date: "2025-01-01", amount: 80 }])!).toBeCloseTo(-0.2, 2);
  });
});

describe("cagr", () => {
  it("doubles in ~7.27 years at 10%", () => {
    expect(cagr(100, 200, Math.log(2) / Math.log(1.1))!).toBeCloseTo(0.1, 6);
  });
  it("is null for invalid inputs", () => {
    expect(cagr(0, 100, 1)).toBeNull();
  });
});

describe("amortization", () => {
  it("computes the standard EMI", () => {
    // ₹50,00,000 @ 8.5% for 20 years ≈ ₹43,391
    expect(Math.round(emiAmount(5_000_000_00, 850, 240) / 100)).toBe(43391);
  });
  it("fully repays principal", () => {
    const s = amortizationSchedule(10_00_000_00, 900, 60, "2024-01-10");
    expect(s).toHaveLength(60);
    expect(s.at(-1)!.balance).toBe(0);
    expect(s.reduce((sum, r) => sum + r.principal, 0)).toBe(10_00_000_00);
  });
  it("reports outstanding as of a date", () => {
    const s = amortizationSchedule(1_20_000_00, 0, 12, "2024-01-05");
    expect(outstandingOn(s, 1_20_000_00, "2024-01-04")).toBe(1_20_000_00);
    expect(outstandingOn(s, 1_20_000_00, "2024-03-05")).toBe(90_000_00);
  });
});

describe("portfolio", () => {
  it("computes P&L, weights and concentration", () => {
    const p = positions([
      { symbol: "A", quantity: 10, avgCost: 100_00, price: 150_00, prevClose: 140_00, sector: "X", assetClass: "EQUITY" },
      { symbol: "B", quantity: 10, avgCost: 100_00, price: 50_00, prevClose: 50_00, sector: "Y", assetClass: "EQUITY" },
    ]);
    expect(p[0].pnl).toBe(500_00);
    expect(p[0].dayChange).toBe(100_00);
    expect(p[0].weight).toBeCloseTo(0.75);
    const c = concentration(p.map((x) => x.weight));
    expect(c.hhi).toBeCloseTo(0.625);
    expect(c.effectiveN).toBeCloseTo(1.6);
  });
});
