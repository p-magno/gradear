import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useId,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { DAY_BLOCKS } from "../../adapters/unb/meeting-time";
import { type WeekMask, weekOf } from "../../engine/week-mask";
import { DAY_NAMES, describePlace } from "../../text/format";
import { ChalkArrow } from "../chalk/arrow";
import { markUsed } from "../chalk/hints";
import { TOUCH_THE_HOUR } from "../chalk/phrases";
import { CourseIcon } from "../icons/course-icon";
import {
  type DrawnClass,
  EVENING,
  MARK_NAMES,
  type Mark,
  type OnMark,
  hoursOf,
  isOn,
} from "./marks";

/** On a phone a longer name takes the whole block, and the icon would cut it. */
const LONG_NAME = 20;
/** The day the arrow in chalk points to: the last one leaves room for the phrase on a phone. */
const LAST_DAY = DAY_NAMES.length - 1;
const HOUR_HINT = "hour";

const FREE_TONES: Record<Mark, string> = {
  avoid: "border border-dashed border-mid bg-mid-soft font-medium text-mid",
  blocked: "border-2 border-bad bg-bad-soft px-0.5 font-semibold text-bad",
};
const CLASS_TONES: Record<Mark, string> = {
  avoid: "border-2 border-dashed border-mid",
  blocked: "border-2 border-bad bg-(image:--stripes)",
};
/** Over a class the word is a strip at the foot of the hour, one with the border. */
const STRIP_TONES: Record<Mark, string> = {
  avoid: "bg-mid text-mid-soft",
  blocked: "bg-bad text-bad-soft",
};
const STRIPES =
  "repeating-linear-gradient(135deg, transparent 0 5px, color-mix(in srgb, var(--bad) 24%, transparent) 5px 7px)";

interface Slot {
  readonly day: number;
  readonly block: number;
}

/** The focus goes to this hour; when the evening left with its last mark, to the end of the day. */
export function focusSlot(
  grid: RefObject<HTMLElement | null>,
  { day, block }: Slot,
) {
  const at = (row: number) =>
    grid.current?.querySelector<HTMLElement>(`[data-slot="${day}-${row}"]`);
  (at(block) ?? at(EVENING - 1))?.focus();
}

/** The hours in a row with no mark, the most of them: where the name of the class is read. */
function clearRows(marked: readonly boolean[]): { from: number; rows: number } {
  let best = { from: 0, rows: 0 };
  let from = 0;
  marked.forEach((mark, i) => {
    if (mark) from = i + 1;
    else if (i + 1 - from > best.rows) best = { from, rows: i + 1 - from };
  });
  return best;
}

function ClassBlock({
  drawn,
  markOf,
}: {
  drawn: DrawnClass;
  markOf: (slot: Slot) => Mark | null;
}) {
  const { section, name, short, color, day, first, last } = drawn;
  const rows = last - first + 1;
  const marks = Array.from({ length: rows }, (_, i) =>
    markOf({ day, block: first + i }),
  );
  const clear = clearRows(marks.map((mark) => mark !== null));
  /** All of it is marked: the name shares the first hour with the word of the mark. */
  const full = clear.rows === 0;
  let warning = "";
  if (marks.includes("blocked")) warning = ", num horário em que você não pode";
  else if (marks.includes("avoid"))
    warning = ", num horário que você quer evitar";
  return (
    <div
      data-testid="class"
      role="img"
      aria-label={`${name}, ${hoursOf(drawn)}, ${describePlace(section)}${warning}`}
      style={
        {
          gridColumn: day + 2,
          gridRow: `${first + 2} / ${last + 3}`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          "--category": `var(--cat-${color})`,
        } as CSSProperties
      }
      className="meeting grid overflow-hidden"
    >
      <div
        style={{
          gridRow: full ? 1 : `${clear.from + 1} / span ${clear.rows}`,
        }}
        className={`flex min-w-0 flex-col items-center overflow-hidden px-0.5 text-center leading-tight ${full ? "pt-1" : "justify-center"}`}
      >
        {clear.rows > 1 && short.length <= LONG_NAME && (
          <CourseIcon
            code={section.course}
            color={`var(--cat-${color})`}
            className="mb-0.5 size-5 @min-[34rem]:size-7"
          />
        )}
        <span
          className={`text-[9.5px] font-bold tracking-[-0.06em] [overflow-wrap:break-word] @min-[34rem]:text-sm @min-[34rem]:tracking-normal ${full ? "line-clamp-2 @min-[34rem]:line-clamp-1" : "@min-[34rem]:line-clamp-2"}`}
        >
          {short}
        </span>
        {clear.rows > 1 && (
          <span className="mt-0.5 block truncate text-[10px] font-medium @min-[34rem]:text-xs">
            T. {section.id}
          </span>
        )}
      </div>
    </div>
  );
}

