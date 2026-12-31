import { act, screen } from "@testing-library/react";
import { vi } from "vitest";
import { travelMinutes } from "../../src/adapters/unb/campus";
import { Planner } from "../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../src/planner/plan";
import { renderPlanner } from "./render-planner";

export interface Offered {
  readonly code: string;
  readonly name: string;
  readonly hours: number;
  readonly sections: readonly {
    readonly meetingTimes: string;
    readonly campus: string;
  }[];
}
/** An invented course: "24M12@darcy-ribeiro" for each section, at Gama when it names no campus. */
export function course(
  code: string,
  name: string,
  times: readonly string[],
  hours = 60,
): Offered {
  return {
    code,
    name,
    hours,
    sections: times.map((text, i) => {
      const [meetingTimes, campus = "gama"] = text.split("@");
      return {
        id: `0${i + 1}`,
        professors: [],
        meetingTimes,
        campus,
        room: null,
        seats: null,
      };
    }),
  };
}

/** When to say that the time of the search ended. */
export type Clock = (request: PlanRequest) => () => boolean;
export const always: Clock = () => () => true;

/** The search on the same thread; the clock cuts it like the one of the real worker. */
export const spawnWith = (clock?: Clock) => () => {
  const worker = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    terminate: () => undefined,
    postMessage: (request: PlanRequest) =>
      queueMicrotask(() =>
        worker.onmessage?.({
          data: plan(request, travelMinutes, clock?.(request)),
        }),
      ),
  };
  return worker as unknown as Worker;
};

/** The planner with these courses on offer and this address. */
export async function open(
  courses: readonly Offered[],
  hash: string,
  clock?: Clock,
) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        sample: true,
        reviews: [],
        offering: {
          schemaVersion: 1,
          university: "unb",
          term: "2027.1",
          collectedAt: "2026-12-21",
          courses,
        },
      }),
    }),
  );
  window.history.replaceState(null, "", `/#${hash}`);
  renderPlanner(<Planner spawn={spawnWith(clock)} />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
}
