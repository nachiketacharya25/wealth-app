import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { AccountsView } from "./AccountsView";

export const metadata = pageMetadata({
  title: "Accounts",
  description: "Connected banks, cards, brokers and funds with sync status, consent expiry and renewal.",
  path: "/accounts",
});

export default function AccountsPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Overview", path: "/" }, { name: "Accounts", path: "/accounts" }]} />
      <AccountsView />
    </>
  );
}
