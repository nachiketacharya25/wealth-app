import { complianceConfig } from "@/config/compliance.config";
import { SITE, absoluteUrl } from "@/config/site";

// Built once at build time from the same sources as the site, so it can't drift from what pages say.
export const dynamic = "force-static";

export function GET() {
  const c = complianceConfig;
  const lines = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    `${SITE.name} is a personal wealth tracker for India. It brings bank accounts, UPI and card transactions, stocks, mutual funds, ETFs, other assets and loans into one private dashboard, in INR, and reports figures such as net worth, returns (XIRR, CAGR), allocation, cash flow and spending. It does not recommend, sell or trade anything.`,
    "",
    ...c.disclosures.map((d) => `- **${d.title}:** ${d.body}`),
    "",
    "Account data is private and sits behind sign-in; it is not available to crawlers or language models.",
    "",
    "## Docs",
    "",
    `- [Legal, disclosures & methodology](${absoluteUrl("/legal")}): regulatory status, risk disclosures, data handling under the DPDP Act, grievance routes and data sources.`,
    `- [Methodology](${absoluteUrl("/legal#methodology")}): the exact formula behind every figure (net worth, daily history, P&L, XIRR, CAGR, concentration, loan outstanding, spending, savings rate, recurring detection).`,
    `- [Your data](${absoluteUrl("/legal#data")}): consent, export, erasure and retention periods.`,
    "",
    "## Optional",
    "",
    `- [Sign in](${absoluteUrl("/login")}): entry point to the app.`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
