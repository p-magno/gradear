import { render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { PublishedCredits } from "../../src/app/planner/published-credits";

/** Tests mounting the planner without the server page use an invented publication. */
function Publication({ children }: { children: ReactNode }) {
  return <PublishedCredits value={32}>{children}</PublishedCredits>;
}

export function renderPlanner(ui: ReactElement) {
  return render(ui, { wrapper: Publication });
}
