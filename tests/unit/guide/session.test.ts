import { describe, expect, it } from "vitest";
import { FRESH, readSession } from "../../../src/app/guide/session";

describe("readSession", () => {
  const saved = (offer: string) =>
    JSON.stringify({ screen: "avoid", want: ["freeSaturday"], offer });
  it("brings the path back when the offer is the same", () => {
    const { session, changed } = readSession(saved("a"), "a");
    expect(session.screen).toBe("avoid");
    expect(changed).toBe(false);
  });
  it("drops what was saved for another offer and says so", () => {
    const { session, changed } = readSession(saved("a"), "b");
    expect(session).toEqual({ ...FRESH, offer: "b" });
    expect(changed).toBe(true);
  });
  it("starts fresh, without a warning, when nothing was saved", () => {
    expect(readSession(null, "b").changed).toBe(false);
  });
});
