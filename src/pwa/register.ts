interface Controller {
  readonly state: string;
  addEventListener(name: "statechange", run: () => void): void;
  postMessage(message: unknown): void;
}

interface Navigator {
  serviceWorker?: {
    controller?: Controller | null;
    addEventListener?(name: "controllerchange", run: () => void): void;
    register(
      script: string,
      options: { scope: string; updateViaCache: "none" },
    ): Promise<unknown>;
  };
}

interface Page {
  document: { readyState: string };
  addEventListener(name: "load", run: () => void): void;
}

/**
 * Only on the real site: in development a cached file would hide the edit you just made, and a
 * Vercel preview is also a production build but must not install a worker for the real domain's users.
 * Without Vercel (local `next start`) the variable is empty.
 */
export function shouldRegister(
  nodeEnv: string | undefined,
  vercelEnv: string | undefined,
): boolean {
  return nodeEnv === "production" && (!vercelEnv || vercelEnv === "production");
}

export function registerServiceWorker(
  navigator: Navigator,
  page: Page,
  enabled: boolean,
  onControlled?: (controller: Controller) => void,
): void {
  if (!enabled || !navigator.serviceWorker) return;
  const { serviceWorker } = navigator;
  const register = () =>
    void serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => {
        const tell = () => {
          const { controller } = serviceWorker;
          if (controller) whenActivated(controller, onControlled);
        };
        // The first visit has no controller until the new worker claims the page, and an update
        // brings another one, whose cache starts without what this page loaded.
        serviceWorker.addEventListener?.("controllerchange", tell);
        tell();
      })
      .catch(() => undefined);
  if (page.document.readyState === "complete") register();
  else page.addEventListener("load", register);
}

/** A new worker controls the page a moment before it drops the caches of the build before. */
function whenActivated(
  controller: Controller,
  run?: (controller: Controller) => void,
): void {
  const check = () => {
    if (controller.state === "activated") run?.(controller);
  };
  controller.addEventListener("statechange", check);
  check();
}
