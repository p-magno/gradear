import type { Panel } from "../planner/choices";

export interface TourStep {
  readonly panel: Panel;
  readonly title: string;
  readonly text: string;
  /** The `data-tour` of what the step is about: it gets a frame and comes into view. */
  readonly mark: string;
  /** The path opens on the deck, and not on its first question. */
  readonly deck?: true;
  /** Added to the text when the example courses are on the list. */
  readonly lent?: string;
}

/** What a student who has never seen the site needs, in the order of a real enrollment (ADR 0043). */
export const STEPS: readonly TourStep[] = [
  {
    panel: "start",
    mark: "past",
    title: "Conte o que você já cursou",
    text: "Abra o PDF do histórico do SIGAA ou marque à mão. Ele é lido no seu aparelho. É calouro? Pule este passo.",
  },
  {
    panel: "courses",
    mark: "search",
    title: "Escolha o que quer pegar agora",
    text: "Aqui entram só as disciplinas deste semestre: busque por nome ou toque em “Quero pegar” no que falta no seu curso.",
    lent: "Deixamos algumas de exemplo.",
  },
  {
    // The frame stays on the campuses: the panel of equivalents is empty when no course has one.
    panel: "campus",
    mark: "campus",
    title: "Decida onde aceita estudar",
    text: "Marque os campi em que aceita aulas. Se houver equivalente com turma em outro campus, “Quero pegar” mostra qual é, e ela só entra se você aceitar.",
  },
  {
    panel: "priorities",
    mark: "priorities",
    title: "Diga o que importa para você",
    text: "Suba o que faz diferença, como dia livre ou docentes bem avaliados. Docente sem avaliação conta como neutro, nunca contra.",
  },
  {
    panel: "guide",
    mark: "deck",
    deck: true,
    title: "Passe as semanas como cartas",
    text: "Cada carta é uma semana inteira, com o que estudantes dizem dos docentes. Guarde as que gostar e compare depois.",
  },
  {
    panel: "week",
    mark: "disc",
    title: "Ouça a sua semana",
    text: "Toque em Disco e depois em Tocar a grade: cada aula entra no seu horário, e a semana vira música.",
  },
  {
    panel: "ready",
    mark: "codes",
    title: "Leve para o SIGAA",
    text: "Copie os códigos das turmas, ponha a grade no calendário ou baixe a imagem. A matrícula é feita no SIGAA.",
  },
];
