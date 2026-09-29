import { z } from "zod";
import { route } from "@/server/api/handler";
import { addManualAsset, listAssets } from "@/server/services/assets";

export const GET = route(({ userId }) => listAssets(userId));

const paise = z.coerce.number().nonnegative().max(1e12).transform((v) => Math.round(v * 100));
const Body = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(["CASH_BANK", "FIXED_DEPOSIT", "EQUITY", "ETF", "MUTUAL_FUND", "BOND", "GOLD", "CRYPTO", "RETIREMENT", "REAL_ESTATE", "VEHICLE", "OTHER"]),
  institution: z.string().trim().max(80).optional(),
  purchaseValue: paise,
  currentValue: paise,
  acquiredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(300).optional(),
});

export const POST = route(async ({ userId, req }) => addManualAsset(userId, Body.parse(await req.json())), { limit: [20, 60] });
