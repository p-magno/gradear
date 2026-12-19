import { spawnPlanWorker } from "./planner/planner";
import { keepLoaded, warmPlanner } from "./pwa/keep";
import { registerServiceWorker } from "./pwa/register";

let lastReport = -Infinity;
function signalFailure() {
  const now = Date.now();
  if (now - lastReport < 60000) return;
  lastReport = now;
  void fetch("/api/client-error", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    headers: { "x-gradear-event": "error" },
  }).catch(() => undefined);
}
window.addEventListener("error", signalFailure);
window.addEventListener("unhandledrejection", signalFailure);
registerServiceWorker(
  navigator,
  window,
  process.env.NODE_ENV,
  (controller) =>
    void keepLoaded(
      controller,
      performance.getEntriesByType("resource"),
      location.origin,
      () => warmPlanner(spawnPlanWorker),
    ),
);
export {};
