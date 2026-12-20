"use client";

import { useEffect, useRef, useState } from "react";
import type { Section } from "../../engine/section";
import type { ScorePart } from "../../scoring/score";
import { DAY_NAMES, listOf } from "../../text/format";
import { daySpans, grooveRings, waveBars, waveRange } from "./geometry";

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

const GROOVE = "#74d9b2";
const TRACK = "#84978e";
const TEXTURE = [
  "conic-gradient(from 15deg,#1110 0deg,#faf8f01f 22deg,#fff1 31deg,#fff0 48deg,#0007 95deg,#fff0 168deg,#fcf2dd20 197deg,#fff0 220deg,#0004 270deg,#fff1 310deg,#fff0 338deg)",
  "repeating-radial-gradient(circle,#292d29 0 1px,#121513 1.2px 2.6px)",
].join(",");

/**
 * The score as a record: one groove for each Criterion, as long as its weight and lit by the
 * points won. The list beside it says the same, and so does the sentence under it.
 */
export function Record({
  picks,
  parts,
  score,
}: {
  picks: readonly Section[];
  parts: readonly ScorePart[];
  score: number;
}) {
  const [chosen, choose] = useState(0);
  const disc = useRef<HTMLDivElement>(null);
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
  const summary = (p: ScorePart) =>
    `${p.label} · ${oneDecimal(p.points)} de ${oneDecimal(p.max)}`;
  return (
    <div className="space-y-5">
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div
          ref={disc}
          className="relative isolate mx-auto aspect-square w-full max-w-[244px] rounded-full bg-[#131815] shadow-lg md:max-w-[360px]"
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
              const arc = (len: number, stroke: string, width: number) => (
                <circle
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
                  className="cursor-pointer outline-none focus-visible:[&_.track]:stroke-white"
                  onClick={() => choose(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      choose(i);
                    }
                  }}
                >
                  {arc(length, TRACK, 9)}
                  {arc(lit, on ? "#c6f190" : GROOVE, on ? 12 : 8)}
                  {arc(length, "transparent", 15)}
                </g>
              );
            })}
          </svg>
          <div className="absolute inset-[30%] flex flex-col items-center justify-center rounded-full border-4 border-double border-[#123d32] bg-lime text-xs text-on-lime">
            <span>NOTA</span>
            <b className="text-[clamp(38px,5vw,64px)] leading-[0.94] font-extrabold tracking-tighter">
              {Math.round(score)}
            </b>
            <span>de 100</span>
          </div>
        </div>
        <div className="space-y-3">
          <h3 className="text-xl font-bold">De onde vem a nota</h3>
          <p className="text-sm text-ink-muted">
            Toque num sulco. O comprimento mostra o peso e a parte clara, os
            pontos ganhos.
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
      <Wave picks={picks} />
    </div>
  );
}

/** One short wave for each day: loud in class, silent on a free day. */
function Wave({ picks }: { picks: readonly Section[] }) {
  const [from, to] = waveRange(picks);
  return (
    <ul
      aria-label="Onda da semana"
      className="grid grid-cols-6 gap-1.5 text-center text-xs md:gap-2.5 md:text-sm"
    >
      {DAY_NAMES.map((name, day) => {
        const spans = daySpans(picks, day);
        const quiet = spans.length === 0;
        return (
          <li key={name}>
            <b>
              <span className="md:hidden" aria-hidden>
                {name.slice(0, 3)}
              </span>
              <span className="sr-only md:not-sr-only">{name}</span>
            </b>
            <svg
              viewBox="0 0 100 60"
              preserveAspectRatio="none"
              fill="currentColor"
              aria-hidden
              className={`h-10 w-full md:h-14 ${quiet ? "text-ink-faint" : "text-accent"}`}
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
            <small className="block text-ink-muted" aria-hidden={!quiet}>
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
