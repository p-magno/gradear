import { type RefObject, useEffect, useState } from "react";
import type { Section } from "../../engine/section";
import { DAY_LENGTH, dayNotes } from "./notes";
import { playNotes } from "./play";

const LAST_DAY = 5;

/** The sections and their times: the search makes new objects for the same schedule. */
function identityOf(picks: readonly Section[]): string {
  return picks.map(({ course, id }) => `${course}-${id}`).join();
}

/**
 * Goes through the week, a day at a time, with its notes when the sound is on. Another schedule
 * starts from the beginning, and leaving the panel of the record pauses it.
 */
export function useWeekWalk(
  picks: readonly Section[],
  shown: RefObject<Element | null>,
) {
  const schedule = identityOf(picks);
  const [walked, setWalked] = useState({ schedule, picks });
  /** The day it is on, also while it is paused; null before it starts and after it ends. */
  const [day, setDay] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  if (walked.schedule !== schedule) {
    setWalked({ schedule, picks });
    setDay(null);
    setPlaying(false);
  }
  useEffect(() => {
    const panel = shown.current?.closest("[role=region]");
    if (!playing || !panel) return;
    const watch = new MutationObserver(() => {
      if (panel.hasAttribute("hidden")) setPlaying(false);
    });
    watch.observe(panel, { attributeFilter: ["hidden"] });
    return () => watch.disconnect();
  }, [playing, shown]);
  useEffect(() => {
    if (!playing || day === null) return;
    const stop = playNotes(dayNotes(walked.picks, day));
    const timer = setTimeout(() => {
      if (day < LAST_DAY) setDay(day + 1);
      else {
        setPlaying(false);
        setDay(null);
      }
    }, DAY_LENGTH * 1000);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [walked, day, playing]);
  function toggle() {
    if (day === null) setDay(0);
    setPlaying(!playing);
  }
  return { day, playing, toggle };
}
