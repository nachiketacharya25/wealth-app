import { route } from "@/server/api/handler";
import { gateStates } from "@/server/compliance/gates";
import { repo } from "@/server/repo/repository";

export const GET = route(({ userId }) => {
  const u = repo().getUser(userId)!;
  return { id: u.id, name: u.name, email: u.email, city: u.city, gates: gateStates() };
});
