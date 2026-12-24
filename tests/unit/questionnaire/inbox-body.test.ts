import { describe, expect, it } from "vitest";
import { readSubmission } from "../../../src/questionnaire/inbox";

const submit = (body: BodyInit) =>
  readSubmission(
    new Request("https://example.test/api", { method: "POST", body }),
  );
const statusOf = async (body: BodyInit) => {
  const result = await submit(body);
  expect(result).toBeInstanceOf(Response);
  return (result as Response).status;
};

describe("the body of a submission", () => {
  it.each(['"text"', "[1]", "null", "7"])(
    "is refused when it is not an object: %s",
    async (body) => {
      expect(await statusOf(body)).toBe(400);
    },
  );

  it("is refused when it is not valid UTF-8, instead of being patched", async () => {
    const bytes = new Uint8Array([
      ...new TextEncoder().encode('{"comment":"'),
      0xff,
      ...new TextEncoder().encode('"}'),
    ]);
    expect(await statusOf(bytes)).toBe(400);
  });
});
