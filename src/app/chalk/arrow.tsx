"use client";

import {
  type RefObject,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTourOn } from "../tour/state";
import { useHint } from "./hints";
import { onResize } from "./on-resize";
import type { Phrase } from "./phrases";

/** The arrows of the drawing the owner approved; `tip` is how far the point is from the left. */
const ARROWS = {
  up: {
    width: 46,
    height: 34,
    tip: 33,
    line: "M3 25C16 32 30 27 33 6M33 6L23 15M33 6l9 11",
  },
  down: {
    width: 50,
    height: 50,
    tip: 35,
    line: "M4 12C20 4 34 14 35 42M35 42L25 32M35 42l9-12",
  },
} as const;

/**
 * A phrase and an arrow in chalk, to call the attention to something the student has not used yet
 * (ADR 0068). Who uses it brings the phrase, the element it points to and the name of the hint,
 * places it right above that element ("down") or right below it ("up"), and calls `markUsed` with
 * the same name when the student uses the element: the arrow then goes away for good. Two of them
 * are never on the screen together. A screen reader skips it, so the element must say by itself
 * what it does.
 */
export function ChalkArrow({
  phrase,
  target,
  hint,
  direction,
  className = "",
}: {
  phrase: Phrase;
  target: RefObject<Element | null>;
  hint: string;
  direction: keyof typeof ARROWS;
  className?: string;
}) {
  const rough = useId();
  const place = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLSpanElement>(null);
  const chalk = useRef<HTMLSpanElement>(null);
  const { used, turn } = useHint(hint, place);
  // Nothing else speaks over the tour.
  const tour = useTourOn();
  const shown = turn && !tour;
  const [drawn, setDrawn] = useState(false);
  if (shown && !drawn) setDrawn(true);
  const arrow = ARROWS[direction];
  const fromRight = arrow.width - arrow.tip;
  // The tip follows the middle of the target, wherever the width of the screen puts it.
  useLayoutEffect(() => {
    const [to, line, drawing] = [target.current, row.current, chalk.current];
    if (!to || !line || !drawing) return;
    return onResize([to, line], (visible) => {
      // The panel was left: the place it kept goes too.
      if (!visible) return setDrawn(false);
      const { left, width } = to.getBoundingClientRect();
      const tip = line.getBoundingClientRect().right - fromRight;
      drawing.style.translate = `${left + width / 2 - tip}px`;
    });
  }, [target, fromRight, drawn]);
  if (used && !drawn) return null;
  return (
    <span
      ref={row}
      aria-hidden
      // The place it goes to keeps the width it has without the arrow.
      className={`contain-inline-size pointer-events-none block text-accent ${className}`}
    >
      {/* Its size never changes, so it only tells whether this part of the page is on the screen. */}
      <span ref={place} className="block h-0 w-px" />
      {drawn && (
        <span
          ref={chalk}
          data-testid="chalk-arrow"
          // Used, it keeps its place until the screen changes: nothing jumps under the pointer.
          className={`flex justify-end gap-1 ${direction === "up" ? "mt-0.5 items-end" : "mb-0.5 items-start"} ${shown ? "" : "invisible"}`}
        >
          <svg
            width={phrase.width / 10}
            height="23"
            viewBox={`0 0 ${phrase.width} 230`}
            fill="currentColor"
            className={`shrink-0 overflow-visible ${direction === "down" ? "mt-0.5" : ""}`}
          >
            <path d={phrase.outline} />
          </svg>
          <svg
            width={arrow.width}
            height={arrow.height}
            viewBox={`0 0 ${arrow.width} ${arrow.height}`}
            className="shrink-0 overflow-visible"
          >
            {/* The grain of the chalk. */}
            <filter id={rough} x="-20%" y="-20%" width="140%" height="140%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency=".55"
                numOctaves="2"
                seed="4"
                result="grain"
              />
              <feDisplacementMap in="SourceGraphic" in2="grain" scale="3.2" />
            </filter>
            <path
              d={arrow.line}
              filter={`url(#${rough})`}
              fill="none"
              stroke="currentColor"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </span>
  );
}
