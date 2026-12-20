import { travelMinutes } from "../adapters/unb/campus";
import { type PlanRequest, plan } from "./plan";

/** Longer than this, the student is better served by an answer that says there is more. */
const PATIENCE = 2_500;

self.onmessage = ({ data }: MessageEvent<PlanRequest>) => {
  const start = performance.now();
  const outOfTime = () => performance.now() - start > PATIENCE;
  self.postMessage(plan(data, travelMinutes, outOfTime));
};
