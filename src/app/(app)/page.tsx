import { pageMetadata } from "@/lib/seo";
import { OverviewView } from "./OverviewView";

export const metadata = pageMetadata({
  title: "Overview",
  description: "Your net worth, asset allocation, cash flow, portfolio and recent transactions at a glance, with insights drawn from your own data.",
  path: "/",
});

export default function OverviewPage() {
  return <OverviewView />;
}
