import { describe, expect, it, vi } from "vitest";
import type { Plan } from "../../../src/planner/plan";
import { createPlanner } from "../../../src/planner/planner";
import { request } from "./plan.test";

const result: Plan = {
  schedules: [],
  found: 7,
  complete: true,
  drops: [],
};

function fakeWorkers() {
  const workers: {
    onmessage: ((event: { data: Plan }) => void) | null;
    onerror: ((event: { message: string }) => void) | null;
    postMessage: ReturnType<typeof vi.fn>;
    terminate: ReturnType<typeof vi.fn>;
  }[] = [];
  const spawn = () => {
    const worker = {
      onmessage: null,
      onerror: null,
      postMessage: vi.fn(),
      terminate: vi.fn(),
    };
    workers.push(worker);
    return worker as unknown as Worker;
  };
  return { workers, spawn };
}

describe("createPlanner", () => {
  it("sends the request and reports the plan", () => {
    const { workers, spawn } = fakeWorkers();
    const onPlan = vi.fn();
    createPlanner(spawn, { onPlan, onError: vi.fn() }).run(request);
    expect(workers[0].postMessage).toHaveBeenCalledWith(request);
    workers[0].onmessage?.({ data: result });
    expect(onPlan).toHaveBeenCalledWith(result);
    expect(workers[0].terminate).toHaveBeenCalled();
  });
  it("cancels the search in progress when a new one starts", () => {
    const { workers, spawn } = fakeWorkers();
    const onPlan = vi.fn();
    const planner = createPlanner(spawn, { onPlan, onError: vi.fn() });
    planner.run(request);
    planner.run(request);
    expect(workers).toHaveLength(2);
    expect(workers[0].terminate).toHaveBeenCalled();
    expect(workers[1].terminate).not.toHaveBeenCalled();
    workers[0].onmessage?.({ data: result });
    expect(onPlan).not.toHaveBeenCalled();
  });
  it("cancels on demand, and stopping twice is harmless", () => {
    const { workers, spawn } = fakeWorkers();
    const planner = createPlanner(spawn, { onPlan: vi.fn(), onError: vi.fn() });
    planner.run(request);
    planner.stop();
    planner.stop();
    expect(workers[0].terminate).toHaveBeenCalledTimes(1);
  });
  it("ignores a late failure of a search already replaced", () => {
    const { workers, spawn } = fakeWorkers();
    const onError = vi.fn();
    const planner = createPlanner(spawn, { onPlan: vi.fn(), onError });
    planner.run(request);
    planner.run(request);
    workers[0].onerror?.({ message: "too late" });
    expect(onError).not.toHaveBeenCalled();
    expect(workers[1].terminate).not.toHaveBeenCalled();
  });
  it("reports a failure inside the worker", () => {
    const { workers, spawn } = fakeWorkers();
    const onError = vi.fn();
    createPlanner(spawn, { onPlan: vi.fn(), onError }).run(request);
    workers[0].onerror?.({ message: "Each course must appear only once" });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(workers[0].terminate).toHaveBeenCalled();
  });
});
