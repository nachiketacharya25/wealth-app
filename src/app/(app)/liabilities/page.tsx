import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { LiabilitiesView } from "./LiabilitiesView";

export const metadata = pageMetadata({
  title: "Liabilities",
  description: "Loans and credit cards with outstanding balances, EMIs, interest rates and a projected payoff timeline.",
  path: "/liabilities",
});

export default function LiabilitiesPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Overview", path: "/" }, { name: "Liabilities", path: "/liabilities" }]} />
      <LiabilitiesView />
    </>
  );
}
