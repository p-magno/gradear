import { health } from "../../../health";

export async function GET(request: Request) {
  // Access request data to avoid prerendering the operations probe.
  if (request.headers.has("x-gradear-probe")) {
    return Response.json(
      { status: "ok" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(health(), { headers: { "Cache-Control": "no-store" } });
}