/** What to do with the touched hour (ADR 0069). It says the class, which the square may cut. */
function SlotBar({
  ref,
  id,
  span,
  taken,
  mark,
  onMark,
  onClose,
}: {
  ref: RefObject<HTMLDivElement | null>;
  id: string;
  span: string;
  taken: DrawnClass | undefined;
  mark: Mark | null;
  onMark: (as: Mark | null) => void;
  onClose: () => void;
}) {
  const button =
    "min-h-11 rounded-control border px-3 text-sm font-semibold md:min-h-9";
  return (
    <div
      ref={ref}
      id={id}
      role="group"
      tabIndex={-1}
      aria-label={
        taken ? `${span}, ${taken.name}, turma ${taken.section.id}` : span
      }
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="sticky -bottom-6 z-5 mt-2 flex flex-wrap items-center gap-2 border-t border-line bg-surface py-3 outline-none md:-bottom-9"
    >
      <p className="mr-auto min-w-0 basis-full text-sm md:basis-40">
        <b className="block">{span}</b>
        <span className="block text-ink-muted">
          {taken ? `${taken.name} · turma ${taken.section.id}` : "Livre"}
        </span>
      </p>
      <button
        type="button"
        aria-pressed={mark === "avoid"}
        onClick={() => onMark(mark === "avoid" ? null : "avoid")}
        className={`${button} border-dashed border-mid text-mid aria-pressed:bg-mid-soft`}
      >
        Evitar
      </button>
      <button
        type="button"
        aria-pressed={mark === "blocked"}
        onClick={() => onMark(mark === "blocked" ? null : "blocked")}
        className={`${button} border-bad text-bad aria-pressed:bg-bad-soft`}
      >
        Não posso
      </button>
      {mark && (
        <button
          type="button"
          onClick={() => onMark(null)}
          className={`${button} border-line-strong`}
        >
          Limpar
        </button>
      )}
    </div>
  );
}

