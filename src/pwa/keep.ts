import { NO_CONTEXT } from "../criteria/criteria";
import { NO_WEIGHTS } from "../scoring/weights";
import type { PlanRequest } from "../planner/plan";

const KEPT = /^\/(_next\/static\/|data\/term\.json$)/;

/** What the page loaded from this site that the service worker keeps for offline use. */
export function loadedFiles(
  entries: readonly { name: string }[],
  origin: string,
): string[] {
  const names = entries
    .map(({ name }) => new URL(name))
    .filter((url) => url.origin === origin && KEPT.test(url.pathname))
    .map((url) => url.href);
  return [...new Set(names)];
}

const NOTHING_TO_PLAN: PlanRequest = {
  candidates: [],
  credits: { min: 1, max: 1 },
  required: [],
  keep: 1,
  weights: NO_WEIGHTS,
  context: NO_CONTEXT,
};

/** The planner worker is only started when the student picks a Course; this loads its files once. */
export function warmPlanner(spawn: () => Worker): Promise<void> {
  return new Promise((done) => {
    const worker = spawn();
    const finish = () => {
      worker.terminate();
      done();
    };
    worker.onmessage = finish;
    worker.onerror = finish;
    worker.postMessage(NOTHING_TO_PLAN);
  });
}

export async function keepLoaded(
  serviceWorker: { postMessage(message: unknown): void },
  entries: readonly { name: string }[],
  origin: string,
  warm: () => Promise<void>,
): Promise<void> {
  serviceWorker.postMessage({
    type: "keep",
    urls: loadedFiles(entries, origin),
  });
  await warm();
}
