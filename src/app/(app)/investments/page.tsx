import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { InvestmentsView } from "./InvestmentsView";

export const metadata = pageMetadata({
  title: "Investments",
  description: "Stocks, ETFs and mutual funds with current value, returns, XIRR, CAGR, allocation and concentration.",
  path: "/investments",
});

export default function InvestmentsPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Overview", path: "/" }, { name: "Investments", path: "/investments" }]} />
      <InvestmentsView />
    </>
  );
}
