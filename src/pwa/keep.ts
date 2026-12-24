import { NO_CONTEXT } from "../criteria/criteria";
import { NO_WEIGHTS } from "../scoring/weights";
import type { PlanRequest } from "../planner/plan";

const KEPT =
  /^\/((_next\/static|brand|icons|scenery)\/|data\/(term|curricula)\.json$)/;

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

/** Whether this build's cache already holds the planner worker, remembered in the cache itself. */
export interface Warmth {
  warmed(): Promise<boolean>;
  markWarmed(): Promise<void>;
}

const MARK = "/sw-warmed";

export function warmthIn(cacheStorage: CacheStorage): Warmth {
  // Opened once: an update may take over while the planner of the build before is warming up.
  const current = cacheStorage.keys().then((names) => {
    const name = names.find((n) => n.startsWith("gradear-"));
    return name ? cacheStorage.open(name) : undefined;
  });
  return {
    async warmed() {
      return !!(await (await current)?.match(MARK));
    },
    async markWarmed() {
      await (await current)?.put(MARK, new Response("1"));
    },
  };
}

export async function keepLoaded(
  serviceWorker: { postMessage(message: unknown): void },
  entries: readonly { name: string }[],
  origin: string,
  warmth: Warmth,
  warm: () => Promise<void>,
): Promise<void> {
  serviceWorker.postMessage({
    type: "keep",
    urls: loadedFiles(entries, origin),
  });
  if (await warmth.warmed()) return;
  await warm();
  await warmth.markWarmed();
}
