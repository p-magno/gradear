"use client";

import { type ReactNode, useEffect, useState } from "react";
import { KNOWN_CAMPUSES } from "../../adapters/unb/campus";
import { SITE_NAME } from "../site";
import {
  Crumb,
  Icon,
  MenuDialog,
  PANEL_LABELS,
  Rail,
  SCREENS,
  SidePanel,
} from "./navigation";
import { BrandMark } from "./brand-mark";
import { scheduleKey } from "./schedule-list";
import { ScoreButton } from "./score";
import { SoundButton } from "../sound/sound-button";
import { useClickSounds, useSound } from "../sound/use-sound";
import { Tour } from "../tour/tour";
import { useTour } from "../tour/use-tour";
import { useTheme } from "./use-theme";
import { useWorkspace } from "./workspace";

/** Typing in a field, a dialog or the talk of the calendar keeps the shortcuts quiet. */
function typing(target: EventTarget | null): boolean {
  return (
    document.querySelector("dialog[open], .talk") !== null ||
    (target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)))
  );
}

/** The window over the cerrado: rail, left panel, header and the screen of the moment. */
export function Window({
  equivalents,
  children,
}: {
  equivalents: boolean;
  children: ReactNode;
}) {
  const {
    offering,
    sample,
    choices,
    choose,
    panel,
    go,
    schedules,
    open,
    rank,
    looks,
    names,
    searching,
  } = useWorkspace();
  const { dark, toggle } = useTheme();
  useClickSounds(useSound().on);
  const tour = useTour();
  const [menu, setMenu] = useState(false);
  const campuses = KNOWN_CAMPUSES.filter((campus) =>
    offering.courses.some((c) => c.sections.some((s) => s.campus === campus)),
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        typing(event.target)
      )
        return;
      const screen = SCREENS[Number(event.key) - 1];
      if (screen) {
        go(screen.panel);
        return;
      }
      if (
        (event.key === "ArrowDown" || event.key === "ArrowUp") &&
        panel === "week" &&
        open
      ) {
        const at = schedules.indexOf(open);
        const next = schedules[at + (event.key === "ArrowDown" ? 1 : -1)];
        if (next) {
          event.preventDefault();
          choose({ selected: scheduleKey(next) });
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go, choose, panel, open, schedules]);

  const toStart = () => go(choices.wanted.length ? "guide" : "start");
  const side = {
    active: panel,
    go,
    term: offering.term,
    collectedAt: offering.collectedAt,
    campuses: campuses.length > 1,
    equivalents,
    hasChosen: choices.selected !== null,
    onTour: tour.start,
    open: open
      ? {
          rank,
          sections: open.picks.map(({ course, id }) => ({
            course,
            id,
            name: names.get(course) ?? course,
            color: looks.get(course)?.color ?? 7,
          })),
        }
      : null,
  };
  const themeButton = (
    <button
      type="button"
      aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}
      onClick={toggle}
      className="phone-only size-11 items-center justify-center rounded-control hover:bg-tint"
    >
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
  return (
    <div className="window">
      <SidePanel {...side} />
      <header className="topbar">
        <button
          type="button"
          aria-label="Abrir o menu"
          onClick={() => setMenu(true)}
          className="mobile-only size-11 items-center justify-center rounded-control hover:bg-tint"
        >
          <Icon name="menu" />
        </button>
        <h1 className="brand-mark">
          <BrandMark className="mobile-only size-7" />
          <span className="brand-word">{SITE_NAME}</span>
        </h1>
        <Crumb term={offering.term} label={PANEL_LABELS[panel]} />
        {sample && (
          <span className="shrink rounded-full border border-dashed border-mid bg-mid-soft px-2 py-0.5 text-[10px] leading-tight font-medium text-mid md:whitespace-nowrap md:text-xs">
            dados de exemplo
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {open && (
            <ScoreButton
              schedule={open}
              rank={rank}
              onPriorities={() => go("priorities")}
            />
          )}
          <SoundButton className="flex size-11" />
          {themeButton}
        </div>
      </header>
      <MenuDialog shown={menu} onClose={() => setMenu(false)} {...side} />
      <main
        className="content"
        aria-labelledby="panel-title"
        aria-busy={searching}
      >
        {children}
        <Tour />
      </main>
      <Rail
        active={panel}
        go={go}
        onPath={toStart}
        dark={dark}
        onTheme={toggle}
      />
    </div>
  );
}
