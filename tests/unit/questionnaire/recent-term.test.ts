import { describe, expect, it } from "vitest";
import { isRecent } from "../../../src/questionnaire/eligible";

describe("a term as the transcript writes it", () => {
  const today = new Date("2027-03-01T12:00:00Z");

  it("is not recent with something before or after it", () => {
    expect(isRecent("2026.2", today)).toBe(true);
    expect(isRecent("2026.2.9", today)).toBe(false);
    expect(isRecent("02026.2", today)).toBe(false);
  });
});
