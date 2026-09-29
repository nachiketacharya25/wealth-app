import "server-only";
import type { Account, ConsentRecord, ProviderKind } from "@/server/domain/types";
import { ProviderError, type FinancialDataProvider, type NormalizedTransaction, type SyncResult } from "../types";

const MERCHANTS: { merchant: string; cat: string; min: number; max: number }[] = [
  { merchant: "Swiggy", cat: "food", min: 180, max: 820 },
  { merchant: "Zepto", cat: "food", min: 150, max: 1400 },
  { merchant: "Third Wave Coffee", cat: "food", min: 190, max: 480 },
  { merchant: "Uber", cat: "transport", min: 170, max: 640 },
  { merchant: "Rapido", cat: "transport", min: 50, max: 180 },
  { merchant: "Apollo Pharmacy", cat: "healthcare", min: 140, max: 900 },
  { merchant: "Amazon", cat: "shopping", min: 300, max: 3200 },
];

/**
 * DEMO provider: behaves like a real upstream (latency, occasional outages, consent
 * checks) and returns a few plausible new transactions since the last sync.
 */
export class DemoFinancialProvider implements FinancialDataProvider {
  readonly mode = "DEMO" as const;
  constructor(
    readonly id: string,
    readonly name: string,
    readonly kind: ProviderKind,
  ) {}

  async sync(account: Account, since: Date, consent: ConsentRecord | undefined): Promise<SyncResult> {
    await new Promise((r) => setTimeout(r, 900 + Math.random() * 1600));
    if (!consent || consent.status === "REVOKED") throw new ProviderError("Consent has been revoked. Reconnect to resume syncing.", "CONSENT_REVOKED");
    if (consent.status === "EXPIRED" || Date.parse(consent.expiresAt) < Date.now())
      throw new ProviderError("Consent expired. Renew consent to resume syncing.", "CONSENT_EXPIRED");
    if (Math.random() < 0.08) throw new ProviderError("Financial information provider temporarily unavailable. Try again shortly.", "PROVIDER_UNAVAILABLE");

    const now = Date.now();
    const txns: NormalizedTransaction[] = [];
    if (account.group === "BANK" || account.group === "CREDIT_CARD") {
      // Roughly 2.5 transactions per elapsed day, at least 0–2 on a quick re-sync.
      const days = Math.max(0, (now - since.getTime()) / 86_400_000);
      const n = Math.min(80, Math.round(days * (account.group === "CREDIT_CARD" ? 1.2 : 0.8)) + Math.floor(Math.random() * 3));
      for (let i = 0; i < n; i++) {
        const m = MERCHANTS[Math.floor(Math.random() * MERCHANTS.length)];
        const at = since.getTime() + Math.random() * (now - since.getTime());
        const amount = Math.round(m.min + Math.random() * (m.max - m.min)) * 100;
        txns.push({
          postedAt: new Date(at).toISOString(),
          amount,
          direction: "DEBIT",
          type: "EXPENSE",
          method: account.group === "CREDIT_CARD" ? "CREDIT_CARD" : "UPI",
          merchant: m.merchant,
          categoryId: m.cat,
          referenceId: account.group === "CREDIT_CARD" ? `AUTH${Math.floor(100000 + Math.random() * 899999)}` : String(Math.floor(1e11 + Math.random() * 9e11)),
          status: "POSTED",
        });
      }
    }
    // Savings accounts also receive money: top up with self-transfers so balances stay realistic.
    if (account.group === "BANK") {
      const spent = txns.reduce((s, t) => s + t.amount, 0);
      if (account.balance - spent < account.balance * 0.6) {
        const topUp = Math.ceil((spent - account.balance * 0.3) / 500000) * 500000;
        if (topUp > 0) {
          txns.push({
            postedAt: new Date(since.getTime() + (now - since.getTime()) * 0.2).toISOString(),
            amount: topUp,
            direction: "CREDIT",
            type: "TRANSFER",
            method: "BANK_TRANSFER",
            merchant: "Self transfer",
            categoryId: "transfer",
            referenceId: `N${Math.floor(1e14 + Math.random() * 9e14)}`,
            status: "POSTED",
          });
        }
      }
    }
    const delta = txns.reduce((s, t) => s + (t.direction === "DEBIT" ? t.amount : -t.amount), 0);
    const balance = account.group === "CREDIT_CARD" ? account.balance + delta : Math.max(0, account.balance - delta);
    return { balance, transactions: txns };
  }

  async revoke(): Promise<void> {
    await new Promise((r) => setTimeout(r, 300));
  }
}
