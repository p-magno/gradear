interface Navigator {
  serviceWorker?: {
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

/** Only in production: in development a cached file would hide the edit you just made. */
export function registerServiceWorker(
  navigator: Navigator,
  page: Page,
  environment: string | undefined,
): void {
  if (environment !== "production" || !navigator.serviceWorker) return;
  const { serviceWorker } = navigator;
  const register = () =>
    void serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => undefined);
  if (page.document.readyState === "complete") register();
  else page.addEventListener("load", register);
}
