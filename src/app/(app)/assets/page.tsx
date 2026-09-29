import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { AssetsView } from "./AssetsView";

export const metadata = pageMetadata({
  title: "Assets",
  description: "Everything you own, from bank balances and securities to property, gold and deposits, with twelve months of history.",
  path: "/assets",
});

export default function AssetsPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Overview", path: "/" }, { name: "Assets", path: "/assets" }]} />
      <AssetsView />
    </>
  );
}
