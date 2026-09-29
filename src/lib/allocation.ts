/**
 * Asset categories roll up into seven allocation classes. The order is the validated
 * categorical palette order (slot = index) — never re-order without re-running the
 * palette validator. Shared by server (aggregation) and client (legends).
 */
export const ALLOCATION_CLASSES = [
  { id: "EQUITY", label: "Stocks & ETFs", members: ["EQUITY", "ETF"] },
  { id: "MUTUAL_FUND", label: "Mutual funds", members: ["MUTUAL_FUND"] },
  { id: "REAL_ESTATE", label: "Real estate", members: ["REAL_ESTATE"] },
  { id: "CASH", label: "Cash & deposits", members: ["CASH_BANK", "FIXED_DEPOSIT"] },
  { id: "RETIREMENT", label: "Retirement & bonds", members: ["RETIREMENT", "BOND"] },
  { id: "GOLD", label: "Gold", members: ["GOLD"] },
  { id: "OTHER", label: "Crypto & other", members: ["CRYPTO", "VEHICLE", "OTHER"] },
] as const;

export type AllocationClassId = (typeof ALLOCATION_CLASSES)[number]["id"];

export const CLASS_SLOT: Record<string, number> = Object.fromEntries(ALLOCATION_CLASSES.map((c, i) => [c.id, i]));
