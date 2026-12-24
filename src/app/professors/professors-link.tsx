import { useWorkspace } from "../planner/workspace";
import { hasChoice } from "./professors-panel";

/** The way back to the step from where the weeks are judged. */
export function ProfessorsLink() {
  const { request, go } = useWorkspace();
  if (!hasChoice(request?.candidates)) return null;
  return (
    <button
      type="button"
      onClick={() => go("professors")}
      className="min-h-11 w-full rounded-card border border-line bg-surface px-3 text-left text-sm font-semibold hover:bg-tint"
    >
      Preferir ou evitar docentes →
    </button>
  );
}
