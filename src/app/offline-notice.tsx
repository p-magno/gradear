"use client";

import { useSyncExternalStore } from "react";
import { offlineNotice } from "../pwa/offline";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function OfflineNotice({ collectedAt }: { collectedAt: string }) {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <p
      className="mt-4 rounded-card border border-dashed border-mid bg-mid-soft p-3 text-sm font-medium text-mid"
      role="status"
    >
      {offlineNotice(collectedAt)}
    </p>
  );
}
