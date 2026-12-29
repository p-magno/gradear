import Link from "next/link";
import {
  type PassRates,
  describePassRate,
  readPassRates,
} from "../../adapters/unb/pass-rates";
import {
  AVALIAUNB,
  AVALIAUNB_URL,
  type Opinion,
  type Reviews,
} from "../../adapters/unb/reviews";
import { personName, plural } from "../../text/format";
import { RateLink } from "../questionnaire/rate-link";
import {
  ASPECT_LABELS,
  type Summary,
  byWeight,
  describeSummary,
  habitsOf,
  outOfFive,
  summaryOf,
} from "./summary";

const NO_PASS_RATES = readPassRates(null);
/** How many sentences are read before asking for the rest. */
const FIRST = 4;
const MONTHS = "jan fev mar abr mai jun jul ago set out nov dez".split(" ");

/** "2026-03" as "mar/2026": an old opinion has to look old. Nothing for a date nobody can read. */
function shortMonth(latest: string | null): string | null {
  const [, year, month] = /^(\d{4})-(\d{2})$/.exec(latest ?? "") ?? [];
  const name = MONTHS[Number(month) - 1];
  return name ? `${name}/${year}` : null;
}

/** The score also uses what the professor got in other courses, so the screen says it. */
export function describeElsewhere(rating?: { value: number; reviews: number }) {
  if (!rating) return "Ainda sem avaliação";
  return `Sem avaliação nesta disciplina. Em outras, nota ${Math.round(rating.value * 100)}% (${plural(rating.reviews, "avaliação", "avaliações")})`;
}

function AvaliaUnB() {
  return (
    <a
      href={AVALIAUNB_URL}
      target="_blank"
      rel="noreferrer"
      className="underline"
    >
      {AVALIAUNB}
    </a>
  );
}

/** The total above counts only who is behind the rating, when there is one. */
function siteLead(
  inRating: boolean,
  count: number,
  { people, rated }: Summary,
) {
  if (rated > 0 && !inRating) return "Fora da nota, por ser pouco: ";
  return count < (rated || people) && "Entre elas, ";
}

/** The data do not tell who wrote each report, so two of them may come from the same person. */
function describeReports(count: number) {
  return count === 1 ? "Relato de uma pessoa" : `${count} relatos`;
}

function Sentences({ opinions }: { opinions: readonly Opinion[] }) {
  return (
    <ul className="divide-y divide-line">
      {opinions.map(
        ({ aspect, stance, text, count, latest, source }, index) => (
          <li key={`${aspect}|${stance}|${index}`} className="py-1.5">
            <span className="block text-xs text-ink-muted">
              <b className="font-semibold">{ASPECT_LABELS[aspect]}</b>
              {" · "}
              <span className="whitespace-nowrap">
                {describeReports(count)}
              </span>
              {shortMonth(latest) && ` · ${shortMonth(latest)}`}
              {source && (
                <>
                  {" · "}
                  <AvaliaUnB />
                </>
              )}
            </span>
            {text.charAt(0).toUpperCase() + text.slice(1)}
          </li>
        ),
      )}
    </ul>
  );
}

/** Where the opinions come from, once for a whole list of Professors (ADR 0043). */
export function OpinionSources({
  opinions,
}: {
  /** The sentences on the screen: those of AvaliaUnB stay in the course that was rated. */
  opinions: readonly Opinion[];
}) {
  return (
    <p className="text-xs text-ink-muted">
      Comentários de estudantes, reescritos por IA ou montados das respostas de
      um formulário, sem identificar ninguém.{" "}
      {opinions.some(({ source }) => !source) &&
        "Alguns podem ser de outra disciplina do docente. "}
      <Link
        href="/opinioes"
        className="inline-flex min-h-11 items-center underline md:min-h-6"
      >
        De onde vêm as opiniões
      </Link>
    </p>
  );
}

/** What students say of a Professor in a Course: the comments first, without naming the sources. */
export function ProfessorReviews({
  course,
  professor,
  reviews,
  passRates = NO_PASS_RATES,
  published = true,
}: {
  course: string;
  professor: string;
  reviews: Reviews;
  passRates?: PassRates;
  published?: boolean;
}) {
  const name = (
    <strong className="font-semibold">{personName(professor)}</strong>
  );
  if (!published) return <p className="mt-1 text-sm">{name}</p>;
  const known = reviews.of(course, professor);
  const opinions = byWeight(reviews.opinions(course, professor));
  const summary = summaryOf(known);
  const site = known.find(({ source }) => source === AVALIAUNB);
  const habits = habitsOf(known);
  const passRate = passRates.of(course, professor);
  const unknown = !reviews.known.has(professor);
  const silent = summary.people === 0 && opinions.length === 0;
  return (
    <article className="mt-1 text-sm wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {name}
        {summary.teaching !== null && (
          <span className="rounded-control bg-accent-soft px-2 py-0.5 text-[13px] font-bold text-accent tabular-nums">
            didática {outOfFive(summary.teaching)}
          </span>
        )}
      </div>
      {silent && (
        <p className="text-ink-muted">
          {unknown
            ? "Ninguém avaliou ainda."
            : describeElsewhere(reviews.ratings.get(professor))}
        </p>
      )}
      {summary.people > 0 && (
        <p className="text-xs text-ink-muted tabular-nums">
          {describeSummary(summary)}
          {shortMonth(summary.latest) && ` · até ${shortMonth(summary.latest)}`}
        </p>
      )}
      {site && (
        <p className="text-xs text-ink-muted tabular-nums">
          {siteLead(site.teaching !== null, site.count, summary)}
          {plural(site.count, "avaliação", "avaliações")} do <AvaliaUnB />
        </p>
      )}
      {summary.teaching === null && (
        <RateLink course={course} professor={professor} first={unknown} />
      )}
      {passRate && (
        <p className="text-xs text-ink-muted tabular-nums">
          {describePassRate(passRate)}
        </p>
      )}
      {opinions.length > 0 && (
        <div className="mt-1">
          <Sentences opinions={opinions.slice(0, FIRST)} />
          {opinions.length > FIRST && (
            <details>
              <summary className="min-h-11 cursor-pointer py-2 font-semibold text-accent">
                Ver mais {opinions.length - FIRST}
              </summary>
              <Sentences opinions={opinions.slice(FIRST)} />
            </details>
          )}
        </div>
      )}
      {habits.length > 0 && (
        <ul
          aria-label="Como são as aulas"
          className="mt-1.5 flex flex-wrap gap-1.5 text-xs"
        >
          {habits.map(({ id, label, yes, of, between }) => (
            <li key={id} className="rounded-control bg-tint px-2 py-1">
              {label}{" "}
              <span className="text-ink-muted tabular-nums">
                {yes} de {of}
                {between && ` · ${between}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
