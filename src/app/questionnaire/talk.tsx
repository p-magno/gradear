import { type ReactNode, useEffect, useRef, useState } from "react";
import { play } from "../sound/play";

const LETTER_MS = 22;

/** The text shows up letter by letter; a reader of the screen gets it whole, at once. */
function useTyping(text: string) {
  const [state, setState] = useState({ text, shown: 0 });
  // Another sentence starts from its first letter.
  if (state.text !== text) setState({ text, shown: 0 });
  const still =
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const shown = still ? text.length : state.shown;
  const typing = shown < text.length;
  useEffect(() => {
    if (!typing) return;
    const timer = setInterval(
      () =>
        setState((now) => ({
          ...now,
          shown: Math.min(now.text.length, now.shown + 1),
        })),
      LETTER_MS,
    );
    return () => clearInterval(timer);
  }, [typing, text]);
  return {
    shown: text.slice(0, shown),
    typing,
    finish: () => setState({ text, shown: text.length }),
  };
}

/**
 * The dialogue box of the calendar (ADR 0044): it stands at the foot of the screen, over the
 * window and never over the whole page, like the talk of a farming game. The art, the colours and
 * the font are ours to use; nothing comes from a game.
 */
export function Talk({
  says,
  hint,
  step,
  answering = true,
  onClose,
  children,
}: {
  says: string;
  /** A small line under the sentence, in the letters of the site. */
  hint?: ReactNode;
  /** "3 de 10", when the talk has a length. */
  step?: string;
  /** The student is already talking: the focus follows. When the box opens on its own it does not. */
  answering?: boolean;
  /** What Esc does. */
  onClose: () => void;
  children: ReactNode;
}) {
  const { shown, typing, finish } = useTyping(says);
  const title = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (answering) title.current?.focus({ preventScroll: true });
  }, [says, answering]);
  // It has no focus when it opens on its own, and Esc has to reach it all the same.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]"))
        return;
      close.current();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div role="dialog" aria-labelledby="talk-says" className="talk">
      <div className="talk-frame">
        <div className="talk-box">
          <div className="talk-portrait" aria-hidden>
            <span className="talk-scene">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/calendar.png"
                alt=""
                className={typing ? "talking" : ""}
              />
            </span>
            <span className="talk-name">Gradear</span>
          </div>
          <div className="min-w-0 flex-1">
            <p
              id="talk-says"
              ref={title}
              tabIndex={-1}
              className="talk-says"
              onClick={finish}
            >
              <span className="sr-only">{says}</span>
              <span aria-hidden>
                {shown}
                {/* The rest keeps its place, so that the box does not grow while it talks. */}
                <span className="invisible">{says.slice(shown.length)}</span>
              </span>
            </p>
            {hint && <div className="mb-2 text-sm text-ink-muted">{hint}</div>}
            {children}
            {step && (
              <p className="mt-2 text-right text-xs text-ink-muted tabular-nums">
                {step}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The answers of the talk: one under the other, with the pointer of the game on the chosen one. */
export function Replies({
  options,
  wide = false,
}: {
  options: readonly {
    readonly label: string;
    readonly onPick: () => void;
    readonly quiet?: boolean;
  }[];
  /** Short answers stand side by side. */
  wide?: boolean;
}) {
  return (
    <ul className={wide ? "talk-replies talk-replies-wide" : "talk-replies"}>
      {options.map(({ label, onPick, quiet }) => (
        <li key={label}>
          <button
            type="button"
            className={quiet ? "talk-reply talk-reply-quiet" : "talk-reply"}
            onClick={() => {
              play("keep");
              onPick();
            }}
          >
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
}
