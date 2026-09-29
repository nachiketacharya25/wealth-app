import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { SITE } from "@/config/site";

/** Shared by opengraph-image and twitter-image: 1200×630, rendered once at build time. */
export const SHARE_IMAGE = {
  alt: `${SITE.name}: ${SITE.tagline} A private dashboard for net worth, investments, loans and spending.`,
  size: { width: 1200, height: 630 },
  contentType: "image/png",
} as const;

const font = (file: string) => readFile(path.join(process.cwd(), "src/assets/fonts", file));

export async function renderShareImage() {
  const [bodoni, manrope] = await Promise.all([font("BodoniModa-Medium.ttf"), font("Manrope-Medium.ttf")]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#060709",
          backgroundImage:
            "radial-gradient(60% 70% at 12% 0%, rgba(212,175,106,0.22), rgba(6,7,9,0) 70%), radial-gradient(55% 60% at 100% 100%, rgba(64,90,170,0.20), rgba(6,7,9,0) 70%)",
          color: "#f4efe6",
          fontFamily: "Manrope",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="52" height="52" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10.5" fill="none" stroke="#d4af6a" strokeWidth="1.5" />
            <path d="M12 1.5v21" stroke="#d4af6a" strokeWidth="1.5" />
            <path d="M5 16.5c2.2-3.2 4.6-3.2 7 0s4.8 3.2 7 0" fill="none" stroke="#f4efe6" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <div style={{ fontFamily: "Bodoni Moda", fontSize: 46, color: "#e6c47e", letterSpacing: 1 }}>{SITE.name}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Bodoni Moda", fontSize: 76, lineHeight: 1.08, letterSpacing: -1, maxWidth: 900 }}>{SITE.tagline}</div>
          <div style={{ marginTop: 26, fontSize: 30, lineHeight: 1.4, color: "#aba496", maxWidth: 900 }}>
            Net worth, investments, loans and spending in one private dashboard. Built for India.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid rgba(244,239,230,0.13)", paddingTop: 26, fontSize: 22, color: "#8a8477" }}>
          <div style={{ display: "flex", gap: 28, color: "#d4af6a" }}>
            <span>Net worth</span>
            <span>Investments</span>
            <span>Cash flow</span>
            <span>Spending</span>
          </div>
          <div>Tracking &amp; analytics only. Not investment advice.</div>
        </div>
      </div>
    ),
    {
      ...SHARE_IMAGE.size,
      fonts: [
        { name: "Bodoni Moda", data: bodoni, weight: 500, style: "normal" },
        { name: "Manrope", data: manrope, weight: 500, style: "normal" },
      ],
    },
  );
}
