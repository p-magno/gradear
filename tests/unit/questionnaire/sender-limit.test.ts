import { afterEach, beforeEach, expect, it, vi } from "vitest";

const minute = 60_000;
let limit: typeof import("../../../src/questionnaire/sender-limit");
const allowSender = (request: Request) =>
  limit.allowSender(request, "questionnaire");
const allowDeletion = (request: Request) =>
  limit.allowSender(request, "deletions");

function from(address?: string) {
  return new Request("https://example.org", {
    headers: address === undefined ? {} : { "x-forwarded-for": address },
  });
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  limit = await import("../../../src/questionnaire/sender-limit");
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("allows thirty submissions and refuses the next one", () => {
  for (let i = 0; i < 30; i += 1)
    expect(allowSender(from("192.0.2.1"))).toBe(true);
  expect(allowSender(from("192.0.2.1"))).toBe(false);
});

it("counts each connection apart", () => {
  for (let i = 0; i < 31; i += 1) allowSender(from("192.0.2.1"));
  expect(allowSender(from("192.0.2.2"))).toBe(true);
});

it("counts from the first submission, and refusals do not extend the wait", () => {
  for (let i = 0; i < 30; i += 1) allowSender(from("192.0.2.1"));
  vi.advanceTimersByTime(10 * minute - 1);
  expect(allowSender(from("192.0.2.1"))).toBe(false);
  vi.advanceTimersByTime(1);
  expect(allowSender(from("192.0.2.1"))).toBe(true);
});

it("forgets the sender when the window ends, without another request", () => {
  const remove = vi.spyOn(Map.prototype, "delete");
  const removed = () =>
    remove.mock.calls.filter(([key]) => String(key).length === 43);
  allowSender(from("192.0.2.1"));
  expect(removed()).toHaveLength(0);
  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersByTime(10 * minute);
  expect(removed()).toHaveLength(1);
  expect(vi.getTimerCount()).toBe(0);
});

it("starts over when the server was paused and the timer ran late", () => {
  for (let i = 0; i < 31; i += 1) allowSender(from("192.0.2.1"));
  vi.setSystemTime(Date.now() + 10 * minute);
  expect(vi.getTimerCount()).toBe(1);
  expect(allowSender(from("192.0.2.1"))).toBe(true);
  // The late timer of the old window must not erase the new one.
  vi.advanceTimersByTime(10 * minute - 1);
  for (let i = 0; i < 29; i += 1) allowSender(from("192.0.2.1"));
  expect(allowSender(from("192.0.2.1"))).toBe(false);
});

it("erases every expired code on the next submission after a pause", () => {
  const remove = vi.spyOn(Map.prototype, "delete");
  allowSender(from("192.0.2.1"));
  allowSender(from("192.0.2.2"));
  vi.setSystemTime(Date.now() + 10 * minute);
  remove.mockClear();
  allowSender(from("192.0.2.3"));
  expect(
    remove.mock.calls.filter(([key]) => String(key).length === 43),
  ).toHaveLength(2);
  expect(vi.getTimerCount()).toBe(1);
});

it("never keeps the address, only a code that changes with each start", async () => {
  const request = from("192.0.2.1");
  const set = vi.spyOn(Map.prototype, "set");
  // The fake clock uses a Map of its own, with numbers as keys.
  const kept = () =>
    set.mock.calls.filter(([key]) => typeof key === "string") as [
      string,
      object,
    ][];
  allowSender(request);
  expect(kept()).toHaveLength(1);
  const [[code, value]] = kept();
  expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(Object.keys(value)).toEqual(["count", "endsAt", "timer"]);
  vi.resetModules();
  const restarted = await import("../../../src/questionnaire/sender-limit");
  set.mockClear();
  restarted.allowSender(request, "questionnaire");
  expect(kept()).toHaveLength(1);
  expect(kept()[0][0]).not.toBe(code);
});

it("leaves a request without an address to the cap of the site", () => {
  for (let i = 0; i < 40; i += 1) expect(allowSender(from())).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it("allows twenty deletions in an hour, counted from the first one", () => {
  for (let i = 0; i < 20; i += 1)
    expect(allowDeletion(from("192.0.2.1"))).toBe(true);
  expect(allowDeletion(from("192.0.2.1"))).toBe(false);
  expect(allowDeletion(from("192.0.2.2"))).toBe(true);
  vi.advanceTimersByTime(60 * minute - 1);
  expect(allowDeletion(from("192.0.2.1"))).toBe(false);
  vi.advanceTimersByTime(1);
  expect(allowDeletion(from("192.0.2.1"))).toBe(true);
});

it("spends the answers and the deletions of a connection apart", () => {
  for (let i = 0; i < 31; i += 1) allowSender(from("192.0.2.1"));
  for (let i = 0; i < 20; i += 1)
    expect(allowDeletion(from("192.0.2.1"))).toBe(true);
  for (let i = 0; i < 21; i += 1) allowDeletion(from("192.0.2.2"));
  for (let i = 0; i < 30; i += 1)
    expect(allowSender(from("192.0.2.2"))).toBe(true);
});

it("keeps codes that do not tie the answers of an address to its deletions", () => {
  const request = from("192.0.2.1");
  const set = vi.spyOn(Map.prototype, "set");
  allowSender(request);
  allowDeletion(request);
  const codes = set.mock.calls
    .map(([key]) => key)
    .filter((key) => typeof key === "string");
  expect(codes).toHaveLength(2);
  for (const code of codes) expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(codes[0]).not.toBe(codes[1]);
});

it("forgets each count when its own window ends", () => {
  allowSender(from("192.0.2.1"));
  allowDeletion(from("192.0.2.1"));
  expect(vi.getTimerCount()).toBe(2);
  vi.advanceTimersByTime(10 * minute);
  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersByTime(50 * minute);
  expect(vi.getTimerCount()).toBe(0);
});
