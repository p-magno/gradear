import { travelMinutes } from "../adapters/unb/campus";
import { type PlanRequest, plan } from "./plan";

self.onmessage = ({ data }: MessageEvent<PlanRequest>) => {
  self.postMessage(plan(data, travelMinutes));
};
