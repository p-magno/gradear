import { type ReactNode, useEffect, useId, useRef } from "react";

/** A modal over the screen: Esc and "Fechar" leave it, and the focus goes back. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    const before = document.activeElement;
    if (element && !element.open) {
      if (element.showModal) element.showModal();
      else element.setAttribute("open", "");
    }
    return () => {
      element?.close?.();
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      // The event of a close that was undone by opening it again (development) is stale.
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[88dvh] w-[min(94vw,44rem)] overflow-y-auto rounded-card border border-line-strong bg-surface p-4 text-ink shadow-lg backdrop:bg-black/50"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 id={id} className="text-xl font-bold">
          {title}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-control border border-line px-3 text-sm font-semibold hover:bg-tint"
        >
          Fechar
        </button>
      </div>
      {children}
    </dialog>
  );
}
