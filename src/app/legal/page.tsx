import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { PublicFooter } from "@/components/brand/PublicFooter";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { jsonLdGraph, pageMetadata, webPageSchema } from "@/lib/seo";
import { publicComplianceConfig } from "@/server/compliance/gates";

const TITLE = "Legal, disclosures & methodology";
const DESCRIPTION = "What Meridian is and isn't, its regulatory status, how it handles your data under the DPDP Act, and the exact formula behind every figure it shows.";

export const metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/legal" });

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line py-8">
      <h2 className="font-display text-[34px] leading-none tracking-[-0.015em] text-ink">{title}</h2>
      <div className="mt-4 space-y-4 text-[14px] leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

function Pending({ children }: { children: React.ReactNode }) {
  return <span className="rounded border border-warn/30 bg-warn-soft px-1.5 py-0.5 text-[12px] text-warn">{children}</span>;
}

const METHODS: [string, string][] = [
  ["Net worth", "Total assets − total liabilities, valued at the time shown. Assets include bank balances, securities at the latest available price, deposits, and manual assets at their most recent valuation. Liabilities include loan outstanding and credit-card balances."],
  ["Daily history", "End-of-day snapshots rebuilt from transactions (bank and card balances), holdings × closing prices, manual valuations (linearly interpolated between the dates you entered) and loan amortization schedules."],
  ["Today's change", "Current net worth minus the previous day's end-of-day net worth."],
  ["Unrealised P&L", "Quantity × current price − quantity × weighted-average purchase price."],
  ["XIRR", "The annualized rate r solving Σ cashflowᵢ / (1 + r)^(tᵢ) = 0, where purchases are negative flows on their dates and today's value is a positive flow. Solved by Newton–Raphson with a bisection fallback."],
  ["CAGR", "(Current value ÷ amount invested)^(1 / years) − 1, where years is the amount-weighted average holding period. Simplified; XIRR is the more precise money-weighted measure."],
  ["Concentration", "Weights are position value ÷ portfolio value. HHI = Σ weight². Effective positions = 1 ÷ HHI."],
  ["Loan outstanding", "Standard reducing-balance EMI: EMI = P·r·(1+r)ⁿ / ((1+r)ⁿ − 1), r = annual rate ÷ 12. Outstanding is the scheduled balance after the last EMI due on or before today."],
  ["Spending", "Posted expenses minus refunds. Transfers between your own accounts, card bill payments and investments are excluded. EMIs are shown separately."],
  ["Savings rate", "(Income − spending − EMIs) ÷ income, averaged over completed months."],
  ["Recurring detection", "Charges from the same merchant with ~monthly (26–35 day) or ~yearly (350–380 day) gaps and amounts varying < 25%."],
  ["Unusual activity", "Month-to-date category spend ≥ 1.35× the average for the same point in the last three months (min ₹3,000 difference), or a single expense > 2.5× the category's 90th-percentile expense over 12 months."],
];

