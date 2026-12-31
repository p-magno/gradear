"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import type { Section } from "../../engine/section";
import type { ScorePart } from "../../scoring/score";
import { DAY_NAMES, listOf } from "../../text/format";
import { ChalkArrow } from "../chalk/arrow";
import { markUsed } from "../chalk/hints";
import { TOUCH_THE_ARM } from "../chalk/phrases";
import { BANDS } from "../sound/bands";
import { grooveNotes } from "../sound/notes";
import { brush, playNotes } from "../sound/play";
import { SoundButton } from "../sound/sound-button";
import { useWeekWalk } from "../sound/use-week-walk";
import { areaOfWeek } from "../sound/week-music";
import {
  daySpans,
  grooveRings,
  groovesCrossed,
  needleAt,
  waveBars,
  waveRange,
} from "./geometry";
import { Tonearm } from "./tonearm";

function oneDecimal(points: number): string {
  return points.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

function hoursOf(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

function wantsStillness(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

/** How far a finger goes, in pixels, before a touch on a groove becomes a turn of the record. */
const DRAG = 6;

/** Where the pointer is around the centre of the record, in degrees. */
function angleAt(event: PointerEvent, disc: Element): number {
  const { left, top, width, height } = disc.getBoundingClientRect();
  const x = event.clientX - left - width / 2;
  const y = event.clientY - top - height / 2;
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/** How far the music has spun the record at this moment, in degrees, also while it is paused. */
function spinOf(disc: Element | null): number {
  const matrix = disc && getComputedStyle(disc).transform;
  const [cos, sin] = matrix?.match(/-?[\d.]+(e-?\d+)?/g)?.map(Number) ?? [1, 0];
  return (Math.atan2(sin, cos) * 180) / Math.PI;
}

/** The same turn by the shortest way, from -180 to 180. */
function shortest(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

const GROOVE = "#ff9dc6";
const TRACK = "#978490";
const TEXTURE = [
  "conic-gradient(from 15deg,#1110 0deg,#faf8f01f 22deg,#fff1 31deg,#fff0 48deg,#0007 95deg,#fff0 168deg,#fcf2dd20 197deg,#fff0 220deg,#0004 270deg,#fff1 310deg,#fff0 338deg)",
  "repeating-radial-gradient(circle,#2d292b 0 1px,#151213 1.2px 2.6px)",
].join(",");

const PLAY = {
  play: "Tocar a grade",
  pause: "Pausar",
  resume: "Continuar",
} as const;
/** What the second arrow points to, once the student used it (ADR 0068). */
const ARM_HINT = "arm";

/**
 * The score as a record: one groove for each Criterion, as long as its weight and lit by the
 * points won. The list beside it says the same, and so does the sentence under it. It turns with
 * a finger, the mouse or the slider under it, and each groove has its own note. The arm is its
 * needle: it rests beside the record and goes in as the week plays.
 */
export function Record({
  picks,
  parts,
  score,
  arrow = false,
}: {
  picks: readonly Section[];
  parts: readonly ScorePart[];
  score: number;
  /** Points to the arm in chalk until the student uses it. */
  arrow?: boolean;
}) {
  const [chosen, setChosen] = useState(0);
  const [turn, setTurn] = useState(0);
  /** The same angle, for the moves that come before the screen is drawn again. */
  const turned = useRef(0);
  const disc = useRef<HTMLDivElement>(null);
  const armBase = useRef<HTMLSpanElement>(null);
  const walk = useWeekWalk(picks, disc);
  /**
   * Turned by hand at rest, the needle lands on the edge. The end of a week takes it back, and so
   * does another schedule.
   */
  const [landed, setLanded] = useState(false);
  const { schedule, day } = walk;
  const [last, setLast] = useState({ schedule, day });
  if (last.schedule !== schedule || last.day !== day) {
    setLast({ schedule, day });
    if (day === null) setLanded(false);
  }
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    angle: number;
    moved: boolean;
  } | null>(null);
  useEffect(() => {
    const el = disc.current;
    if (el && typeof el.animate === "function" && !wantsStillness()) {
      el.animate([{ transform: "rotate(-32deg)" }, { transform: "none" }], {
        duration: 260,
        easing: "ease-out",
      });
    }
  }, []);
  if (parts.length === 0) {
    return (
      <p className="rounded-card bg-surface-2 p-4">
        Ative um critério em Prioridades para ver os sulcos.
      </p>
    );
  }
  const current = parts[chosen] ?? parts[0];
  const rings = grooveRings(parts);
  const band = BANDS[areaOfWeek(picks)];
  const summary = (p: ScorePart) =>
    `${p.label} · ${oneDecimal(p.points)} de ${oneDecimal(p.max)}`;
  function choose(i: number) {
    setChosen(i);
    playNotes(grooveNotes(parts[i]));
  }
  function turnBy(degrees: number) {
    const from = turned.current + spinOf(disc.current);
    turned.current += degrees;
    setTurn(turned.current);
    setLanded(true);
    const needle = needleAt(walk.day ?? 0).angle;
    const crossed = groovesCrossed(rings, from, from + degrees, needle);
    const last = degrees > 0 ? crossed[0] : crossed.at(-1);
    if (last !== undefined) choose(last);
    else brush(degrees);
  }
  function onMove(event: PointerEvent<HTMLDivElement>) {
    const from = drag.current;
    // A second finger does not turn it.
    if (!from || from.pointer !== event.pointerId) return;
    if (!from.moved) {
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < DRAG)
        return;
      from.moved = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    const angle = angleAt(event, event.currentTarget);
    const degrees = shortest(angle - from.angle);
    from.angle = angle;
    turnBy(degrees);
  }
  const release = (event: PointerEvent) => {
    if (drag.current?.pointer === event.pointerId) drag.current = null;
  };
  const degrees = Math.round(((turn % 360) + 360) % 360) % 360;
  const busy = walk.sound === "loading";
  const next = walk.playing ? "pause" : walk.day === null ? "play" : "resume";
  return (
    <div className="space-y-5">
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="space-y-3">
          {/* Room on both sides, as the arm at rest goes past the record. */}
          <div className="mx-auto w-[84%] max-w-[244px] md:max-w-[360px]">
            {arrow && (
              <ChalkArrow
                phrase={TOUCH_THE_ARM}
                target={armBase}
                hint={ARM_HINT}
                direction="down"
                className="max-md:hidden"
              />
            )}
            <div className="relative isolate">
              <div
                data-testid="disc"
                onPointerDown={(event) => {
                  if (event.isPrimary === false) return;
                  drag.current = {
                    pointer: event.pointerId,
                    x: event.clientX,
                    y: event.clientY,
                    angle: angleAt(event, event.currentTarget),
                    moved: false,
                  };
                }}
                onPointerMove={onMove}
                onPointerUp={release}
                onPointerCancel={release}
                className="relative isolate aspect-square w-full cursor-grab touch-none select-none rounded-full bg-[#181316] shadow-lg active:cursor-grabbing"
              >
                {/* Only the grooves and the round part take the touch: the corners are of the arm. */}
                <div
                  ref={disc}
                  className={`pointer-events-none absolute inset-0 -z-10 ${walk.day === null ? "" : "motion-safe:animate-spin"}`}
                  style={{
                    rotate: `${turn}deg`,
                    animationDuration: "6s",
                    animationPlayState: walk.playing ? "running" : "paused",
                  }}
                >
                  <div
                    aria-hidden
                    className="absolute inset-[1%] -z-10 rounded-full"
                    style={{ background: TEXTURE }}
                  />
                  <svg
                    viewBox="0 0 400 400"
                    className="size-full overflow-visible"
                    role="group"
                    aria-label="Sulcos da nota"
                  >
                    {parts.map((part, i) => {
                      const { radius, angle, length, lit } = rings[i];
                      const on = part === current;
                      const arc = (
                        len: number,
                        stroke: string,
                        width: number,
                        className?: string,
                      ) => (
                        <circle
                          className={className}
                          cx="200"
                          cy="200"
                          r={radius}
                          fill="none"
                          stroke={stroke}
                          strokeWidth={width}
                          strokeDasharray={`${len} 1600`}
                        />
                      );
                      return (
                        <g
                          key={part.id}
                          role="button"
                          tabIndex={0}
                          aria-label={summary(part)}
                          aria-pressed={on}
                          transform={`rotate(${angle} 200 200)`}
                          className="pointer-events-auto cursor-pointer outline-none focus-visible:[&_.track]:stroke-white"
                          onClick={() => choose(i)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              choose(i);
                            }
                          }}
                        >
                          {arc(length, TRACK, 9, "track")}
                          {arc(lit, on ? "#ffd0e4" : GROOVE, on ? 12 : 8)}
                          {arc(length, "transparent", 15)}
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <div className="pointer-events-none absolute inset-[30%] flex flex-col items-center justify-center rounded-full border-4 border-double border-on-lime bg-lime text-xs text-on-lime">
                  <span>NOTA</span>
                  <b className="text-[clamp(38px,5vw,64px)] leading-[0.94] font-extrabold tracking-tighter">
                    {Math.round(score)}
                  </b>
                  <span>de 100</span>
                </div>
              </div>
              <Tonearm
                day={walk.day ?? (landed ? 0 : null)}
                next={next}
                busy={busy}
                base={armBase}
                onTouch={() => {
                  markUsed(ARM_HINT);
                  walk.toggle();
                }}
              />
            </div>
          </div>
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={walk.toggle}
              aria-busy={busy}
              className="min-h-11 w-full rounded-control bg-accent px-5 text-sm font-semibold text-on-accent hover:bg-accent-hover md:w-auto"
            >
              {PLAY[next]}
            </button>
          </div>
          <Wave picks={picks} playing={walk.day} />
          <p aria-live="polite" className="text-sm text-ink-muted">
            {busy
              ? "Buscando os instrumentos…"
              : walk.sound === "failed"
                ? "Os instrumentos não chegaram. Confira a internet e toque de novo; a semana passa sem som."
                : walk.sound === "refused" &&
                  "O navegador não liberou o som. Toque de novo, ou desligue o som para ver a semana passar em silêncio."}
          </p>
          <label className="mx-auto flex max-w-[244px] items-center gap-3 text-xs text-ink-muted md:max-w-[360px]">
            Girar
            <input
              type="range"
              min={0}
              max={359}
              step={6}
              value={degrees}
              aria-label="Girar o disco"
              aria-valuetext={`${degrees} graus, ${current.label}`}
              onChange={(event) =>
                turnBy(shortest(Number(event.target.value) - degrees))
              }
              className="h-11 w-full accent-(--accent)"
            />
          </label>
        </div>
        <div className="space-y-3">
          <h3 className="text-xl font-bold">De onde vem a nota</h3>
          <p className="text-sm text-ink-muted">
            Toque num sulco. O comprimento mostra o peso e a parte clara, os
            pontos ganhos. Gire o disco: cada critério que passa pela agulha, na
            ponta do braço, tem um toque, mais agudo quanto mais pontos ganhou.
          </p>
          <ul aria-label="Critérios da nota" className="grid">
            {parts.map((part, i) => (
              <li key={part.id}>
                <button
                  type="button"
                  aria-pressed={part === current}
                  onClick={() => choose(i)}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-control px-2 text-left text-sm ${part === current ? "bg-accent-soft font-semibold" : "hover:bg-surface-2"}`}
                >
                  <span className="text-xs text-ink-muted tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {part.label}
                  <span className="ml-auto whitespace-nowrap tabular-nums">
                    {oneDecimal(part.points)} / {oneDecimal(part.max)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p role="status" className="rounded-card bg-surface-2 p-3 text-sm">
        <b>{current.label}</b>　{current.explanation}{" "}
        {oneDecimal(current.points)} de {oneDecimal(current.max)} pontos.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <SoundButton
          label
          className="inline-flex min-h-11 border border-line px-3 text-sm font-semibold"
        />
        <p className="text-sm text-ink-muted">
          {`Esta grade soa como ${band.name}: ${band.players}. Cada disciplina tem a sua melodia, que entra na hora da aula, e as notas do fim são só desta grade.`}
        </p>
      </div>
    </div>
  );
}

/** One short wave for each day: loud in class, silent on a free day. */
function Wave({
  picks,
  playing,
}: {
  picks: readonly Section[];
  /** The day "Tocar a grade" is on. */
  playing: number | null;
}) {
  const [from, to] = waveRange(picks);
  return (
    <ul
      aria-label="Onda da semana"
      className="grid grid-cols-6 gap-1 text-center text-xs"
    >
      {DAY_NAMES.map((name, day) => {
        const spans = daySpans(picks, day);
        const quiet = spans.length === 0;
        return (
          <li
            key={name}
            aria-current={playing === day || undefined}
            className="rounded-control py-1 aria-[current=true]:bg-accent-soft"
          >
            <b>
              <span aria-hidden>{name.slice(0, 3)}</span>
              <span className="sr-only">{name}</span>
            </b>
            <svg
              viewBox="0 0 100 60"
              preserveAspectRatio="none"
              fill="currentColor"
              aria-hidden
              className={`h-10 w-full ${quiet ? "text-ink-faint" : "text-accent"}`}
            >
              {waveBars(spans, from, to).map((h, i, all) => {
                const w = 77 / all.length;
                return (
                  <rect
                    key={i}
                    x={((i + 0.5) * 100) / all.length - w / 2}
                    y={30 - h / 2}
                    width={w}
                    height={h}
                    rx={w / 2}
                  />
                );
              })}
            </svg>
            <small
              className="block text-xs text-ink-muted"
              aria-hidden={!quiet}
            >
              {quiet
                ? "Livre"
                : `${hoursOf(spans[0].starts)}–${hoursOf(spans[spans.length - 1].ends)}`}
            </small>
            {!quiet && (
              <span className="sr-only">
                {`Aulas de ${listOf(spans.map((s) => `${hoursOf(s.starts)} a ${hoursOf(s.ends)}`))}`}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
