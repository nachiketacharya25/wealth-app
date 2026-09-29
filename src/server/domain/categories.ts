import { ALLOCATION_CLASSES, type AllocationClassId } from "@/lib/allocation";
import type { AssetCategory, Category } from "./types";

/**
 * System categories. Colors are UI hints only; charts use the validated categorical
 * palette (see src/lib/palette.ts) so identity never depends on these alone.
 */
export const SYSTEM_CATEGORIES: Category[] = [
  { id: "food", userId: null, name: "Food", kind: "EXPENSE", color: "#c98500" },
  { id: "shopping", userId: null, name: "Shopping", kind: "EXPENSE", color: "#d55181" },
  { id: "travel", userId: null, name: "Travel", kind: "EXPENSE", color: "#3987e5" },
  { id: "entertainment", userId: null, name: "Entertainment", kind: "EXPENSE", color: "#9085e9" },
  { id: "bills", userId: null, name: "Bills", kind: "EXPENSE", color: "#8b8f98" },
  { id: "education", userId: null, name: "Education", kind: "EXPENSE", color: "#199e70" },
  { id: "healthcare", userId: null, name: "Healthcare", kind: "EXPENSE", color: "#199e70" },
  { id: "investments", userId: null, name: "Investments", kind: "TRANSFER", color: "#c9a86a" },
  { id: "rent", userId: null, name: "Rent", kind: "EXPENSE", color: "#d95926" },
  { id: "transport", userId: null, name: "Transport", kind: "EXPENSE", color: "#3987e5" },
  { id: "emi", userId: null, name: "EMI & Loans", kind: "EXPENSE", color: "#d95926" },
  { id: "other", userId: null, name: "Other", kind: "EXPENSE", color: "#8b8f98" },
  { id: "income", userId: null, name: "Income", kind: "INCOME", color: "#3fb68b" },
  { id: "transfer", userId: null, name: "Transfers", kind: "TRANSFER", color: "#5c6069" },
];

export { ALLOCATION_CLASSES, type AllocationClassId };

export function allocationClassOf(cat: AssetCategory): AllocationClassId {
  for (const c of ALLOCATION_CLASSES) if ((c.members as readonly string[]).includes(cat)) return c.id;
  return "OTHER";
}

export const ASSET_CATEGORY_LABEL: Record<AssetCategory, string> = {
  CASH_BANK: "Cash & bank",
  FIXED_DEPOSIT: "Fixed deposit",
  EQUITY: "Stocks",
  ETF: "ETFs",
  MUTUAL_FUND: "Mutual funds",
  BOND: "Bonds",
  GOLD: "Gold",
  CRYPTO: "Crypto",
  RETIREMENT: "Retirement",
  REAL_ESTATE: "Real estate",
  VEHICLE: "Vehicle",
  OTHER: "Other",
};
