import { type Subject, pairOf } from "./eligible";
import { type Answers, QUESTIONS, validateComment } from "./questions";
import { loadAsked } from "./state";

/** An answer that was not sent yet. The result of the transcript is never part of it. */
export interface Draft extends Omit<Subject, "name"> {
  readonly answers: Partial<Answers>;
  readonly comment: string;
}

const KEY = "gradear.questionnaire.draft";
/** A comment is personal, and the device may be shared: it does not stay for long (ADR 0059). */
const KEPT_MS = 7 * 24 * 60 * 60 * 1000;

function areAnswers(input: unknown): input is Partial<Answers> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  return Object.entries(input).every(([id, value]) =>
    QUESTIONS.some(
      (question) =>
        question.id === id &&
        question.options.some((option) => option.value === value),
    ),
  );
}

function read(text: string, now: Date): Draft | null {
  const { savedAt, course, professor, term, answers, comment } =
    JSON.parse(text);
  const age = now.getTime() - savedAt;
  // Not a number fails here too.
  if (!(age >= 0 && age <= KEPT_MS)) return null;
  if (![course, professor, term, comment].every((x) => typeof x === "string"))
    return null;
  if (!areAnswers(answers) || validateComment(comment) === null) return null;
  return { course, professor, term, answers, comment };
}

/** The draft of this device, if it can still be used. Any other one is erased. */
export function loadDraft(now = new Date()): Draft | null {
  try {
    const text = localStorage.getItem(KEY);
    if (text === null) return null;
    const draft = read(text, now);
    // Another tab may have sent the same class.
    if (draft && !loadAsked().answered.includes(pairOf(draft))) return draft;
  } catch {
    // Storage may be blocked or contain malformed JSON.
  }
  clearDraft();
  return null;
}

/** Keeps the answer that is being given, in place of any other. Whether the device kept it. */
export function saveDraft(draft: Draft, now = new Date()): boolean {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...draft, savedAt: now.getTime() }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was kept where the storage is blocked.
  }
}
