import {
  type Review,
  type Reviews,
  type TraitId,
  type Traits,
  TRAIT_IDS,
} from "../../adapters/unb/reviews";
import type { Section } from "../../engine/section";
import {
  describePeriod,
  describePlace,
  describeTimes,
  listOf,
  personName,
  plural,
} from "../../text/format";

/** Below this, a single opinion moves the mean too much. */
const ENOUGH_REVIEWS = 5;

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2026-03" as ", a última de março de 2026": an old opinion has to look old. */
function describeAge(latest?: string) {
  const [, year, month] = /^(\d{4})-(\d{2})$/.exec(latest ?? "") ?? [];
  const name = MONTHS[Number(month) - 1];
  return name ? `, a última de ${name} de ${year}` : "";
}

function describeReview({
  source,
  count,
  teaching,
  recommend,
  latest,
}: Review) {
  const reviews = `${plural(count, "avaliação", "avaliações")}${describeAge(latest)}`;
  if (teaching === null || recommend === null) {
    return `${source}: ${reviews}. Ainda é pouco para dar nota`;
  }
  const stars = (teaching * 5).toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  });
  const few = count < ENOUGH_REVIEWS ? " (poucas)" : "";
  return `${source}: didática ${stars} de 5, ${percent(recommend)} recomendam · ${reviews}${few}`;
}

const TRAIT_LABELS: Record<TraitId, string> = {
  attendance: "Dizem que cobra chamada",
  tutor: "Dizem que tem monitoria",
  material: "Dizem que o material basta",
  oldExams: "Falam de provas antigas",
  exerciseLists: "Falam de listas de exercícios",
  extraPoints: "Falam de ponto extra",
  project: "Falam de trabalho ou projeto",
  seminar: "Falam de seminário",
};

/** What the answers tell of the routine of the course, each with how many say it. */
function HowItIsRun({ traits }: { traits: Traits }) {
  return (
    <ul
      aria-label="Como é a disciplina"
      className="my-1 flex flex-wrap gap-1.5 pl-2 text-xs"
    >
      {TRAIT_IDS.map((id) => {
        const told = traits[id];
        return (
          told && (
            <li key={id} className="rounded-control bg-tint px-2 py-1">
              {TRAIT_LABELS[id]}{" "}
              <span className="text-ink-muted tabular-nums">
                {told.yes} de {told.of}
              </span>
            </li>
          )
        );
      })}
    </ul>
  );
}

/** The score also uses what the professor got in other courses, so the screen says it. */
function describeElsewhere(rating?: { value: number; reviews: number }) {
  if (!rating) return "sem avaliações";
  const reviews = plural(rating.reviews, "avaliação", "avaliações");
  return `sem avaliações nesta disciplina; em outras, nota ${percent(rating.value)} (${reviews})`;
}

/** Each Section with its Professors and what each source says, side by side (ADR 0010). */
export function SectionDetails({
  picks,
  names,
  reviews,
  reviewsPublished = true,
  pinned,
  onPin,
  twins = () => [],
  onSwap,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  reviews: Reviews;
  reviewsPublished?: boolean;
  pinned: Readonly<Record<string, string>>;
  onPin: (course: string, id: string) => void;
  /** The other Sections of the Course at the same times: the search shows only one of them. */
  twins?: (section: Section) => readonly Section[];
  onSwap?: (section: Section, twin: Section) => void;
}) {
  return (
    <div>
      <h3 className="font-semibold">Turmas e docentes</h3>
      <ul className="divide-y divide-line">
        {picks.map((section) => (
          <li key={section.course} className="py-3">
            <button
              type="button"
              aria-pressed={pinned[section.course] === section.id}
              aria-label={`Fixar ${names.get(section.course) ?? section.course} turma ${section.id}`}
              onClick={() => onPin(section.course, section.id)}
              className={`float-right ml-2 min-h-11 rounded-control border px-3 text-sm md:min-h-9 ${pinned[section.course] === section.id ? "border-accent bg-accent-soft font-medium" : "border-line-strong"}`}
            >
              {pinned[section.course] === section.id ? "✓ Fixada" : "Fixar"}
            </button>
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
              {section.period && ` · ${describePeriod(section.period)}`}
              {section.seats &&
                section.campus !== "gama" &&
                ". Pode haver vagas reservadas: confira no SIGAA"}
            </p>
            {section.professors.length === 0 && (
              <p className="text-sm text-ink-muted">Docente a definir</p>
            )}
            {section.professors.map((professor) => {
              const opinions = reviewsPublished
                ? reviews.opinions(section.course, professor)
                : [];
              const known = reviews.of(section.course, professor);
              return (
                <div key={professor} className="mt-1 text-sm">
                  <span className="font-medium">{personName(professor)}</span>
                  {reviewsPublished &&
                    known.length === 0 &&
                    opinions.length === 0 && (
                      <span className="text-ink-muted">
                        {" · "}
                        {describeElsewhere(reviews.ratings.get(professor))}
                      </span>
                    )}
                  {known.map((review) => (
                    <div key={review.source}>
                      <p
                        className={
                          review.count < ENOUGH_REVIEWS
                            ? "border-l-2 border-dashed border-line-strong pl-2 text-ink-muted"
                            : "border-l-2 border-accent pl-2"
                        }
                      >
                        {describeReview(review)}
                      </p>
                      {review.traits && <HowItIsRun traits={review.traits} />}
                    </div>
                  ))}
                  {opinions.length > 0 && (
                    <div className="border-l-2 border-accent pl-2 wrap-anywhere">
                      {opinions.map(({ text, count }) => (
                        <p key={text}>
                          {text} ·{" "}
                          {count === 1
                            ? "Relato individual"
                            : `${count} respostas`}
                        </p>
                      ))}
                      <p className="text-xs text-ink-muted">
                        As opiniões foram reescritas por IA para tornar os
                        relatos impessoais.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
            {twins(section).length > 0 && (
              <div className="mt-2 text-sm">
                <p className="text-ink-muted">No mesmo horário:</p>
                <ul className="mt-1 flex flex-wrap gap-2">
                  {twins(section).map((twin) => (
                    <li key={twin.id}>
                      <button
                        type="button"
                        onClick={() => onSwap?.(section, twin)}
                        className="min-h-11 rounded-control border border-line-strong px-3 text-left md:min-h-9"
                      >
                        Trocar pela turma {twin.id}
                        {twin.professors.length > 0 &&
                          ` · ${listOf(twin.professors.map(personName))}`}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>
      {reviewsPublished && (
        <p className="rounded-card bg-tint p-3 text-sm">
          Já fez alguma destas disciplinas?{" "}
          <a
            href="https://undb.app.br"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-accent underline"
          >
            Avalie no UnDb
          </a>
          . O Gradear usa as notas de lá, e a sua ajuda quem vai se matricular.
        </p>
      )}
    </div>
  );
}
