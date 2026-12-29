// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  type Opinion,
  readReviews,
} from "../../../../src/adapters/unb/reviews";
import { ProfessorReviews } from "../../../../src/app/ratings/professor-reviews";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", "1"));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function show(
  review: { count: number; teaching: number | null } | null,
  withoutTranscript?: number,
  published = true,
  { course = "TST0001", lines = [] as Opinion[] } = {},
) {
  const reviews = readReviews(
    [
      {
        schemaVersion: 1,
        source: "questionnaire",
        collectedAt: "2026-12-24",
        reviews: review
          ? [
              {
                course,
                professor: "ANA LIMA",
                recommend: review.teaching,
                difficulty: null,
                withoutTranscript,
                ...review,
              },
            ]
          : [],
      },
    ],
    lines,
  );
  render(
    <ProfessorReviews
      course="TST0001"
      professor="ANA LIMA"
      reviews={reviews}
      published={published}
    />,
  );
}
const link = () =>
  screen.queryByRole("link", { name: /(Avalie|a avaliar) Ana Lima/ });

it("tells how many of the answers came without a transcript", () => {
  show({ count: 6, teaching: 1 }, 2);
  expect(
    screen.getByText("100% recomendam · 6 avaliações · 2 sem histórico"),
  ).toBeTruthy();
});

it("says nothing about it when every answer had one", () => {
  show({ count: 6, teaching: 1 });
  expect(document.body.textContent).not.toMatch(/histórico/);
});

it("invites to rate only where there is no rating yet", () => {
  show(null);
  expect(link()?.getAttribute("href")).toMatch(/^\/avaliar#disciplina=TST0001/);
  cleanup();
  show({ count: 2, teaching: null });
  expect(link()).toBeTruthy();
  cleanup();
  show({ count: 6, teaching: 1 });
  expect(link()).toBeNull();
});

it("says that nobody rated only when nothing is known, in any course", () => {
  const nobody = () => screen.queryByText("Ninguém avaliou ainda.");
  show(null);
  expect(nobody()).toBeTruthy();
  expect(link()?.textContent).toMatch(/^Seja a primeira pessoa/);
  cleanup();
  show({ count: 2, teaching: null });
  expect(nobody()).toBeNull();
  expect(link()?.textContent).toMatch(/^Já teve aula\? Avalie/);
});

it.each([
  ["a rating", { count: 6, teaching: 1 }, []],
  [
    "a sentence",
    null,
    [
      {
        course: "TST0002",
        professor: "ANA LIMA",
        aspect: "teaching",
        stance: "positive",
        text: "Frase inventada.",
        count: 1,
        latest: "2026-12",
      },
    ],
  ],
] satisfies [string, Parameters<typeof show>[0], Opinion[]][])(
  "does not say that nobody rated when another course has %s",
  (_, review, lines) => {
    show(review, undefined, true, { course: "TST0002", lines });
    expect(screen.queryByText("Ninguém avaliou ainda.")).toBeNull();
    expect(link()?.textContent).toMatch(/^Já teve aula\? Avalie/);
  },
);

it("does not invite while the ratings are kept off the site", () => {
  show(null, undefined, false);
  expect(link()).toBeNull();
});
