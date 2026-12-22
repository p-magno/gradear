import { useEffect, useSyncExternalStore } from "react";
import { clickSound, play, setSound, soundOn, subscribeSound } from "./play";

/** Whether the sound is on, and the button that turns it on or off. */
export function useSound() {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => false);
  function toggle() {
    setSound(!on);
    if (!on) play("keep");
  }
  return { on, toggle };
}

/** One listener for every button of the site; the window hears it after the button itself. */
export function useClickSounds(on: boolean) {
  useEffect(() => {
    if (!on) return;
    window.addEventListener("click", clickSound);
    return () => window.removeEventListener("click", clickSound);
  }, [on]);
}
