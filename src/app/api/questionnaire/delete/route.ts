import { createHash, randomUUID } from "node:crypto";
import {
  invalid,
  readSubmission,
  tooMany,
  writeInbox,
} from "../../../../questionnaire/inbox";
import { allowSender } from "../../../../questionnaire/sender-limit";

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

export async function POST(request: Request) {
  const input = await readSubmission(request);
  if (input instanceof Response) return input;
  const code = typeof input.code === "string" ? input.code.trim() : "";
  if (!/^[A-Za-z0-9_-]{16,32}$/.test(code)) return invalid();
  if (!allowSender(request, "deletions"))
    return tooMany(
      "Muitos pedidos desta conexão. Tente de novo em até 1 hora.",
    );
  const deleteHash = createHash("sha256").update(code).digest("hex");
  return writeInbox({ folder: "deletions", id: randomUUID(), deleteHash });
}
