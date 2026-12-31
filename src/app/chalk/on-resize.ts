/**
 * Calls back now and whenever one of the elements changes its size, comes to the screen or leaves
 * it, and says whether the first one is on it. Returns how to stop. A browser that cannot tell
 * gets the first call only, as if everything were on the screen.
 */
export function onResize(
  elements: readonly Element[],
  then: (visible: boolean) => void,
): () => void {
  if (typeof ResizeObserver === "undefined") {
    then(true);
    return () => {};
  }
  const tell = () => then(elements[0].getClientRects().length > 0);
  tell();
  const watch = new ResizeObserver(tell);
  elements.forEach((element) => watch.observe(element));
  return () => watch.disconnect();
}
