import {
  type ReactNode,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

/** The room the deck gives to the cards behind the one on top. */
export const TABLE = "lg:px-22 lg:py-3 xl:max-[85rem]:px-12";
export const CARD =
  "rounded-card border border-line bg-surface p-2 shadow-(--shadow-lift) [rotate:var(--tilt)] motion-reduce:[rotate:0deg] md:p-4";

const MAX_TILT = 8;
/** How much a card tilts, in degrees, when it is `x` pixels away from its place. */
const tiltOf = (x: number) => Math.max(-MAX_TILT, Math.min(MAX_TILT, x / 20));

/** A card `x` pixels away from its place, with the tilt that goes with it. */
export const placed = (x: number) => ({
  translate: x ? `${x}px 0` : undefined,
  ["--tilt" as string]: `${tiltOf(x)}deg`,
});

/** To the right when the week is kept, to the left when it is discarded. */
export type Side = 1 | -1;

/** A judged card on its way out: a picture, while the deck goes on without it. */
interface Gone {
  readonly id: number;
  /** Its place in the deck. */
  readonly index: number;
  readonly side: Side;
  /** How far the mouse had already taken it. */
  readonly x: number;
  /** Where the deck is, inside the section of the question. */
  readonly spot: Readonly<Record<"left" | "top" | "width", number>>;
  readonly face: ReactNode;
}

function Leaving({
  gone: { id, side, x, spot, face },
  onGone,
}: {
  gone: Gone;
  onGone: (id: number) => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slide = card.current!.animate(
      [
        { translate: `${x}px 0`, rotate: `${tiltOf(x)}deg`, opacity: 1 },
        // Solid as it was in the deck: its text would mix with the one of the next card.
        { opacity: 1, offset: 0.7 },
        {
          translate: `calc(${side * 100}% + ${x}px) 0`,
          rotate: `${side * MAX_TILT}deg`,
          opacity: 0,
        },
      ],
      { duration: 200, easing: "ease-out", fill: "forwards" },
    );
    slide.onfinish = () => onGone(id);
    return () => slide.cancel();
  }, [id, side, x, onGone]);
  return (
    <div
      className={`absolute ${TABLE}`}
      style={{ ...spot, left: `calc(var(--pad) + ${spot.left}px)` }}
    >
      <div ref={card} data-testid="leaving" className={CARD} style={placed(x)}>
        {face}
      </div>
    </div>
  );
}

/**
 * The cards on their way out of the deck. The decision never waits for them: `leave` only
 * sends the picture of a card away, and `back` drops it when the card is on top again.
 * `away` goes in the section of the question, which has to be `relative`.
 */
export function useLeaving(deck: RefObject<HTMLElement | null>) {
  const [cards, setCards] = useState<readonly Gone[]>([]);
  const sent = useRef(0);
  const onGone = useCallback(
    (id: number) => setCards((all) => all.filter((c) => c.id !== id)),
    [],
  );

  function leave(card: Pick<Gone, "index" | "side" | "x" | "face">) {
    const from = deck.current;
    const section = from?.closest("section");
    // Less motion, or a browser that cannot animate: the next card is simply there.
    if (
      !section ||
      typeof section.animate !== "function" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const { left, top, width } = from!.getBoundingClientRect();
    const origin = section.getBoundingClientRect();
    const spot = { left: left - origin.left, top: top - origin.top, width };
    sent.current += 1;
    const gone = { ...card, id: sent.current, spot };
    // The last one to go was under the others, and stays under them.
    setCards((all) => [gone, ...all]);
  }

  const back = (index: number) =>
    setCards((all) => all.filter((c) => c.index !== index));

  /**
   * Over what is said beside the deck, and cut at the edges of the panel: a card on its way out
   * does not make the page wider.
   */
  const away = cards.length > 0 && (
    <div
      aria-hidden
      inert
      className="absolute -inset-x-(--pad) inset-y-0 z-2 overflow-x-clip"
    >
      {cards.map((gone) => (
        <Leaving key={gone.id} gone={gone} onGone={onGone} />
      ))}
    </div>
  );
  return { away, leave, back };
}
