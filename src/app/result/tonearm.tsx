import type { ReactNode, Ref } from "react";
import { ARM, armAngle } from "./geometry";

const NAMES = {
  play: "tocar",
  pause: "pausar",
  resume: "continuar",
} as const;
/** Half of the width that takes the touch, in pixels. */
const HALF = 24;

/** A size in parts of the width of the record. */
const part = (share: number) => `${share * 100}cqw`;

/** Something that hangs from the corner of the record and turns with the arm. */
function Turned({
  day,
  className,
  name,
  children,
}: {
  day: number | null;
  className: string;
  name?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`@container pointer-events-none absolute inset-0 ${className}`}
    >
      <div
        data-testid={name}
        className="absolute size-0 motion-safe:transition-[rotate] motion-safe:duration-500"
        style={{
          left: part(ARM.x),
          top: part(ARM.y),
          rotate: `${armAngle(day)}deg`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * The arm of the record player, over the record and drawn in parts of its width. It rests beside
 * the record and reads one day at a time. On a wide screen it is a button that does the same as
 * "Tocar a grade"; on a phone it only follows the music. The record around it is `relative` and
 * `isolate`.
 */
export function Tonearm({
  day,
  next,
  busy,
  base,
  onTouch,
}: {
  /** The day under the needle; null at rest. */
  day: number | null;
  /** What a touch on it does now. */
  next: keyof typeof NAMES;
  /** The instruments are on their way. */
  busy: boolean;
  /** The round part at the corner, for an arrow to point to. */
  base: Ref<HTMLSpanElement>;
  onTouch: () => void;
}) {
  return (
    <div className="group contents">
      {/* At rest the area of the touch is behind the record, which keeps all of its grooves. */}
      <Turned day={day} className={day === null ? "-z-10" : "z-10"}>
        <button
          type="button"
          onClick={onTouch}
          aria-label={`Braço do disco: ${NAMES[next]}`}
          aria-busy={busy}
          className="pointer-events-auto absolute hidden rounded-full outline-none md:block"
          style={{
            left: -HALF,
            top: -HALF,
            width: 2 * HALF,
            height: `calc(${part(ARM.reach)} + ${1.5 * HALF}px)`,
          }}
        />
      </Turned>
      <Turned day={day} className="z-10" name="tonearm">
        <span
          aria-hidden
          className="absolute top-0 -translate-x-1/2 rounded-[9px] shadow-[1px_2px_3px_#0004]"
          style={{
            width: part(0.019),
            height: part(0.528),
            background: "linear-gradient(90deg,#cbbcc4,#fff 45%,#a8949e)",
          }}
        />
        <span
          aria-hidden
          data-testid="needle"
          className="absolute -translate-x-1/2 -translate-y-full rounded-[4px] bg-accent"
          style={{
            top: part(ARM.reach),
            width: part(0.05),
            height: part(0.085),
          }}
        />
        <span
          ref={base}
          aria-hidden
          data-testid="arm-base"
          className="absolute -translate-1/2 rounded-full border border-[#a8949e] shadow-[0_2px_5px_#0003] outline-offset-3 outline-accent group-has-focus-visible:outline-3"
          style={{
            width: part(0.125),
            height: part(0.125),
            background:
              "radial-gradient(circle at 38% 34%,#fff,#d8ccd2 60%,#a8949e)",
          }}
        />
      </Turned>
    </div>
  );
}
