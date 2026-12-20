/** Where each of the five stages sits along the funnel, in a drawing 100 wide and 40 high. */
const XS = [10, 30, 50, 70, 90] as const;
const MIDDLE = 20;
const THINNEST = 2.5;
const THICKEST = 17;

/** Half the height of the funnel for `n` Schedules: the logarithm, so 1 stays visible. */
export function halfHeight(n: number, total: number): number {
  return (
    THINNEST +
    (THICKEST * Math.log(Math.max(1, n))) / Math.log(Math.max(2, total))
  );
}

const point = (x: number, y: number) => `${x},${y}`;

/**
 * The polygon of the stages up to `stage`, and a dashed one that shows the road ahead.
 * `counts[i]` is null for the stages not reached.
 */
export function funnelPoints(
  counts: readonly (number | null)[],
  stage: number,
  total: number,
): { solid: string; ghost: string } {
  const heights = counts.map((n) => (n === null ? 0 : halfHeight(n, total)));
  const top = [point(0, MIDDLE - heights[0])];
  const bottom = [point(0, MIDDLE + heights[0])];
  for (let i = 0; i <= stage; i++) {
    top.push(point(XS[i], MIDDLE - heights[i]));
    bottom.push(point(XS[i], MIDDLE + heights[i]));
  }
  const ghost =
    stage < XS.length - 1
      ? [
          point(XS[stage], MIDDLE - heights[stage]),
          point(100, MIDDLE - THINNEST),
          point(100, MIDDLE + THINNEST),
          point(XS[stage], MIDDLE + heights[stage]),
        ].join(" ")
      : "";
  return { solid: [...top, ...bottom.reverse()].join(" "), ghost };
}
