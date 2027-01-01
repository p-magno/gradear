import { flushSync } from "react-dom";
import { meetingsOf } from "../../adapters/unb/meeting-time";
import { type WeekMask, weekOf } from "../../engine/week-mask";
import { DAY_NAMES, type TimeSpan, spansOf } from "../../text/format";
import { type DrawnClass, type OnMark, hoursOf } from "./marks";

const CHIP = "min-h-11 rounded-control px-3 md:min-h-9";

/** Never alone on a line. */
const TAKE_OFF = "\u00a0×";

/** The classes at any of these hours, for who reads the list and not the calendar. */
function covering(classes: readonly DrawnClass[], span: TimeSpan): string {
  const names = classes
    .filter(
      ({ day, first, last }) =>
        day === span.day && first <= span.last && span.first <= last,
    )
    .map(({ name }) => name);
  return names.length > 0 ? ` (tem ${[...new Set(names)].join(", ")})` : "";
}

const blocksOf = ({ day, first, last }: TimeSpan) =>
  weekOf(
    Array.from({ length: last - first + 1 }, (_, i) => ({
      day,
      block: first + i,
    })),
  );

/** The marked hours in words, each with a touch to let it go: on the calendar they are small. */
export function MarkedHours({
  classes,
  avoid,
  blocked,
  onMark,
  onGone,
}: {
  classes: readonly DrawnClass[];
  avoid: WeekMask;
  blocked: WeekMask;
  onMark: OnMark;
  /** The touched one left the list: the focus needs another place. */
  onGone: (span: TimeSpan, index: number) => void;
}) {
  const cannot = spansOf(meetingsOf(blocked));
  const unwanted = meetingsOf(avoid);
  function letGo(span: TimeSpan, index: number) {
    flushSync(() => onMark(blocksOf(span), null));
    onGone(span, index);
  }
  return (
    <>
      {cannot.length > 0 && (
        <div className="mt-3 text-sm">
          <p className="font-medium">Você não pode</p>
          <ul aria-label="Você não pode" className="mt-1 flex flex-wrap gap-2">
            {cannot.map((span, index) => (
              <li key={`${span.day}-${span.first}`}>
                <button
                  type="button"
                  aria-label={`Liberar ${hoursOf(span)}`}
                  onClick={() => letGo(span, index)}
                  className={`${CHIP} border border-bad bg-bad-soft text-bad`}
                >
                  {hoursOf(span)}
                  {covering(classes, span)}
                  {TAKE_OFF}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {unwanted.length > 0 && (
        <div className="mt-3 text-sm">
          <p className="font-medium">Você quer evitar</p>
          <ul
            aria-label="Você quer evitar"
            className="mt-1 flex flex-wrap gap-2"
          >
            {unwanted.map((meeting, index) => {
              const { day, block, starts } = meeting;
              const span = { ...meeting, first: block, last: block };
              const name = `${DAY_NAMES[day]} ${starts}`;
              return (
                <li key={`${day}-${block}`}>
                  <button
                    type="button"
                    aria-label={`Deixar de evitar ${name}`}
                    onClick={() => letGo(span, cannot.length + index)}
                    className={`${CHIP} border border-dashed border-mid bg-mid-soft text-mid`}
                  >
                    {name}
                    {covering(classes, span)}
                    {TAKE_OFF}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
