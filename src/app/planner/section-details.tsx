import {
  type PassRates,
  describeCoursePassRate,
  describePassRate,
  readPassRates,
} from "../../adapters/unb/pass-rates";
import {
  type AspectId,
  ASPECT_IDS,
  type Opinion,
  type Review,
  type Reviews,
  STANCES,
  type Trait,
  type TraitId,
} from "../../adapters/unb/reviews";
import type { Section } from "../../engine/section";
import {
  describePeriod,
  describePlace,
  describeSeatsDay,
  describeTimes,
  listOf,
  personName,
  plural,
} from "../../text/format";

/** Below this, a single opinion moves the mean too much. */
const ENOUGH_REVIEWS = 5;
const NO_PASS_RATES = readPassRates(null);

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

function stars(teaching: number) {
  return `${(teaching * 5).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} de 5`;
}

/** Show the sample size of each field when it varies within a source. */
function describeByField(
  { source, latest, teaching, recommend, difficulty }: Review,
  counts: NonNullable<Review["counts"]>,
) {
  const behind = (field: keyof typeof counts) =>
    `(${plural(counts[field], "pessoa", "pessoas")}${counts[field] < ENOUGH_REVIEWS ? ", poucas" : ""})`;
  const told = [
    teaching !== null && `didática ${stars(teaching)} ${behind("teaching")}`,
    recommend !== null &&
      `${percent(recommend)} recomendam ${behind("recommend")}`,
    difficulty != null && `dificuldade ${behind("difficulty")}`,
  ].filter(Boolean);
  if (told.length === 0) return `${source}: ainda é pouco para dar nota`;
  const age = describeAge(latest).replace(",", " ·");
  return `${source}: ${told.join(", ")}${age}`;
}

/** Whether nothing the line tells has enough people behind it. */
function isUncertain({
  count,
  counts,
  teaching,
  recommend,
  difficulty,
}: Review) {
  if (!counts) return count < ENOUGH_REVIEWS;
  return !(
    (teaching !== null && counts.teaching >= ENOUGH_REVIEWS) ||
    (recommend !== null && counts.recommend >= ENOUGH_REVIEWS) ||
    (difficulty != null && counts.difficulty >= ENOUGH_REVIEWS)
  );
}

function describeReview(review: Review) {
  const { source, count, counts, teaching, recommend, latest } = review;
  if (counts) return describeByField(review, counts);
  const reviews = `${plural(count, "avaliação", "avaliações")}${describeAge(latest)}`;
  const told = [
    teaching !== null && `didática ${stars(teaching)}`,
    recommend !== null && `${percent(recommend)} recomendam`,
  ].filter(Boolean);
  if (told.length === 0) {
    return `${source}: ${reviews}. Ainda é pouco para dar nota`;
  }
  const few = count < ENOUGH_REVIEWS ? " (poucas)" : "";
  return `${source}: ${told.join(", ")} · ${reviews}${few}`;
}

const TRAIT_LABELS: Record<TraitId, string> = {
  fairExams: "Provas cobram o que foi dado",
  classEnd: "Término das aulas",
  attendance: "Dizem que cobra chamada",
  tutor: "Dizem que tem monitoria",
  material: "Dizem que o material basta",
  oldExams: "Falam de provas antigas",
  exerciseLists: "Falam de listas de exercícios",
  extraPoints: "Falam de ponto extra",
  project: "Falam de trabalho ou projeto",
  seminar: "Falam de seminário",
};

const ASPECT_LABELS: Record<AspectId, string> = {
  teaching: "Didática",
  grading: "Avaliação e menção",
  schedule: "Duração e horário",
  attendance: "Presença",
  workload: "Carga de trabalho",
  material: "Material e provas antigas",
  tutor: "Monitoria",
  conduct: "Conduta",
  recommendation: "Recomendação",
  general: "Geral",
};

const ASPECT_TRAITS: Partial<Record<AspectId, readonly TraitId[]>> = {
  grading: ["fairExams", "extraPoints"],
  schedule: ["classEnd"],
  attendance: ["attendance"],
  workload: ["exerciseLists", "project", "seminar"],
  material: ["material", "oldExams"],
  tutor: ["tutor"],
};

function describeTrait(id: TraitId, value: Trait) {
  if ("of" in value) return `${value.yes} de ${value.of}`;
  if ("onTime" in value)
    return `${value.onTime} no horário · ${value.early} antes · ${value.late} depois`;
  const middle = id === "attendance" ? "às vezes" : "em parte";
  return `${value.yes} sim · ${value.partly} ${middle} · ${value.no} não`;
}

/** What each source counts of one aspect. */
function counted(aspect: AspectId, known: readonly Review[]) {
  const traits = (ASPECT_TRAITS[aspect] ?? []).flatMap((id) => {
    const told = known.flatMap(({ source, traits }) => {
      const value = traits?.[id];
      return value ? [{ source, value }] : [];
    });
    return told.map(({ source, value }) => ({
      key: `${id}|${source}`,
      label:
        id === "attendance" && "partly" in value
          ? "Faz chamada"
          : TRAIT_LABELS[id],
      value: `${describeTrait(id, value)}${told.length > 1 ? ` · ${source}` : ""}`,
    }));
  });
  const rating = known.flatMap(({ source, teaching, recommend }) => {
    const value =
      aspect === "teaching" && teaching !== null
        ? stars(teaching)
        : aspect === "recommendation" && recommend !== null
          ? `${percent(recommend)} recomendam`
          : null;
    return value ? [{ key: source, label: `${source}:`, value }] : [];
  });
  return { traits, rating };
}

