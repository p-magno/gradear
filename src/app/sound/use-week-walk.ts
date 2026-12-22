import { useEffect, useState } from "react";
import type { Section } from "../../engine/section";
import { DAY_LENGTH, dayNotes } from "./notes";
import { playNotes } from "./play";

const LAST_DAY = 5;

/** Goes through the week, a day at a time, with its notes when the sound is on. */
export function useWeekWalk(picks: readonly Section[]) {
  /** The day it is on, also while it is paused; null before it starts and after it ends. */
  const [day, setDay] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || day === null) return;
    const stop = playNotes(dayNotes(picks, day));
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
  }, [picks, day, playing]);
  function toggle() {
    if (day === null) setDay(0);
    setPlaying(!playing);
  }
  return { day, playing, toggle };
}
