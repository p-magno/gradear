import { type RefObject, useEffect, useState } from "react";
import type { Section } from "../../engine/section";
import { type Outcome, askForMusic, playMusic } from "./play";
import { useSound } from "./use-sound";
import { DAY_LENGTH, SIGNATURE_LENGTH, weekMusic } from "./week-music";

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
  /** The recordings are on their way ("loading"), or what became of the music. */
  const [sound, setSound] = useState<"loading" | Outcome>("loading");
  const { on } = useSound();
  const [heard, setHeard] = useState(on);
  // The sound turned on on the way comes in at the start of the day on screen.
  if (heard !== on) {
    setHeard(on);
    setFrom(day ?? 0);
    setSound("loading");
  }
  if (walked.schedule !== schedule) {
    setWalked({ schedule, picks });
    setDay(null);
    setPlaying(false);
    setSound("loading");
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
  // The music is handed to the audio clock at once, so that the beat never waits for the screen.
  useEffect(() => {
    if (!playing || !on) return;
    return playMusic(weekMusic(walked.picks), from * DAY_LENGTH, (outcome) => {
      setSound(outcome);
      if (outcome !== "refused") return;
      // Another touch may be enough, so the week does not go by without it.
      setPlaying(false);
      if (from === 0) setDay(null);
    });
  }, [walked, from, playing, on]);
  /** The days wait for the first note; without sound they go by in silence. */
  const waiting = on && sound === "loading";
  useEffect(() => {
    if (!playing || day === null || waiting) return;
    const last = day === LAST_DAY;
    const timer = setTimeout(
      () => {
        if (!last) return setDay(day + 1);
        setPlaying(false);
        setDay(null);
      },
      (DAY_LENGTH + (last ? SIGNATURE_LENGTH : 0)) * 1000,
    );
    return () => clearTimeout(timer);
  }, [day, playing, on, waiting]);
  function toggle() {
    if (day === null) setDay(0);
    if (!playing) {
      askForMusic();
      setFrom(day ?? 0);
      setSound("loading");
    }
    setPlaying(!playing);
  }
  const told = on && (playing || sound === "refused");
  return { schedule, day, playing, toggle, sound: told ? sound : null };
}
