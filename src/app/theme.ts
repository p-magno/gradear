/**
 * Sets the theme the student chose and the scenery of the hour on the page: `data-theme` is the
 * choice (none follows the device) and `data-scene` is day, dusk (16h to 18h59) or night.
 * It also runs as an inline script before the first paint, so it must not use anything outside.
 */
export function startScene() {
  const root = document.documentElement;
  let chosen: string | null = null;
  try {
    chosen = localStorage.getItem("gradear-theme");
  } catch {
    // Blocked storage: what the student picked lives only on the page, so keep it.
    chosen = root.dataset.theme ?? null;
  }
  if (chosen === "light" || chosen === "dark") root.dataset.theme = chosen;
  else delete root.dataset.theme;
  const dark = chosen
    ? chosen === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  const hour = new Date().getHours();
  root.dataset.scene = dark
    ? "night"
    : hour >= 16 && hour < 19
      ? "dusk"
      : "day";
}

export const SCENE_SCRIPT = `(${startScene.toString()})()`;
