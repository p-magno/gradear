// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadCurricula } from "../../../../src/app/planner/use-curricula";
import { usePlan } from "../../../../src/app/planner/use-plan";
import { useTerm } from "../../../../src/app/planner/use-term";
import type { Plan, PlanRequest } from "../../../../src/planner/plan";
import { NO_CONTEXT } from "../../../../src/criteria/criteria";
import { weightsFromPoints } from "../../../../src/scoring/weights";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
const curricula = readdirSync("data/sample/curriculum").map((name) =>
  sampleOf(`curriculum/${name.replace(".json", "")}`),
);

function serve(body: unknown, ok = true) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok, json: async () => body }),
  );
}

describe("loading the curricula", () => {
  it("says whether they are invented", async () => {
    for (const sample of [true, false]) {
      serve({ sample, curricula });
      expect(await loadCurricula()).toMatchObject({ status: "ready", sample });
    }
  });
  it("says they are missing when the file is empty, absent or unreachable", async () => {
    const missing = { status: "missing" };
    serve({ curricula: [] });
    expect(await loadCurricula()).toEqual(missing);
    serve({ curricula }, false);
    expect(await loadCurricula()).toEqual(missing);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await loadCurricula()).toEqual(missing);
  });
});

describe("loading the term", () => {
  it("fails when the server refuses, whatever came in the body", async () => {
    serve({ sample: true, offering: sampleOf("offering") }, false);
    const { result } = renderHook(() => useTerm());
    await waitFor(() => expect(result.current).toEqual({ status: "failed" }));
  });
});

const request: PlanRequest = {
  candidates: [],
  credits: { min: 0, max: 24 },
  required: [],
  keep: 1,
  weights: weightsFromPoints({}),
  context: NO_CONTEXT,
};

function fakeWorkers() {
  const workers: {
    onmessage: ((event: { data: Plan }) => void) | null;
    onerror: (() => void) | null;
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

const found: Plan = { schedules: [], found: 7, complete: true, drops: [] };

function search() {
  const { workers, spawn } = fakeWorkers();
  const hook = renderHook(
    ({ asked }: { asked: PlanRequest | null }) => usePlan(asked, spawn),
    { initialProps: { asked: request as PlanRequest | null } },
  );
  return { workers, ...hook };
}

describe("the search for schedules", () => {
  it("is searching, with nothing yet, until the plan arrives", () => {
    const { workers, result } = search();
    expect(result.current).toEqual({
      plan: null,
      searching: true,
      failed: false,
    });
    expect(workers[0].postMessage).toHaveBeenCalledExactlyOnceWith(request);
    act(() => workers[0].onmessage?.({ data: found }));
    expect(result.current).toEqual({
      plan: found,
      searching: false,
      failed: false,
    });
  });
  it("shows nothing once there is nothing to search", () => {
    const { workers, result, rerender } = search();
    act(() => workers[0].onmessage?.({ data: found }));
    rerender({ asked: null });
    expect(result.current).toEqual({
      plan: null,
      searching: false,
      failed: false,
    });
  });
  it("does not carry a failure over to the next request", () => {
    const { workers, result, rerender } = search();
    act(() => workers[0].onerror?.());
    expect(result.current).toMatchObject({ failed: true, searching: false });
    rerender({ asked: { ...request } });
    expect(result.current).toMatchObject({ failed: false, searching: true });
  });
  it("ends the worker when the request changes and when the screen leaves", () => {
    const { workers, rerender, unmount } = search();
    rerender({ asked: { ...request } });
    expect(workers[0].terminate).toHaveBeenCalled();
    unmount();
    expect(workers[1].terminate).toHaveBeenCalled();
  });
});
