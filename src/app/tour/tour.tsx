"use client";

import { useEffect, useRef } from "react";
import { useWorkspace } from "../planner/workspace";
import { STEPS } from "./steps";
import { useTour } from "./use-tour";

/** Three seconds, 50 ms at a time. */
const TRIES = 60;

const quiet =
  "min-h-11 rounded-control border border-line bg-surface px-3 text-sm font-semibold hover:bg-tint";

/**
 * A card at the foot of the screen, with one step at a time. The screen behind it is the real one
 * and works: the student may try what the step says before going on.
 */
export function Tour() {
  const { on, step, borrowed, move, renew, end } = useTour();
  const { panel, open } = useWorkspace();
  const title = useRef<HTMLHeadingElement>(null);
  const card = useRef<HTMLElement>(null);
  const { title: name, text, lent, mark, panel: home } = STEPS[step];
  const ready = !!open;

  // After the panel took the focus and went to the top, as every change of panel does.
  useEffect(() => {
    if (!on) return;
    const wait = setTimeout(() =>
      title.current?.focus({ preventScroll: true }),
    );
    return () => clearTimeout(wait);
  }, [on, step]);
  useEffect(() => {
    if (!on || panel !== home) return;
    let target: Element | null = null;
    let tries = 0;
    // The deck only comes after a search, so the target may take a moment to exist.
    const wait = setInterval(() => {
      target = document.querySelector(`[data-tour="${mark}"]`);
      tries += 1;
      if (!target && tries < TRIES) return;
      clearInterval(wait);
      target?.setAttribute("data-tour-on", "");
      // A long list is shown from its beginning; anything else, away from the card.
      const tall = (target?.getBoundingClientRect().height ?? 0) > 300;
      target?.scrollIntoView?.({ block: tall ? "start" : "center" });
      // On a small phone the card takes the middle too.
      const foot = card.current?.getBoundingClientRect().top ?? Infinity;
      if (target && target.getBoundingClientRect().bottom > foot)
        target.scrollIntoView?.({ block: "start" });
    }, 50);
    return () => {
      clearInterval(wait);
      target?.removeAttribute("data-tour-on");
    };
  }, [on, mark, panel, home, ready]);

  // After any change: it only acts when a campus of the example was turned away.
  useEffect(renew);

  if (!on) return null;
  const last = step === STEPS.length - 1;
  return (
    <section
      ref={card}
      aria-labelledby="tour-title"
      className="sticky bottom-0 z-20 mx-auto mt-6 max-w-[560px] rounded-card border-2 border-accent bg-surface p-3 shadow-(--shadow-window) md:p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p id="tour-count" className="text-xs font-bold text-accent">
            {step + 1} de {STEPS.length}
          </p>
          <h3
            id="tour-title"
            ref={title}
            tabIndex={-1}
            aria-describedby="tour-count tour-text"
            className="text-lg leading-tight font-bold"
          >
            {name}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => end("leave")}
          className="min-h-11 shrink-0 px-2 text-sm font-semibold text-ink-muted hover:text-ink"
        >
          Sair
        </button>
      </div>
      <p id="tour-text" className="text-sm text-ink-muted md:mt-1">
        {text}
        {borrowed && lent && ` ${lent}`}
      </p>
      <div className="mt-2 flex flex-wrap justify-end gap-2 md:mt-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => move(step - 1)}
            className={quiet}
          >
            Voltar
          </button>
        )}
        {panel !== home && (
          <button type="button" onClick={() => move(step)} className={quiet}>
            Ir para esta tela
          </button>
        )}
        {!last && (
          <button
            type="button"
            onClick={() => move(step + 1)}
            className="primary"
          >
            Próximo
          </button>
        )}
        {last && borrowed && (
          <button type="button" onClick={() => end("keep")} className={quiet}>
            Ficar com o exemplo
          </button>
        )}
        {last && (
          <button type="button" onClick={() => end("done")} className="primary">
            {borrowed ? "Começar com as minhas" : "Montar a minha grade"}
          </button>
        )}
      </div>
    </section>
  );
}
