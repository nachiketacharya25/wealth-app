import { z } from "zod";
import { audit } from "@/server/audit/audit";
import { route } from "@/server/api/handler";
import { ask } from "@/server/services/assistant";

const Body = z.object({ question: z.string().trim().min(2).max(300) });

export const POST = route(async ({ userId, req }) => {
  const { question } = Body.parse(await req.json());
  const answer = ask(userId, question);
  // Log the intent class only — never the free-text question (may contain personal data).
  audit(userId, "assistant.query", { metadata: { kind: answer.kind, label: answer.label } });
  return answer;
}, { limit: [30, 60] });
