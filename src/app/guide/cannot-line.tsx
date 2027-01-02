import type { ReactNode, RefObject } from "react";
import { blocksIn } from "../../engine/week-mask";
import { weekInWords } from "../planner/blocked-notice";
import { useWorkspace } from "../planner/workspace";

/** Opens the week where the student marks "Não posso"; once marked, it says the hours (ADR 0069). */
export function CannotLine({
  ref,
  children,
  onOpen,
}: {
  ref: RefObject<HTMLButtonElement | null>;
  /** What it says before any hour is marked. */
  children: ReactNode;
  onOpen: () => void;
}) {
  const { blocked } = useWorkspace();
  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      className="block min-h-11 w-full rounded-card border border-dashed border-line-strong bg-surface px-3 py-2.5 text-left text-sm hover:bg-surface-2 [&_b]:text-accent"
    >
      {blocksIn(blocked) > 0 ? (
        <>
          Você não pode: {weekInWords(blocked)}
          {"\u00a0· "}
          <b>Mudar</b>
        </>
      ) : (
        children
      )}
    </button>
  );
}
