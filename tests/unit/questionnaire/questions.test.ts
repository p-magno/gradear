import { expect, it } from "vitest";
import {
  QUESTIONS,
  validateAnswers,
  validateComment,
} from "../../../src/questionnaire/questions";

const answers = {
  teaching: 4,
  recommend: "yes",
  passEase: "medium",
  ssEase: "hard",
  fairExams: "partly",
  classEnd: "early",
  attendance: "sometimes",
  studyHours: "2to5",
  materialEnough: "no",
  tutor: "yes",
};

it("asks ten questions in order and accepts a complete response", () => {
  expect(QUESTIONS.map((q) => q.id)).toEqual(Object.keys(answers));
  expect(validateAnswers(answers)).toEqual(answers);
});
it("requires exactly the question ids", () => {
  const missing: Partial<typeof answers> = { ...answers };
  delete missing.tutor;
  expect(validateAnswers(missing)).toBeNull();
  expect(validateAnswers({ ...answers, extra: true })).toBeNull();
  expect(validateAnswers({ ...missing, extra: true })).toBeNull();
});
it.each([
  null,
  [],
  42,
  "yes",
  { ...answers, passEase: "yes" },
  ...[0, 6, 3.5, "3"].map((teaching) => ({ ...answers, teaching })),
])("rejects invalid answers %j", (input) => {
  expect(validateAnswers(input)).toBeNull();
});
it("trims optional comments and enforces the character limit", () => {
  for (const input of [undefined, "", "   "])
    expect(validateComment(input)).toBeUndefined();
  expect(validateComment(" test ")).toBe("test");
  expect(validateComment("x".repeat(1000))).toBe("x".repeat(1000));
  for (const input of [null, 3, "x".repeat(1001)])
    expect(validateComment(input)).toBeNull();
});
