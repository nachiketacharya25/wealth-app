/**
 * ComplianceConfig — the single source of truth for every legal/regulatory statement the
 * product makes. Populate ONLY with legally verified information. Nothing here is a
 * placeholder registration: empty arrays mean "not registered", and the UI says so plainly.
 *
 * Changing these values must go through compliance review (see docs/COMPLIANCE.md).
 */

export type FeatureGate =
  | "TRACKING"
  | "ANALYTICS"
  | "EDUCATION"
  | "RESEARCH"
  | "ADVISORY"
  | "EXECUTION"
  | "DISTRIBUTION";

export type RegistrationType =
  | "SEBI_INVESTMENT_ADVISER"
  | "SEBI_RESEARCH_ANALYST"
  | "SEBI_STOCK_BROKER"
  | "SEBI_PORTFOLIO_MANAGER"
  | "AMFI_MUTUAL_FUND_DISTRIBUTOR"
  | "RBI_NBFC_ACCOUNT_AGGREGATOR"
  | "RBI_FIU";

export interface Registration {
  type: RegistrationType;
  regulator: "SEBI" | "RBI" | "AMFI" | "PFRDA" | "IRDAI";
  number: string;
  validFrom: string;
  validUntil?: string;
  principalOfficer?: { name: string; email: string; phone?: string };
  complianceOfficer?: { name: string; email: string; phone?: string };
}

export interface ComplianceConfig {
  productName: string;
  entityName: string | null;
  entityType: string | null;
  cin: string | null;
  registeredAddress: string | null;
  registrations: Registration[];
  /** Regulated functionality stays off until a matching registration exists AND the flag is set. */
  features: Record<FeatureGate, boolean>;
  grievance: {
    officerName: string | null;
    email: string | null;
    responseSlaDays: number;
    escalation: { label: string; url: string }[];
  };
  documents: {
    privacyPolicyVersion: string;
    termsVersion: string;
    dataProcessingNoticeVersion: string;
    investorCharterUrl: string | null;
  };
  disclosures: { id: string; title: string; body: string }[];
  riskDisclosures: string[];
  dataRetention: { transactionsMonths: number; auditLogMonths: number; afterAccountClosureDays: number };
  /** Data processors by role. `name` stays null until a contract is signed; the UI then says "to be appointed". */
  processors: { role: string; name: string | null; purpose: string; location: string }[];
}

/** Which registration a regulated gate requires before it can be enabled. */
export const GATE_REQUIREMENTS: Partial<Record<FeatureGate, RegistrationType[]>> = {
  RESEARCH: ["SEBI_RESEARCH_ANALYST"],
  ADVISORY: ["SEBI_INVESTMENT_ADVISER"],
  EXECUTION: ["SEBI_STOCK_BROKER"],
  DISTRIBUTION: ["AMFI_MUTUAL_FUND_DISTRIBUTOR"],
};

export const complianceConfig: ComplianceConfig = {
  productName: "Meridian",
  // Populate after incorporation. Null renders as "Entity details not yet published".
  entityName: null,
  entityType: null,
  cin: null,
  registeredAddress: null,
  registrations: [],
  features: {
    TRACKING: true,
    ANALYTICS: true,
    EDUCATION: true,
    RESEARCH: false,
    ADVISORY: false,
    EXECUTION: false,
    DISTRIBUTION: false,
  },
  grievance: {
    officerName: null,
    email: null,
    responseSlaDays: 30,
    escalation: [
      { label: "SEBI SCORES (for SEBI-regulated entities)", url: "https://scores.sebi.gov.in" },
      { label: "Smart ODR (online dispute resolution)", url: "https://smartodr.in" },
    ],
  },
  documents: {
    privacyPolicyVersion: "draft-0.1",
    termsVersion: "draft-0.1",
    dataProcessingNoticeVersion: "draft-0.1",
    investorCharterUrl: null,
  },
  disclosures: [
    {
      id: "nature-of-service",
      title: "What Meridian is",
      body:
        "Meridian aggregates financial information you choose to connect or enter, and presents calculations and visualizations of that information. It does not provide investment advice, research reports, recommendations, portfolio management, or execution of transactions.",
    },
    {
      id: "not-registered",
      title: "Regulatory status",
      body:
        "Meridian is not registered with SEBI as an Investment Adviser, Research Analyst, Stock Broker or Portfolio Manager, and is not an AMFI-registered distributor. Nothing in the product should be read as a recommendation to buy, sell or hold any security or financial product.",
    },
    {
      id: "calculations",
      title: "Calculations",
      body:
        "Figures such as net worth, returns, XIRR and allocation are computed from the data available to Meridian at the time shown. They may be incomplete or delayed if a connected source has not synchronized. See Methodology for exact formulas.",
    },
    {
      id: "demo-data",
      title: "Demo data",
      body:
        "This build runs on a synthetic demo dataset and simulated market prices. No figure shown is live market data and no real account is connected.",
    },
  ],
  riskDisclosures: [
    "Investments in securities markets are subject to market risks. Read all related documents carefully before investing.",
    "Past performance is not indicative of future returns.",
    "Returns shown are historical and computed from available data; they are not guaranteed.",
  ],
  dataRetention: { transactionsMonths: 84, auditLogMonths: 96, afterAccountClosureDays: 30 },
  processors: [
    { role: "Hosting provider", name: null, purpose: "Application hosting & encrypted storage", location: "India" },
    { role: "Account Aggregator", name: null, purpose: "Consent-based financial data retrieval", location: "India" },
    { role: "Market data vendor", name: null, purpose: "Securities prices & NAVs", location: "India" },
  ],
};
