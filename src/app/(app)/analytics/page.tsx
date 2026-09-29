import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { AnalyticsView } from "./AnalyticsView";

export const metadata = pageMetadata({
  title: "Analytics",
  description: "Income against expenses, savings rate, spending by category and merchant, and detected subscriptions.",
  path: "/analytics",
});

export default function AnalyticsPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Overview", path: "/" }, { name: "Analytics", path: "/analytics" }]} />
      <AnalyticsView />
    </>
  );
}
