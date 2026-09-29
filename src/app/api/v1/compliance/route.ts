import { NextResponse } from "next/server";
import { publicComplianceConfig } from "@/server/compliance/gates";

// Public: disclosures must be readable without an account.
export function GET() {
  return NextResponse.json({ data: publicComplianceConfig() });
}
