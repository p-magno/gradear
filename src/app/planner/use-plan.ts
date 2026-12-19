import { useEffect, useState } from "react";
import type { Plan, PlanRequest } from "../../planner/plan";
import { createPlanner, spawnPlanWorker } from "../../planner/planner";

export interface Search {
  /** The last plan that arrived; it stays on screen while a new one is searched. */
  readonly plan: Plan | null;
  readonly searching: boolean;
  readonly failed: boolean;
}

interface Outcome {
  readonly request: PlanRequest | null;
  readonly plan: Plan | null;
  readonly failed: boolean;
}

/** `request` must keep its identity while nothing changes: a new object is a new search. */
export function usePlan(
  request: PlanRequest | null,
  spawn: () => Worker = spawnPlanWorker,
): Search {
  const [last, setLast] = useState<Outcome>({
    request: null,
    plan: null,
    failed: false,
  });

  useEffect(() => {
    if (!request) return;
    const planner = createPlanner(spawn, {
      onPlan: (plan) => setLast({ request, plan, failed: false }),
      onError: () => setLast({ request, plan: null, failed: true }),
    });
    planner.run(request);
    return () => planner.stop();
  }, [request, spawn]);

  if (!request) return { plan: null, searching: false, failed: false };
  return {
    plan: last.plan,
    searching: last.request !== request,
    failed: last.failed && last.request === request,
  };
}
