const folder =
  "https://api.github.com/repos/p-magno/gradear-dados/contents/inbox/questionnaire";
const maxBytes = 4096;

function errorResponse(status: number, error: string) {
  return Response.json({ error }, { status });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

async function countFiles(headers: Headers, prefix: string) {
  const response = await fetch(folder + "?ref=inbox", {
    method: "GET",
    headers,
    cache: "no-store",
  });
  if (response.status === 404) return 0;
  if (!response.ok) throw new Error("Cannot list inbox");
  const entries: { name: string; type?: string }[] = await response.json();
  return entries.filter(
    (entry) => entry.type !== "dir" && entry.name.startsWith(prefix),
  ).length;
}

export async function writeAnswer(
  answer: Record<string, unknown>,
  id: string,
  code: string,
) {
  const token = process.env.GRADEAR_INBOX_TOKEN;
  if (!token) return errorResponse(503, "Serviço indisponível.");
  const headers = new Headers({
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  });
  const receivedAt = new Date().toISOString().slice(0, 13);
  const prefix = receivedAt.replaceAll(/[-T]/g, "");
  try {
    if ((await countFiles(headers, prefix)) >= 60)
      return errorResponse(
        429,
        "Muitas respostas agora. Tente de novo mais tarde.",
      );
    const json = JSON.stringify({
      schemaVersion: 1,
      id,
      receivedAt,
      ...answer,
    });
    const response = await fetch(folder + "/" + prefix + "-" + id + ".json", {
      method: "PUT",
      headers,
      body: JSON.stringify({
        branch: "inbox",
        message: "chore(inbox): questionnaire answer",
        content: Buffer.from(json).toString("base64"),
      }),
    });
    if (response.ok) return Response.json({ code }, { status: 201 });
  } catch {
    // Never expose GitHub errors or request details.
  }
  return errorResponse(502, "Não foi possível salvar a resposta.");
}
