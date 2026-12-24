const repository = "https://api.github.com/repos/p-magno/gradear-dados/";
const inbox = repository + "contents/inbox/";
// The contents endpoint stops at 1,000 files; the tree goes to 100,000 and says when it was cut.
const inboxTree = repository + "git/trees/inbox?recursive=1";
// One file is one write, and GitHub takes about 500 an hour from the account (ADR 0046).
const hourlyCap = { questionnaire: 400, deletions: 60 };
const maxBytes = 4096;

function errorResponse(status: number, error: string) {
  return Response.json({ error }, { status });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function tooMany(error: string) {
  return errorResponse(429, error);
}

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

async function countFiles(
  headers: Headers,
  folder: Submission["folder"],
  prefix: string,
) {
  const response = await fetch(inboxTree, {
    method: "GET",
    headers,
    cache: "no-store",
  });
  if (response.status === 404) return 0;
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
  const headers = new Headers({
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  });
  const receivedAt = new Date().toISOString().slice(0, 13);
  const prefix = receivedAt.replaceAll(/[-T]/g, "");
  try {
    const count = await countFiles(headers, submission.folder, prefix);
    if (count >= hourlyCap[submission.folder])
      return tooMany(
        `${deletion ? "Muitos pedidos" : "Muitas respostas"} agora. Tente de novo mais tarde.`,
      );
    const json = JSON.stringify(
      deletion
        ? { schemaVersion: 1, deleteHash: submission.deleteHash }
        : { schemaVersion: 1, id, receivedAt, ...submission.answer },
    );
    const response = await fetch(folder + "/" + prefix + "-" + id + ".json", {
      method: "PUT",
      headers,
      body: JSON.stringify({
        branch: "inbox",
        message: deletion
          ? "chore(inbox): questionnaire deletion"
          : "chore(inbox): questionnaire answer",
        content: Buffer.from(json).toString("base64"),
      }),
    });
    if (response.ok)
      return deletion
        ? new Response(null, { status: 202 })
        : Response.json({ code: submission.code }, { status: 201 });
  } catch {
    // Never expose GitHub errors or request details.
  }
  return errorResponse(502, "Não foi possível salvar a resposta.");
}
