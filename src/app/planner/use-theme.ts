"use client";

import { useEffect, useSyncExternalStore } from "react";
import { startScene } from "../theme";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The site opens light; it is dark only when the student picked the dark theme. */
function isDark(): boolean {
  return document.documentElement.dataset.theme === "dark";
}

/** The theme on the page, the button that flips it, and a scenery that follows the clock. */
export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  useEffect(() => {
    startScene();
    const timer = setInterval(startScene, 60_000);
    return () => clearInterval(timer);
  }, []);
  function toggle() {
    try {
      localStorage.setItem("gradear-theme", dark ? "light" : "dark");
    } catch {
      // Blocked storage: `startScene` then reads the choice from the page.
    }
    document.documentElement.dataset.theme = dark ? "light" : "dark";
    startScene();
    listeners.forEach((listener) => listener());
  }
  return { dark, toggle };
}
