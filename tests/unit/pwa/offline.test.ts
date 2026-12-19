import { describe, expect, it } from "vitest";
import { offlineNotice } from "../../../src/pwa/offline";

describe("offlineNotice", () => {
  it("names the collection date the way a Brazilian reads it", () => {
    expect(offlineNotice("2026-12-19")).toBe(
      "Sem internet: usando as turmas de 19/12/2026",
    );
    expect(offlineNotice("2027-01-05")).toBe(
      "Sem internet: usando as turmas de 05/01/2027",
    );
  });

  it("does not invent a date when the value is not one", () => {
    expect(offlineNotice("ontem")).toBe(
      "Sem internet: usando as últimas turmas salvas",
    );
  });
});
