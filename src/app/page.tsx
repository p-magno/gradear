import { publishedLimit } from "../curriculum/published-limit";
import { Planner } from "./planner/planner";
import { PublishedCredits } from "./planner/published-credits";

export default function Home() {
  return (
    <PublishedCredits value={publishedLimit()}>
      <Planner />
    </PublishedCredits>
  );
}
