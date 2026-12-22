import { createHmac, randomBytes } from "node:crypto";

const windowMs = 10 * 60 * 1000;
const maxPerWindow = 30;

// The address is never kept (ADR 0046): only a code made from it, with a key drawn when this copy of
// the server starts, in memory, until the window ends. Never log, return or store any of it.
const key = randomBytes(32);
const senders = new Map<
  string,
  { count: number; endsAt: number; timer: NodeJS.Timeout }
>();

export function allowSender(request: Request) {
  // Vercel overwrites this header, so a sender cannot choose it.
  const address = request.headers.get("x-forwarded-for");
  if (!address) return true;
  const now = Date.now();
  // The timers can be late when the server was paused.
  for (const [expired, { endsAt, timer }] of senders)
    if (now >= endsAt) {
      clearTimeout(timer);
      senders.delete(expired);
    }
  const code = createHmac("sha256", key).update(address).digest("base64url");
  const sender = senders.get(code);
  if (sender) {
    if (sender.count >= maxPerWindow) return false;
    sender.count += 1;
    return true;
  }
  const timer = setTimeout(() => senders.delete(code), windowMs);
  timer.unref();
  senders.set(code, { count: 1, endsAt: now + windowMs, timer });
  return true;
}
