import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  invalid,
  isRecord,
  readSubmission,
  tooMany,
  writeInbox,
} from "../../../questionnaire/inbox";
import { allowSender } from "../../../questionnaire/sender-limit";
import { termEnd } from "../../../adapters/unb/terms";
import { isRecent } from "../../../questionnaire/eligible";
import { openTerms } from "../../../questionnaire/open";
import {
  validateAnswers,
  validateComment,
} from "../../../questionnaire/questions";

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

function validateResult(input: unknown) {
  if (input === undefined) return undefined;
  if (!isRecord(input)) return null;
  const { status, mention } = input;
  if (status !== "approved" && status !== "failed") return null;
  if (
    typeof mention !== "string" ||
    !["SS", "MS", "MM", "MI", "II", "SR"].includes(mention)
  )
    return null;
  // UnB approves only with SS, MS or MM. "failed" is left open on purpose: a student who failed for
  // absences may have any mention on the transcript.
  if (status === "approved" && !["SS", "MS", "MM"].includes(mention))
    return null;
  return { status, mention };
}

export async function POST(request: Request) {
  const input = await readSubmission(request);
  if (input instanceof Response) return input;
  const { course, term, origin } = input;
  if (typeof course !== "string" || !/^[A-Z]{2,6}[0-9]{3,4}$/.test(course))
    return invalid();
  if (typeof term !== "string") return invalid();
  const professor =
    typeof input.professor === "string" ? input.professor.trim() : "";
  if (!professor || professor.length > 120) return invalid();
  const answers = validateAnswers(input.answers);
  const comment = validateComment(input.comment);
  const result = validateResult(input.result);
  if (!answers || comment === null || result === null) return invalid();
  // Only the open page says where it comes from, and it has no result to tell (ADR 0055).
  if (origin !== undefined && (origin !== "open" || result)) return invalid();
  // The same terms each screen offers: the invitation goes by the transcript, which may have the
  // mention before the classes end.
  const today = new Date();
  const offered = origin
    ? openTerms(today, termEnd).includes(term)
    : isRecent(term, today);
  if (!offered) return invalid();
  if (!allowSender(request, "questionnaire"))
    return tooMany(
      "Muitas respostas desta conexão. Tente de novo em até 10 minutos.",
    );
  const code = randomBytes(12).toString("base64url");
  const deleteHash = createHash("sha256").update(code).digest("hex");
  return writeInbox({
    folder: "questionnaire",
    answer: {
      course,
      term,
      professor,
      answers,
      comment,
      result,
      origin,
      deleteHash,
    },
    id: randomUUID(),
    code,
  });
}
