import { useState } from "react";
import type { PassRates } from "../../adapters/unb/pass-rates";
import type { Reviews } from "../../adapters/unb/reviews";
import type { Section } from "../../engine/section";
import { personName } from "../../text/format";
import { Dialog } from "../dialog";
import { ProfessorReviews } from "../planner/section-details";
import { shortOpinion } from "./describe";

/**
 * The opinion where the decision is made: each Professor of the week, with the rating in short,
 * opens what every source says.
 */
export function TeacherOpinions({
  picks,
  names,
  reviews,
  passRates,
  published,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  reviews: Reviews;
  passRates?: PassRates;
  published: boolean;
}) {
  const [asked, ask] = useState<{ course: string; professor: string } | null>(
    null,
  );
  // With the ratings kept off the site there is nothing to open (ADR 0028).
  if (!published) return null;
  const nameOf = (course: string) => names.get(course) ?? course;
  return (
    <section aria-label="Opinião dos docentes" className="space-y-1.5">
      <h3 className="text-sm font-bold">Opinião dos docentes</h3>
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {picks.map((section) => (
          <li key={section.course} className="min-w-0">
            <p className="truncate text-xs text-ink-muted">
              {nameOf(section.course)} · turma {section.id}
            </p>
            {section.professors.length === 0 && (
              <p className="text-sm text-ink-muted">Docente a definir</p>
            )}
            {section.professors.map((professor) => (
              <button
                key={professor}
                type="button"
                aria-haspopup="dialog"
                onClick={() => ask({ course: section.course, professor })}
                className="mt-1 flex min-h-11 w-full flex-col justify-center rounded-control border border-line px-3 py-1 text-left text-sm hover:bg-tint"
              >
                <span className="font-semibold">{personName(professor)}</span>
                <span className="text-xs text-ink-muted tabular-nums">
                  {shortOpinion(reviews, section.course, professor)}
                </span>
              </button>
            ))}
          </li>
        ))}
      </ul>
      {asked && (
        <Dialog title={nameOf(asked.course)} onClose={() => ask(null)}>
          <ProfessorReviews
            course={asked.course}
            professor={asked.professor}
            reviews={reviews}
            passRates={passRates}
            published={published}
          />
        </Dialog>
      )}
    </section>
  );
}