/** The week by day and hour. A touch on any hour, free or with a class, opens the bar to mark it. */
export function Calendar({
  grid,
  classes,
  avoid,
  blocked,
  onMark,
  children,
}: {
  grid: RefObject<HTMLDivElement | null>;
  classes: readonly DrawnClass[];
  avoid: WeekMask;
  blocked: WeekMask;
  onMark: OnMark;
  /** What the marks did, right under the hours. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState<Slot | null>(null);
  const [night, setNight] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const pointed = useRef<HTMLButtonElement>(null);
  const barId = useId();
  const evening =
    night ||
    (open !== null && open.block >= EVENING) ||
    classes.some(({ last }) => last >= EVENING) ||
    [...avoid, ...blocked].some((day) => day >> EVENING !== 0);
  const blocks = DAY_BLOCKS.slice(0, evening ? undefined : EVENING);
  const classAt = ({ day, block }: Slot) =>
    classes.find((c) => c.day === day && c.first <= block && block <= c.last);
  const markOf = ({ day, block }: Slot): Mark | null => {
    if (isOn(blocked, day, block)) return "blocked";
    return isOn(avoid, day, block) ? "avoid" : null;
  };
  const isOpen = ({ day, block }: Slot) =>
    open?.day === day && open.block === block;

  function close(slot: Slot, before?: () => void) {
    flushSync(() => {
      before?.();
      setOpen(null);
    });
    focusSlot(grid, slot);
  }
  function touch(slot: Slot, element: HTMLElement) {
    markUsed(HOUR_HINT);
    if (isOpen(slot)) return close(slot);
    flushSync(() => setOpen(slot));
    bar.current?.focus({ preventScroll: true });
    // The bar stays at the foot of the screen: the hour it is about must not be under it.
    element.scrollIntoView?.({ block: "nearest" });
  }

  return (
    <>
      <ChalkArrow
        phrase={TOUCH_THE_HOUR}
        target={pointed}
        hint={HOUR_HINT}
        direction="down"
        className="max-[23.25rem]:hidden"
      />
      <div
        ref={grid}
        className="@container grid gap-0.5 max-[350px]:gap-x-px text-xs [--axis:1.8rem] md:gap-1 md:[--axis:2.6rem]"
        style={
          {
            gridTemplateColumns: "var(--axis) repeat(6, minmax(0, 1fr))",
            gridTemplateRows: `1.75rem repeat(${blocks.length}, 2.75rem)`,
            "--stripes": STRIPES,
          } as CSSProperties
        }
      >
        <div />
        {DAY_NAMES.map((day) => (
          <div key={day} className="grid place-items-center font-bold">
            <abbr title={day} className="no-underline">
              {day.slice(0, 3)}
            </abbr>
          </div>
        ))}
        {blocks.map(({ starts }, block) => (
          <div
            key={starts}
            className="px-0.5 pt-1 text-right text-[11px] text-ink-muted tabular-nums md:text-xs"
            style={{ gridColumn: 1, gridRow: block + 2 }}
          >
            {starts.replace(/^0/, "")}
          </div>
        ))}
        {classes.map((drawn) => (
          <ClassBlock
            key={`${drawn.section.course}-${drawn.day}-${drawn.first}`}
            drawn={drawn}
            markOf={markOf}
          />
        ))}
        {DAY_NAMES.map((_, day) =>
          classes.some((c) => c.day === day) ? null : (
            <div
              key={`free-${day}`}
              aria-hidden
              className="pointer-events-none z-[1] grid place-items-center rounded-[7px] text-xs font-semibold text-ink-muted"
              style={{
                gridColumn: day + 2,
                gridRow: `2 / ${blocks.length + 2}`,
                background:
                  "repeating-linear-gradient(135deg, transparent 0 6px, var(--tint) 6px 8px)",
              }}
            >
              Livre
            </div>
          ),
        )}
        {blocks.flatMap(({ starts }, block) =>
          DAY_NAMES.map((name, day) => {
            const slot = { day, block };
            const taken = classAt(slot);
            const mark = markOf(slot);
            const here = isOpen(slot);
            let tone = "bg-surface-2 hover:bg-tint";
            if (taken) tone = mark ? CLASS_TONES[mark] : "hover:bg-tint/50";
            else if (mark) tone = FREE_TONES[mark];
            return (
              <button
                key={`${day}-${block}`}
                ref={day === LAST_DAY && block === 0 ? pointed : undefined}
                type="button"
                data-slot={`${day}-${block}`}
                aria-label={[
                  `${name} ${starts}`,
                  ...(taken ? [taken.name] : []),
                  ...(mark ? [MARK_NAMES[mark]] : []),
                ].join(", ")}
                aria-expanded={here}
                aria-controls={here ? barId : undefined}
                title={
                  taken &&
                  `${taken.name} · turma ${taken.section.id} · ${taken.starts}–${taken.ends}`
                }
                onClick={({ currentTarget }) => touch(slot, currentTarget)}
                style={{
                  gridColumn: day + 2,
                  gridRow: block + 2,
                  ...(here && { scrollMarginBottom: "10rem" }),
                }}
                className={`relative min-w-0 rounded-[7px] text-[10px] leading-[1.05] focus-visible:z-10 focus-visible:-outline-offset-2 @min-[34rem]:text-xs ${tone} ${taken || mark ? "z-[2]" : ""} ${here ? "z-[3] ring-3 ring-accent ring-inset" : ""}`}
              >
                {mark &&
                  (taken ? (
                    <span
                      className={`absolute -inset-x-0.5 -bottom-0.5 rounded-b-[7px] text-[9.5px] leading-[1.5] font-bold tracking-[-0.06em] whitespace-nowrap @min-[20.5rem]:tracking-[-0.03em] @min-[34rem]:text-[11px] @min-[34rem]:tracking-normal ${STRIP_TONES[mark]}`}
                    >
                      {MARK_NAMES[mark]}
                    </span>
                  ) : (
                    MARK_NAMES[mark]
                  ))}
              </button>
            );
          }),
        )}
      </div>
      {open && (
        <SlotBar
          ref={bar}
          id={barId}
          span={hoursOf({ ...open, ...DAY_BLOCKS[open.block] })}
          taken={classAt(open)}
          mark={markOf(open)}
          onMark={(as) => close(open, () => onMark(weekOf([open]), as))}
          onClose={() => close(open)}
        />
      )}
      {children}
      {!evening && (
        <button
          type="button"
          onClick={() => {
            flushSync(() => setNight(true));
            focusSlot(grid, { day: 0, block: EVENING });
          }}
          className="mt-1 min-h-11 text-sm font-medium text-accent underline md:min-h-9"
        >
          Mostrar a noite
        </button>
      )}
      <p className="mt-2 text-sm text-ink-muted">
        Toque em um horário, com ou sem aula. “Evitar” só reduz a nota; “Não
        posso” tira da busca as turmas com aula ali, e fica só neste aparelho.
      </p>
    </>
  );
}
