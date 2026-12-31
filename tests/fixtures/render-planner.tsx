import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { PublishedCredits } from "../../src/app/planner/published-credits";

/** Tests mounting the planner without the server page use an invented publication. */
export function renderPlanner(ui: ReactElement) {
  return render(<PublishedCredits value={32}>{ui}</PublishedCredits>);
}
