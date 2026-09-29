import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { pageMetadata } from "@/lib/seo";
import { SettingsView } from "./SettingsView";

export const metadata = pageMetadata({
  title: "Settings",
  description: "Consents, categories, data export and erasure, feature gates and the audit log for your account.",
  path: "/settings",
});

export default function SettingsPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Overview", path: "/" }, { name: "Settings", path: "/settings" }]} />
      <SettingsView />
    </>
  );
}