export default function LegalPage() {
  const c = publicComplianceConfig();
  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={jsonLdGraph(webPageSchema({ path: "/legal", name: TITLE, description: DESCRIPTION, about: "organization" }))} />
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 pt-8">
        <Logo />
        <Link href="/" className="text-sm text-ink-2 transition-colors hover:text-ink">
          Back to app →
        </Link>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-5 pb-20 pt-10">
        <Breadcrumbs items={[{ name: "Meridian", path: "/" }, { name: "Legal & disclosures", path: "/legal" }]} />
        <h1 className="type-title">Legal, disclosures &amp; methodology</h1>
        <p className="type-subtitle mt-3">What {c.productName} is, what it is not, how it treats your data, and exactly how every number is calculated.</p>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2 text-xs">
          {[
            ["status", "Regulatory status"],
            ["entity", "Entity"],
            ["risk", "Risk disclosures"],
            ["data", "Your data"],
            ["grievance", "Grievances"],
            ["sources", "Data sources"],
            ["ai", "Assistant"],
            ["methodology", "Methodology"],
          ].map(([id, l]) => (
            <a key={id} href={`#${id}`} className="chip">
              {l}
            </a>
          ))}
        </nav>

        <Section id="status" title="Regulatory status">
          {c.disclosures.map((d) => (
            <div key={d.id}>
              <h3 className="text-[14.5px] font-semibold tracking-tight text-ink">{d.title}</h3>
              <p className="mt-1">{d.body}</p>
            </div>
          ))}
          <div>
            <h3 className="text-[14.5px] font-semibold tracking-tight text-ink">Registrations</h3>
            {c.registrations.length === 0 ? (
              <p className="mt-1">No regulatory registrations are held. {c.productName} does not offer any service that requires one.</p>
            ) : (
              <ul className="mt-1 list-disc pl-5">
                {(c.registrations as { type: string; regulator: string; number: string; validFrom: string }[]).map((r) => (
                  <li key={r.number}>
                    {r.regulator} · {r.type.replaceAll("_", " ")} · {r.number} (from {r.validFrom})
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-[14.5px] font-semibold tracking-tight text-ink">Enabled features</h3>
            <p className="mt-1">
              {c.gates.filter((g) => g.enabled).map((g) => g.gate.toLowerCase()).join(", ")}. Research, advisory, execution and distribution are disabled.
            </p>
          </div>
        </Section>

        <Section id="entity" title="Entity information">
          {c.entityName ? (
            <dl className="grid grid-cols-[160px_1fr] gap-y-1">
              <dt className="text-ink-3">Legal name</dt>
              <dd>{c.entityName}</dd>
              <dt className="text-ink-3">Entity type</dt>
              <dd>{c.entityType}</dd>
              <dt className="text-ink-3">CIN</dt>
              <dd>{c.cin}</dd>
              <dt className="text-ink-3">Registered address</dt>
              <dd>{c.registeredAddress}</dd>
            </dl>
          ) : (
            <p>
              <Pending>Entity details not yet published</Pending> This is a pre-launch build. Legal entity details will appear here once the operating company is incorporated and verified.
            </p>
          )}
        </Section>

        <Section id="risk" title="Risk disclosures">
          <ul className="list-disc space-y-1 pl-5">
            {c.riskDisclosures.map((r) => (
              <li key={r}>{r}</li>
            ))}
            <li>Crypto assets are unregulated in India and can lose their entire value.</li>
          </ul>
        </Section>

        <Section id="data" title="Your data">
          <p>
            We process your data to provide tracking and analytics you ask for, on the basis of your consent, in line with the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025. We do not sell your data or share it for unrelated purposes.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>You choose what is connected, for what purpose and for how long, and can withdraw consent at any time (Settings → Consents).</li>
            <li>You can download everything we hold about you, and erase it (Settings → Your data).</li>
            <li>We never ask for or store bank passwords, UPI PINs, card CVVs, OTPs or broker passwords. Account numbers are stored masked.</li>
            <li>Data is encrypted in transit and at rest. Access and changes are recorded in a tamper-evident audit log.</li>
            <li>
              Retention: transactions {c.dataRetention.transactionsMonths} months; audit log {c.dataRetention.auditLogMonths} months; all data erased within {c.dataRetention.afterAccountClosureDays} days of account closure unless the law requires otherwise.
            </li>
          </ul>
          <div>
            <h3 className="text-[14.5px] font-semibold tracking-tight text-ink">Processors</h3>
            <ul className="mt-1 list-disc pl-5">
              {c.processors.map((p) => (
                <li key={p.role}>
                  {p.name ? `${p.role}: ${p.name}` : p.role} · {p.purpose} ({p.location}) {!p.name && <Pending>To be appointed before launch</Pending>}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[13px] text-ink-3">
            Privacy policy {c.documents.privacyPolicyVersion} · Terms of service {c.documents.termsVersion} · Data processing notice {c.documents.dataProcessingNoticeVersion} <Pending>Drafts pending legal review</Pending>
          </p>
        </Section>

        <Section id="grievance" title="Grievances">
          {c.grievance.email ? (
            <p>
              Grievance Officer: {c.grievance.officerName} · <a className="underline" href={`mailto:${c.grievance.email}`}>{c.grievance.email}</a>. We acknowledge complaints promptly and resolve them within {c.grievance.responseSlaDays} days.
            </p>
          ) : (
            <p>
              <Pending>Grievance Officer to be appointed before launch</Pending> Complaints will be acknowledged promptly and resolved within {c.grievance.responseSlaDays} days.
            </p>
          )}
          <p>If your complaint isn&apos;t resolved, escalation routes that may apply:</p>
          <ul className="list-disc pl-5">
            {c.grievance.escalation.map((e) => (
              <li key={e.url}>
                <a href={e.url} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink">
                  {e.label}
                </a>
              </li>
            ))}
            <li>Data Protection Board of India, for personal-data complaints under the DPDP Act.</li>
          </ul>
        </Section>

        <Section id="sources" title="Data sources & freshness">
          <p>Every figure carries its source. Accounts show when they last synchronized; stale or failed connections are flagged, and figures derived from them may be out of date.</p>
          <p>
            <strong className="font-medium text-ink">This build uses demo data only.</strong> Bank, card, broker and fund data are synthetic, and market prices and NAVs are simulated. Nothing is labelled live because nothing is live. Real-time securities data will only be shown under a licensed feed and the applicable exchange terms.
          </p>
        </Section>

        <Section id="ai" title="The assistant">
          <p>
            The assistant answers questions only from your own data. Every number is calculated, not generated, and comes with its source and assumptions. It flags when an answer depends on accounts that haven&apos;t synced recently. It does not give investment advice or recommendations and declines requests for them. Your questions are not stored; only the type of answer is logged.
          </p>
        </Section>

        <Section id="methodology" title="Methodology">
          <dl className="space-y-4">
            {METHODS.map(([k, v]) => (
              <div key={k}>
                <dt className="font-medium text-ink">{k}</dt>
                <dd className="mt-1">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[13px] text-ink-3">All amounts are stored as integer paise. Dates and calendar calculations use Indian Standard Time.</p>
        </Section>
      </main>
      <PublicFooter />
    </div>
  );
}
