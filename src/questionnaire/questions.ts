const yes = { value: "yes", label: "Sim" } as const;
const no = { value: "no", label: "Não" } as const;
const ease = [
  { value: "easy", label: "Fácil" },
  { value: "medium", label: "Médio" },
  { value: "hard", label: "Difícil" },
] as const;

export const QUESTIONS = [
  {
    id: "teaching",
    label: "Didática",
    options: [
      { value: 1, label: "1" },
      { value: 2, label: "2" },
      { value: 3, label: "3" },
      { value: 4, label: "4" },
      { value: 5, label: "5" },
    ],
  },
  { id: "recommend", label: "Recomendaria?", options: [yes, no] },
  { id: "passEase", label: "Passar é", options: ease },
  { id: "ssEase", label: "Tirar SS é", options: ease },
  {
    id: "fairExams",
    label: "As provas cobram o que foi dado em aula?",
    options: [yes, { value: "partly", label: "Em parte" }, no],
  },
  {
    id: "classEnd",
    label: "As aulas terminam",
    options: [
      { value: "onTime", label: "No horário" },
      { value: "early", label: "Antes" },
      { value: "late", label: "Depois" },
    ],
  },
  {
    id: "attendance",
    label: "Faz chamada?",
    options: [yes, { value: "sometimes", label: "Às vezes" }, no],
  },
  {
    id: "studyHours",
    label: "Horas de estudo por semana fora da aula",
    options: [
      { value: "upTo2", label: "até 2h" },
      { value: "2to5", label: "2 a 5h" },
      { value: "over5", label: "mais de 5h" },
    ],
  },
  {
    id: "materialEnough",
    label: "Material e provas antigas bastam?",
    options: [yes, no],
  },
  { id: "tutor", label: "Monitoria?", options: [yes, no] },
] as const;

export const COMMENT_MAX = 1000;
export const COMMENT_HINT =
  "Opcional. Conte como foram as aulas. Sobre a conduta do professor, só relato do que aconteceu.";

export type Answers = {
  [Q in (typeof QUESTIONS)[number] as Q["id"]]: Q["options"][number]["value"];
};

export function validateAnswers(input: unknown): Answers | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const keys = Object.keys(input);
  if (keys.length !== QUESTIONS.length) return null;
  const answers = input as Answers;
  return QUESTIONS.every(
    ({ id, options }) =>
      keys.includes(id) && options.some(({ value }) => answers[id] === value),
  )
    ? answers
    : null;
}

export function validateComment(input: unknown): string | undefined | null {
  if (input === undefined) return undefined;
  if (typeof input !== "string" || input.length > COMMENT_MAX) return null;
  return input.trim() || undefined;
}
