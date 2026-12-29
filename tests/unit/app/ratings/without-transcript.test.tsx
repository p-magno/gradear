// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readReviews } from "../../../../src/adapters/unb/reviews";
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
) {
  const reviews = readReviews([
    {
      schemaVersion: 1,
      source: "questionnaire",
      collectedAt: "2026-12-24",
      reviews: review
        ? [
            {
              course: "TST0001",
              professor: "ANA LIMA",
              recommend: review.teaching,
              difficulty: null,
              withoutTranscript,
              ...review,
            },
          ]
        : [],
    },
  ]);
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

it("does not invite while the ratings are kept off the site", () => {
  show(null, undefined, false);
  expect(link()).toBeNull();
});
