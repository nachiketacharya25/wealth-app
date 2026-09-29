import { route } from "@/server/api/handler";
import { repo } from "@/server/repo/repository";

export const GET = route(({ userId }) => {
  const r = repo();
  const accounts = new Map(r.listAccounts(userId).map((a) => [a.id, a]));
  return r.listConsents(userId).map((c) => ({ ...c, accounts: c.accountIds.map((id) => accounts.get(id)).filter(Boolean).map((a) => ({ id: a!.id, name: a!.name, maskedNumber: a!.maskedNumber })) }));
});
