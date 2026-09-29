import { z } from "zod";
import { route } from "@/server/api/handler";
import { queryTransactions } from "@/server/services/transactions";

const csv = z
  .string()
  .optional()
  .transform((s) => (s ? s.split(",").filter(Boolean) : undefined));
const rupees = z.coerce.number().nonnegative().optional().transform((v) => (v === undefined ? undefined : Math.round(v * 100)));
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

const Query = z.object({
  q: z.string().max(200).optional(),
  methods: csv,
  types: csv,
  categories: csv,
  accounts: csv,
  direction: z.enum(["DEBIT", "CREDIT"]).optional(),
  min: rupees,
  max: rupees,
  from: day,
  to: day,
  limit: z.coerce.number().int().min(1).max(5000).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export const GET = route(({ userId, req }) => {
  const p = Query.parse(Object.fromEntries(req.nextUrl.searchParams));
  return queryTransactions(userId, {
    q: p.q,
    limit: p.limit,
    offset: p.offset,
    filter: {
      methods: p.methods as never,
      types: p.types as never,
      categories: p.categories,
      accounts: p.accounts,
      direction: p.direction,
      min: p.min,
      max: p.max,
      from: p.from,
      to: p.to,
    },
  });
});
