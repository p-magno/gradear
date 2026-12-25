import { randomInt } from "node:crypto";

const repository = "https://api.github.com/repos/p-magno/gradear-dados/";
const inbox = repository + "contents/inbox/";
// The contents endpoint stops at 1,000 files; the tree goes to 100,000 and says when it was cut.
const inboxTree = repository + "git/trees/inbox?recursive=1";
// One file is one write, and GitHub takes about 500 an hour from the account (ADR 0046).
const hourlyCap = { questionnaire: 400, deletions: 60 };
const maxBytes = 4096;
// GitHub takes one write at a time on a branch and answers 409 to the others (ADR 0046).
const conflict = { tries: 5, firstWaitMs: 300, totalMs: 8000 };
const leastPauseMs = 60_000;
const answerMs = 5000;
/** Until when GitHub asked us to stop. Each copy of the server has its own. */
let pausedUntil = 0;

function errorResponse(status: number, error: string) {
  return Response.json({ error }, { status });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function tooMany(error: string) {
  return errorResponse(429, error);
}

const busy = (folder: Submission["folder"]) =>
  tooMany(
    `${folder === "deletions" ? "Muitos pedidos" : "Muitas respostas"} agora. Tente de novo mais tarde.`,
  );

export function invalid() {
  return errorResponse(400, "Resposta inválida.");
}

async function readBody(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > maxBytes) {
      void reader.cancel().catch(() => {});
      return errorResponse(413, "Resposta muito grande.");
    }
    bytes.set(value, size);
    size += value.length;
  }
  const input: unknown = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)),
  );
  if (!isRecord(input)) return invalid();
  if (typeof input.website === "string" && input.website.length > 0)
    return new Response(null, { status: 204 });
  return input;
}

export async function readSubmission(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin)
    return errorResponse(403, "Origem inválida.");
  if (!request.body) return invalid();
  return readBody(request.body).catch(invalid);
}

/** Gives up on a GitHub that does not answer, so that the person is told. */
const askGitHub = (url: string, init: RequestInit) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(answerMs) });

/** The limit of GitHub comes as 429 or 403, but a 403 may also be a refused token. */
async function noteLimit(response: Response) {
  const { status, headers } = response;
  if (status !== 403 && status !== 429) return;
  const retryAfter = Number(headers.get("retry-after")) || 0;
  const usedUp = headers.get("x-ratelimit-remaining") === "0";
  const limited =
    status === 429 ||
    retryAfter > 0 ||
    usedUp ||
    /rate limit/i.test(await response.text().catch(() => ""));
  if (!limited) return;
  const reset = Number(headers.get("x-ratelimit-reset")) || 0;
  pausedUntil = Math.max(
    pausedUntil,
    Date.now() + Math.max(retryAfter * 1000, leastPauseMs),
    usedUp ? reset * 1000 : 0,
  );
}

/** Whether the file is there, or undefined when GitHub does not say. */
async function isSaved(url: string, headers: HeadersInit) {
  const response = await askGitHub(url + "?ref=inbox", {
    headers,
    cache: "no-store",
  }).catch(() => undefined);
  if (response) await noteLimit(response);
  if (response?.ok) return true;
  return response?.status === 404 ? false : undefined;
}

/**
 * Tries again when another answer was being written at the same time. A write that GitHub did not
 * answer may have been done, so from then on the file itself is looked for before each new try,
 * always in the same place: it can never be saved twice.
 */
async function putFile(url: string, headers: HeadersInit, body: string) {
  const endsAt = Date.now() + conflict.totalMs;
  let longestWait = conflict.firstWaitMs;
  let outcome: "refused" | "unsure" = "refused";
  for (let left = conflict.tries - 1; ; left -= 1) {
    const response = await askGitHub(url, {
      method: "PUT",
      headers,
      body,
    }).catch(() => undefined);
    if (response?.ok) return "saved";
    if (response) await noteLimit(response);
    else outcome = "unsure";
    if (Date.now() < pausedUntil) return outcome;
    if (outcome === "unsure") {
      const saved = await isSaved(url, headers);
      if (saved) return "saved";
      if (saved === undefined) return outcome;
    } else if (response?.status !== 409) return outcome;
    const wait = randomInt(conflict.firstWaitMs / 2, longestWait + 1);
    if (left === 0 || Date.now() + wait > endsAt) return outcome;
    await new Promise((done) => setTimeout(done, wait));
    if (Date.now() < pausedUntil) return outcome;
    longestWait *= 2;
  }
}

async function countFiles(
  headers: Headers,
  folder: Submission["folder"],
  prefix: string,
) {
  const response = await askGitHub(inboxTree, {
    method: "GET",
    headers,
    cache: "no-store",
  });
  if (response.status === 404) return 0;
  await noteLimit(response);
  if (!response.ok) throw new Error("Cannot list inbox");
  const listing: {
    truncated: boolean;
    tree: { path: string; type: string }[];
  } = await response.json();
  // Paths come in order, so deletions are listed before the answers that would cut the listing.
  if (listing.truncated && folder === "questionnaire") return Infinity;
  const start = "inbox/" + folder + "/" + prefix;
  return listing.tree.filter(
    (entry) => entry.type === "blob" && entry.path.startsWith(start),
  ).length;
}

type Submission =
  | {
      folder: "questionnaire";
      id: string;
      answer: Record<string, unknown>;
      code: string;
    }
  | { folder: "deletions"; id: string; deleteHash: string };

export async function writeInbox(submission: Submission) {
  const { id } = submission;
  const folder = inbox + submission.folder;
  const deletion = submission.folder === "deletions";
  const token = process.env.GRADEAR_INBOX_TOKEN;
  if (!token) return errorResponse(503, "Serviço indisponível.");
  if (Date.now() < pausedUntil) return busy(submission.folder);
  const headers = new Headers({
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  });
  const receivedAt = new Date().toISOString().slice(0, 13);
  const prefix = receivedAt.replaceAll(/[-T]/g, "");
  try {
    const count = await countFiles(headers, submission.folder, prefix);
    if (count >= hourlyCap[submission.folder]) return busy(submission.folder);
    // Another answer may have reached the limit during the count.
    if (Date.now() < pausedUntil) return busy(submission.folder);
    const json = JSON.stringify(
      deletion
        ? { schemaVersion: 1, deleteHash: submission.deleteHash }
        : { schemaVersion: 1, id, receivedAt, ...submission.answer },
    );
    const outcome = await putFile(
      folder + "/" + prefix + "-" + id + ".json",
      headers,
      JSON.stringify({
        branch: "inbox",
        message: deletion
          ? "chore(inbox): questionnaire deletion"
          : "chore(inbox): questionnaire answer",
        content: Buffer.from(json).toString("base64"),
      }),
    );
    if (deletion) {
      // Unsure is not told apart: asking again for the same deletion does no harm.
      if (outcome === "saved") return new Response(null, { status: 202 });
    } else if (outcome !== "refused")
      return Response.json(
        { code: submission.code },
        { status: outcome === "saved" ? 201 : 202 },
      );
  } catch {
    // Never expose GitHub errors or request details.
  }
  if (Date.now() < pausedUntil) return busy(submission.folder);
  return errorResponse(502, "Não foi possível salvar a resposta.");
}
