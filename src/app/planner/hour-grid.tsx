import type { CSSProperties, ReactNode, RefObject } from "react";
import { DAY_NAMES } from "../../text/format";
import type { Mark } from "./marks";

/** A marked hour with no class: the word is written on it. */
export const FREE_TONES: Record<Mark, string> = {
  avoid: "border border-dashed border-mid bg-mid-soft font-medium text-mid",
  blocked: "border-2 border-bad bg-bad-soft px-0.5 font-semibold text-bad",
};

/** Monday to Saturday by hour, as UnB has them. What goes in the squares comes from outside. */
export function HourGrid({
  ref,
  blocks,
  className = "",
  style,
  children,
}: {
  ref?: RefObject<HTMLDivElement | null>;
  blocks: readonly { readonly starts: string }[];
  className?: string;
  style?: CSSProperties;
  /** Each one at the column of its day, from 2, and at the row of its hour, from 2. */
  children: ReactNode;
}) {
  return (
    <div
      ref={ref}
      className={`@container grid gap-0.5 max-[350px]:gap-x-px text-xs [--axis:1.8rem] [--row:2.75rem] md:gap-1 md:[--axis:2.6rem] ${className}`}
      style={{
        gridTemplateColumns: "var(--axis) repeat(6, minmax(0, 1fr))",
        gridTemplateRows: `1.75rem repeat(${blocks.length}, var(--row))`,
        ...style,
      }}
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
      {children}
    </div>
  );
}
