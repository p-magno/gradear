import { useSound } from "./use-sound";

/** The same button on the header, on the menu bar and beside the record. */
export function SoundButton({
  className,
  label = false,
}: {
  className: string;
  /** Writes "Som" beside the drawing. */
  label?: boolean;
}) {
  const { on, toggle } = useSound();
  return (
    <button
      type="button"
      aria-label="Som do site"
      aria-pressed={on}
      title={on ? "Desligar o som" : "Ligar o som"}
      onClick={toggle}
      className={`items-center justify-center gap-2 rounded-control hover:bg-tint aria-pressed:bg-accent-soft aria-pressed:text-accent ${className}`}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-[22px] shrink-0 fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]"
      >
        <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500Z" />
        {on ? (
          <path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />
        ) : (
          <path d="M16 9.500l5 5M21 9.500l-5 5" />
        )}
      </svg>
      {label && "Som"}
    </button>
  );
}
