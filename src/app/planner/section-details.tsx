import type { Review, Reviews } from "../../adapters/unb/reviews";
import type { Section } from "../../engine/section";
import { describePlace, describeTimes, personName, plural } from "./format";

/** Below this, a single opinion moves the mean too much. */
const ENOUGH_REVIEWS = 5;

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function describeReview({ source, count, teaching, recommend }: Review) {
  const reviews = plural(count, "avaliação", "avaliações");
  if (teaching === null || recommend === null) {
    return `${source}: ${reviews}, poucas para dar nota`;
  }
  const stars = (teaching * 5).toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  });
  const few = count < ENOUGH_REVIEWS ? " (poucas)" : "";
  return `${source}: didática ${stars} de 5, ${percent(recommend)} recomendam · ${reviews}${few}`;
}

/** Each Section with its Professors and what each source says, side by side (ADR 0010). */
export function SectionDetails({
  picks,
  names,
  reviews,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  reviews: Reviews;
}) {
  return (
    <div>
      <h3 className="font-semibold">Turmas e docentes</h3>
      <ul className="divide-y divide-line">
        {picks.map((section) => (
          <li key={section.course} className="py-3">
            <p>
              <span className="font-medium">
                {names.get(section.course) ?? section.course}
              </span>{" "}
              <span className="font-mono text-xs text-ink-muted">
                {section.course} T{section.id}
              </span>
            </p>
            <p className="text-sm text-ink-muted">
              {describeTimes(section)} · {describePlace(section)}
              {section.seats &&
                ` · ${section.seats.offered - section.seats.taken} de ${section.seats.offered} vagas livres`}
            </p>
            {section.professors.length === 0 && (
              <p className="text-sm text-ink-muted">Docente a definir</p>
            )}
            {section.professors.map((professor) => {
              const known = reviews.of(section.course, professor);
              return (
                <div key={professor} className="mt-1 text-sm">
                  <span className="font-medium">{personName(professor)}</span>
                  {known.length === 0 && (
                    <span className="text-ink-muted"> · sem avaliações</span>
                  )}
                  {known.map((review) => (
                    <p
                      key={review.source}
                      className={
                        review.count < ENOUGH_REVIEWS
                          ? "border-l-2 border-dashed border-line-strong pl-2 text-ink-muted"
                          : "border-l-2 border-accent pl-2"
                      }
                    >
                      {describeReview(review)}
                    </p>
                  ))}
                </div>
              );
            })}
          </li>
        ))}
      </ul>
    </div>
  );
}
