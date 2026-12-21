import type { Asked } from "./eligible";

const KEY = "gradear.questionnaire";
const empty: Asked = { never: false, snoozed: [], answered: [] };

function strings(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

export function loadAsked(): Asked {
  try {
    const { never, snoozed, answered } = JSON.parse(
      localStorage.getItem(KEY) ?? "{}",
    );
    if (typeof never === "boolean" && strings(snoozed) && strings(answered))
      return { never, snoozed, answered };
  } catch {
    // Storage may be blocked or contain malformed JSON.
  }
  return empty;
}

export function saveAsked(asked: Asked): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(asked));
  } catch {
    // Keep the questionnaire usable when storage is blocked.
  }
}
