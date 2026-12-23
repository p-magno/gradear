import { useState } from "react";
import type { PassRates } from "../../adapters/unb/pass-rates";
import { AVALIAUNB, type Reviews } from "../../adapters/unb/reviews";
import type { Section } from "../../engine/section";
import { listOf, personName, plural } from "../../text/format";
import { Dialog } from "../dialog";
import { OpinionSources, ProfessorReviews } from "./professor-reviews";
import {
  clearHabits,
  describeSummary,
  glance,
  outOfFive,
  summaryOf,
} from "./summary";

/** The sentences come as the students wrote them: a card starts them with a capital. */
const sentence = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1).replace(/\.$/, "");

/** First and last name: enough to know who it is on a card. */
function shortName(professor: string) {
  const words = personName(professor).split(" ");
  return words.length > 2 ? `${words[0]} ${words.at(-1)}` : words.join(" ");
}

/**
 * What students say of the Professors of a week, where the week is judged (ADR 0043): the comments
 * are on the card, the Section that changed since the last card comes first, and who has no opinion
 * yet takes one line, never a mark against the week.
 */
export function WeekNotes({
  picks,
  names,
  colorOf,
  changed = [],
  reviews,
  passRates,
  published,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  colorOf: (course: string) => string;
  /** Codes of the courses with another Section than in the card before. */
  changed?: readonly string[];
  reviews: Reviews;
  passRates?: PassRates;
  published: boolean;
}) {
  const [asked, ask] = useState<{ course: string; professor: string } | null>(
    null,
  );
  // With the ratings kept off the site there is nothing to say (ADR 0028).
  if (!published) return null;
  const nameOf = (course: string) => names.get(course) ?? course;
  const all = picks.flatMap(({ course, professors }) =>
    professors.map((professor) => {
      const known = reviews.of(course, professor);
      const opinions = reviews.opinions(course, professor);
      return {
        course,
        professor,
        /** Even with no rating, somebody may have told what the classes are like. */
        known: known.length > 0,
        opinions,
        said: glance(opinions),
        habits: clearHabits(known).slice(0, 3),
        summary: summaryOf(known),
        elsewhere: reviews.ratings.get(professor),
        fresh: changed.includes(course),
      };
    }),
  );
  const told = all
    .filter(
      ({ known, opinions, elsewhere }) =>
        known || opinions.length > 0 || elsewhere,
    )
    .sort(
      (a, b) =>
        Number(b.fresh) - Number(a.fresh) ||
        Number(b.said.length > 0) - Number(a.said.length > 0),
    );
  const silent = [
    ...new Set(
      all
        .filter((one) => !told.includes(one))
        .map(({ professor }) => shortName(professor)),
    ),
  ];
  const open = picks.filter(({ professors }) => professors.length === 0);
  return (
    <section aria-label="O que dizem dos docentes" className="space-y-1.5">
      <h3 className="text-sm font-bold">O que dizem dos docentes</h3>
      {told.length > 0 && (
        <ul className="grid gap-1.5">
          {told.map(
            ({
              course,
              professor,
              opinions,
              said,
              habits,
              summary,
              elsewhere,
              fresh,
            }) => (
              <li key={`${course}|${professor}`}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => ask({ course, professor })}
                  className="block min-h-11 w-full rounded-control border border-line border-l-4 px-3 py-1.5 text-left text-sm hover:bg-tint"
                  style={{ borderLeftColor: colorOf(course) }}
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span>
                      <b className="font-semibold">{shortName(professor)}</b>{" "}
                      <span className="text-xs text-ink-muted">
                        {nameOf(course)}
                        {fresh && " · turma nova"}
                      </span>
                    </span>
                    {summary.teaching !== null && (
                      <b className="text-xs whitespace-nowrap text-accent tabular-nums">
                        didática {outOfFive(summary.teaching)}
                      </b>
                    )}
                  </span>
                  {said.map(({ text, stance, source }) => (
                    <span
                      key={`${stance}|${text}`}
                      className="mt-0.5 block leading-snug"
                    >
                      “{sentence(text)}”
                      {source && (
                        <span className="text-xs text-ink-muted">
                          {" "}
                          {AVALIAUNB}
                        </span>
                      )}
                    </span>
                  ))}
                  <span className="mt-0.5 block text-xs text-ink-muted tabular-nums">
                    {[
                      ...habits,
                      summary.people > 0
                        ? describeSummary(summary)
                        : said.length === 0 &&
                          elsewhere &&
                          `nota ${Math.round(elsewhere.value * 100)}% em outras disciplinas`,
                      opinions.length > said.length &&
                        `mais ${plural(opinions.length - said.length, "comentário", "comentários")}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      {(silent.length > 0 || open.length > 0) && (
        <p className="text-xs text-ink-muted">
          {silent.length > 0 && `Ainda sem avaliação: ${listOf(silent)}. `}
          {open.length > 0 &&
            `Docente a definir: ${listOf(open.map(({ course }) => nameOf(course)))}.`}
        </p>
      )}
      {asked && (
        <Dialog title={nameOf(asked.course)} onClose={() => ask(null)}>
          <ProfessorReviews
            course={asked.course}
            professor={asked.professor}
            reviews={reviews}
            passRates={passRates}
            published={published}
          />
          <div className="mt-3 border-t border-line pt-2">
            <OpinionSources
              opinions={reviews.opinions(asked.course, asked.professor)}
            />
          </div>
        </Dialog>
      )}
    </section>
  );
}

/** How many Professors of a week have something told, there or in another course. */
export function countTold(
  picks: readonly Section[],
  reviews: Pick<Reviews, "of" | "opinions" | "ratings">,
): number {
  return new Set(
    picks.flatMap(({ course, professors }) =>
      professors.filter(
        (name) =>
          reviews.ratings.has(name) ||
          reviews.of(course, name).length > 0 ||
          reviews.opinions(course, name).length > 0,
      ),
    ),
  ).size;
}
