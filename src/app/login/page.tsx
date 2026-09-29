import { redirect } from "next/navigation";
import { PublicFooter } from "@/components/brand/PublicFooter";
import { JsonLd } from "@/components/seo/JsonLd";
import { AmbientScene } from "@/components/three/AmbientScene";
import { SITE } from "@/config/site";
import { jsonLdGraph, pageMetadata, webApplicationSchema, webPageSchema } from "@/lib/seo";
import { getSession } from "@/server/security/session";
import { LoginForm } from "./LoginForm";

const TITLE = `Sign in to ${SITE.name} · Wealth command center`;
const DESCRIPTION = "Sign in to see your net worth, investments, loans and spending in one private dashboard. Built for India. Tracking and analytics only, not investment advice.";

export const metadata = pageMetadata({ title: { absolute: TITLE }, description: DESCRIPTION, path: "/login" });

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  // The demo password is only shown while it is the built-in default.
  const demoPassword = process.env.DEMO_USER_PASSWORD ? null : "meridian-demo";
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <JsonLd data={jsonLdGraph(webApplicationSchema(), webPageSchema({ path: "/login", name: TITLE, description: DESCRIPTION, about: "app" }))} />
      <AmbientScene variant="login" />
      <main id="main" className="relative grid flex-1 place-items-center px-4 py-10">
        <LoginForm demoEmail={process.env.DEMO_USER_EMAIL ?? "aarav@meridian.demo"} demoPassword={demoPassword} />
      </main>
      <PublicFooter className="relative bg-canvas/40 backdrop-blur-sm" />
    </div>
  );
}
