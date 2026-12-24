import {
  type PassRates,
  describePercentage,
  describeTerm,
} from "../../adapters/unb/pass-rates";

/** The newest term in sight and the others closed: eight terms would fill a phone (ADR 0054). */
export function CoursePercentages({
  course,
  passRates,
}: {
  course: string;
  passRates: PassRates;
}) {
  const known = passRates.percentagesOf(course);
  if (!known) return null;
  const { measure, source, note, terms } = known;
  const [newest, ...others] = terms;
  return (
    <div className="text-xs text-ink-muted tabular-nums">
      <p>{describePercentage(measure, newest)}</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold text-accent md:min-h-9 md:py-2">
          {others.length > 0 ? "Outros semestres e a fonte" : "Fonte"}
        </summary>
        {others.length > 0 && (
          <ul className="mb-1 flex flex-wrap gap-x-4 gap-y-1">
            {others.map((one) => (
              <li key={one.term}>{describeTerm(one)}</li>
            ))}
          </ul>
        )}
        {measure === "failed" && (
          <p>
            Conta quem reprovou por nota ou por falta. O resto não é só quem
            passou: pode incluir quem trancou.
          </p>
        )}
        {note && <p>{note}</p>}
        <p>Fonte: UnB, {source}.</p>
      </details>
    </div>
  );
}
