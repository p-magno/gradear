import { type RefObject, useEffect, useState } from "react";
import type { Section } from "../../engine/section";
import { DAY_LENGTH, TAIL, dayNotes } from "./notes";
import { playNotes } from "./play";
import { useSound } from "./use-sound";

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
  /** Where the sound starts when it plays: the first day, or the one it was paused on. */
  const [from, setFrom] = useState(0);
  const { on } = useSound();
  const [heard, setHeard] = useState(on);
  // The sound turned on on the way comes in at the start of the day on screen.
  if (heard !== on) {
    setHeard(on);
    setFrom(day ?? 0);
  }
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
  // The days are handed to the audio clock together, so that the beat never waits for the screen.
  useEffect(() => {
    if (!playing || !on) return;
    const days = Array.from({ length: LAST_DAY + 1 - from }, (_, i) =>
      dayNotes(walked.picks, from + i).map((note) => ({
        ...note,
        at: note.at + i * DAY_LENGTH,
      })),
    );
    return playNotes(days.flat());
  }, [walked, from, playing, on]);
  useEffect(() => {
    if (!playing || day === null) return;
    const last = day === LAST_DAY;
    const timer = setTimeout(
      () => {
        if (!last) return setDay(day + 1);
        setPlaying(false);
        setDay(null);
      },
      (DAY_LENGTH + (last ? TAIL : 0)) * 1000,
    );
    return () => clearTimeout(timer);
  }, [day, playing, on]);
  function toggle() {
    if (day === null) setDay(0);
    if (!playing) setFrom(day ?? 0);
    setPlaying(!playing);
  }
  return { day, playing, toggle };
}
