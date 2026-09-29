import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { TransactionsView } from "./TransactionsView";

export const metadata = pageMetadata({
  title: "Transactions",
  description: "Every bank, UPI and card transaction in one searchable ledger, with plain-language search, filters and CSV export.",
  path: "/transactions",
});

export default function TransactionsPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Overview", path: "/" }, { name: "Transactions", path: "/transactions" }]} />
      <TransactionsView />
    </>
  );
}
