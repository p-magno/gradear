import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseTranscriptLines } from "../../src/adapters/unb/transcript";

describe("parseTranscriptLines properties", () => {
  it("never throws on a document with the transcript heading, and only returns well-formed codes", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 12 }), (lines) => {
        try {
          const result = parseTranscriptLines(["HISTÓRICO ESCOLAR", ...lines]);
          expect(Array.isArray(result.courses)).toBe(true);
          for (const course of result.courses) {
            expect(course.code).toMatch(/^[A-Z]{2,4}\d{3,4}[A-Z]?$/);
          }
        } catch (error) {
          expect.unreachable(String(error));
        }
      }),
    );
  });
});
