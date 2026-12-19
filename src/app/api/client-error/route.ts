import { reportFailure } from "../../../health";

export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") !== "same-origin" ||
    request.headers.get("x-gradear-event") !== "error"
  ) {
    return new Response(null, { status: 400 });
  }
  // Next.js may provide a readable but empty stream for a bodyless POST.
  if (request.body) {
    const reader = request.body.getReader();
    if (!(await reader.read()).done) {
      await reader.cancel();
      return new Response(null, { status: 400 });
    }
  }
  reportFailure("client");
  return new Response(null, { status: 204 });
}
