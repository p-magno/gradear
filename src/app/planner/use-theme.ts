"use client";

import { useEffect, useSyncExternalStore } from "react";
import { startScene } from "../theme";

const listeners = new Set<() => void>();
const DARK = "(prefers-color-scheme: dark)";

function subscribe(listener: () => void) {
  listeners.add(listener);
  const device = matchMedia(DARK);
  device.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    device.removeEventListener("change", listener);
  };
}

function isDark(): boolean {
  const { theme } = document.documentElement.dataset;
  return theme ? theme === "dark" : matchMedia(DARK).matches;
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
