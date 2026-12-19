import { reportFailure } from "./health";

export function onRequestError() {
  reportFailure("server");
}
