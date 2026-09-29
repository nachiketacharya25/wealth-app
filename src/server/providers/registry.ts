import "server-only";
import { repo } from "@/server/repo/repository";
import type { FinancialDataProvider, MarketDataProvider } from "./types";
import { MockMarketDataProvider } from "./market/mock-market";
import { DemoFinancialProvider } from "./financial/demo-provider";
import { AccountAggregatorProvider } from "./financial/account-aggregator";

/**
 * Provider registry. Swapping a mock for an authorized integration is a one-line change
 * here; nothing above the service layer knows which implementation is active.
 */

const g = globalThis as unknown as {
  __meridianMarket?: { anchor: string; provider: MarketDataProvider };
  __meridianProviders?: Map<string, FinancialDataProvider>;
};

export function marketData(): MarketDataProvider {
  const anchor = repo().anchorDay;
  if (process.env.MARKET_DATA_MODE && process.env.MARKET_DATA_MODE !== "DEMO") {
    // No licensed feed is configured in this build. Refuse to pretend otherwise.
    console.warn("[market] MARKET_DATA_MODE requests a live feed, but none is configured — using DEMO.");
  }
  if (!g.__meridianMarket || g.__meridianMarket.anchor !== anchor) {
    g.__meridianMarket = { anchor, provider: new MockMarketDataProvider(anchor) };
  }
  return g.__meridianMarket.provider;
}

export function financialProvider(providerId: string): FinancialDataProvider {
  const map = (g.__meridianProviders ??= new Map<string, FinancialDataProvider>([
    ["demo-aa", new DemoFinancialProvider("demo-aa", "Account Aggregator (demo sandbox)", "ACCOUNT_AGGREGATOR")],
    ["demo-cards", new DemoFinancialProvider("demo-cards", "Card statements (demo)", "CREDIT_CARD")],
    ["demo-broker", new DemoFinancialProvider("demo-broker", "Broker holdings (demo)", "BROKER")],
    ["demo-mf", new DemoFinancialProvider("demo-mf", "MF consolidated statement (demo)", "MUTUAL_FUND")],
    ["aa", new AccountAggregatorProvider()],
  ]));
  const p = map.get(providerId);
  if (!p) throw new Error(`No provider registered for "${providerId}"`);
  return p;
}
