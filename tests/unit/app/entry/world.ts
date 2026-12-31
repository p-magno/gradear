import { readFileSync, readdirSync } from "node:fs";
import { vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { readCatalog } from "../../../../src/adapters/unb/catalog";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

/** The sample term and curricula, shared by the screens of the degree. */
export const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
export const FCTE = "FACULDADE DE CIÊNCIAS E TECNOLOGIAS EM ENGENHARIA";
// Only the FCTE is in the offering, as in the real data: the other units are not loaded yet.
export const rawOffering = sampleOf("offering");
export const withUnits = {
  ...rawOffering,
  courses: rawOffering.courses.map((course: object) => ({
    ...course,
    unit: FCTE,
  })),
};
export const offering = readOffering(withUnits);
export const term = {
  offering,
  catalog: readCatalog({ offering: withUnits }),
  reviews: readReviews([sampleOf("reviews-undb")]),
  reviewsPublished: true,
  sample: true,
};
const unitOf = (code: string) =>
  code.startsWith("MAT") ? "INSTITUTO DE MATEMÁTICA" : FCTE;
export const curricula = {
  sample: true,
  curricula: readdirSync("data/sample/curriculum").map((name) => {
    const file = JSON.parse(
      readFileSync(`data/sample/curriculum/${name}`, "utf8"),
    );
    return {
      ...file,
      courses: file.courses.map((course: { code: string }) => ({
        ...course,
        unit: unitOf(course.code),
      })),
    };
  }),
};

export function spawn(): Worker {
  const worker = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    terminate: () => undefined,
    postMessage: (request: PlanRequest) =>
      queueMicrotask(() =>
        worker.onmessage?.({ data: plan(request, travelMinutes) }),
      ),
  };
  return worker as unknown as Worker;
}

/** The sample with one more degree, whose versions only borrow the courses of the sample. */
export const withDegree = (degree: string, versions: [string, string][]) => ({
  ...curricula,
  curricula: [
    ...curricula.curricula,
    ...versions.map(([code, effectiveFrom]) => ({
      ...curricula.curricula[0],
      degree,
      code,
      effectiveFrom,
    })),
  ],
});

/** What the server answers to /data/curricula.json: the file, or not found. */
export function serve(
  answer: "file" | "missing" | "down",
  file: object = curricula,
) {
  const fetch = vi.fn(async () => {
    if (answer === "down") throw new TypeError("offline");
    return {
      ok: answer === "file",
      status: answer === "file" ? 200 : 404,
      json: async () => file,
    };
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