/** "2026-03" as "mar/2026". */
function shortMonth(latest: string) {
  const [year, month] = latest.split("-");
  return `${MONTHS[Number(month) - 1]?.slice(0, 3)}/${year}`;
}

/** The sentences of a professor by aspect, each beside what the sources count of it. */
function ByAspect({
  opinions,
  known,
}: {
  opinions: readonly Opinion[];
  known: readonly Review[];
}) {
  const groups = ASPECT_IDS.flatMap((aspect) => {
    // Who disagrees stays together: one line for each side, the one more people back first.
    const said = opinions
      .filter((opinion) => opinion.aspect === aspect)
      .sort(
        (a, b) =>
          b.count - a.count ||
          STANCES.indexOf(a.stance) - STANCES.indexOf(b.stance),
      );
    const { traits, rating } = counted(aspect, known);
    // A rating alone is already in the line of its source.
    const figures = said.length > 0 ? [...rating, ...traits] : traits;
    return said.length + figures.length > 0 ? [{ aspect, said, figures }] : [];
  });
  return (
    groups.length > 0 && (
      <ul
        aria-label="Avaliação por aspecto"
        className="my-1 space-y-2 border-l-2 border-accent pl-2 wrap-anywhere"
      >
        {groups.map(({ aspect, said, figures }) => (
          <li key={aspect}>
            <p className="font-medium">{ASPECT_LABELS[aspect]}</p>
            {figures.length > 0 && (
              <ul className="my-1 flex flex-wrap gap-1.5 text-xs">
                {figures.map(({ key, label, value }) => (
                  <li key={key} className="rounded-control bg-tint px-2 py-1">
                    {label}{" "}
                    <span className="text-ink-muted tabular-nums">{value}</span>
                  </li>
                ))}
              </ul>
            )}
            {said.map(({ stance, text, count, latest }, index) => (
              <p key={`${aspect}|${stance}|${text}|${index}`}>
                {plural(count, "pessoa", "pessoas")}: {text}{" "}
                <span className="text-ink-muted">
                  · até {shortMonth(latest)}
                </span>
              </p>
            ))}
          </li>
        ))}
      </ul>
    )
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
  passRates = NO_PASS_RATES,
  reviewsPublished = true,
  pinned,
  onPin,
  twins = () => [],
  onSwap,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  reviews: Reviews;
  passRates?: PassRates;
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
        {picks.map((section) => {
          const coursePassRate = reviewsPublished
            ? passRates.ofCourse(section.course)
            : undefined;
          return (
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
                  ` · ${Math.max(0, section.seats.offered - section.seats.taken)} de ${section.seats.offered} vagas livres${describeSeatsDay(section.seats.at)}`}
                {section.period && ` · ${describePeriod(section.period)}`}
                {section.seats &&
                  section.campus !== "gama" &&
                  ". Pode haver vagas reservadas: confira no SIGAA"}
              </p>
              {coursePassRate && (
                <p className="text-xs text-ink-muted tabular-nums">
                  {describeCoursePassRate(coursePassRate)}
                </p>
              )}
              {section.professors.length === 0 && (
                <p className="text-sm text-ink-muted">Docente a definir</p>
              )}
              {section.professors.map((professor) => {
                const opinions = reviewsPublished
                  ? reviews.opinions(section.course, professor)
                  : [];
                const known = reviews.of(section.course, professor);
                // A row may tell only the routine of the course, with nobody behind a rating.
                const rated = known.filter(({ count }) => count > 0);
                const passRate = reviewsPublished
                  ? passRates.of(section.course, professor)
                  : undefined;
                return (
                  <div key={professor} className="mt-1 text-sm">
                    <span className="font-medium">{personName(professor)}</span>
                    {reviewsPublished &&
                      rated.length === 0 &&
                      opinions.length === 0 && (
                        <span className="text-ink-muted">
                          {" · "}
                          {describeElsewhere(reviews.ratings.get(professor))}
                        </span>
                      )}
                    {passRate && (
                      <p className="text-xs text-ink-muted tabular-nums">
                        {describePassRate(passRate)}
                      </p>
                    )}
                    {rated.map((review) => (
                      <p
                        key={review.source}
                        className={
                          isUncertain(review)
                            ? "border-l-2 border-dashed border-line-strong pl-2 text-ink-muted"
                            : "border-l-2 border-accent pl-2"
                        }
                      >
                        {describeReview(review)}
                      </p>
                    ))}
                    <ByAspect opinions={opinions} known={known} />
                    {opinions.length > 0 && (
                      <p className="text-xs text-ink-muted">
                        As opiniões foram reescritas por IA para tornar os
                        relatos impessoais.
                      </p>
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
          );
        })}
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
