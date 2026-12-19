import type { Plan, PlanRequest } from "./plan";

export interface Planner {
  /** Starts a search and drops the one in progress, if any. */
  run(request: PlanRequest): void;
  stop(): void;
}

/** The search never yields, so the only way to cancel it is to end its worker. */
export function createPlanner(
  spawn: () => Worker,
  on: { onPlan: (plan: Plan) => void; onError: () => void },
): Planner {
  let current: Worker | null = null;

  function stop() {
    current?.terminate();
    current = null;
  }

  return {
    stop,
    run(request) {
      stop();
      const worker = spawn();
      current = worker;
      worker.onmessage = ({ data }: MessageEvent<Plan>) => {
        if (worker !== current) return;
        stop();
        on.onPlan(data);
      };
      worker.onerror = () => {
        if (worker !== current) return;
        stop();
        on.onError();
      };
      worker.postMessage(request);
    },
  };
}

export function spawnPlanWorker(): Worker {
  return new Worker(new URL("./plan.worker.ts", import.meta.url), {
    type: "module",
  });
}
