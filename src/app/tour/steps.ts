import type { Panel } from "../planner/choices";

export interface TourStep {
  readonly panel: Panel;
  readonly title: string;
  readonly text: string;
  /** The `data-tour` of what the step is about: it gets a frame and comes into view. */
  readonly mark: string;
}

/** What a student who has never seen the site needs, in the order of a real enrollment. */
export const STEPS: readonly TourStep[] = [
  {
    panel: "courses",
    mark: "search",
    title: "Comece pelas disciplinas",
    text: "Busque pelo nome ou pelo código. Embaixo de cada escolhida aparece o pré-requisito que falta. Já deixamos algumas de exemplo.",
  },
  {
    panel: "priorities",
    mark: "priorities",
    title: "Diga o que importa para você",
    text: "Suba o que faz diferença, como almoço livre ou dia sem aula. A nota de cada grade muda na hora.",
  },
  {
    panel: "guide",
    mark: "guide",
    title: "Descarte até achar a sua",
    text: "São três perguntas curtas. No Baralho, você guarda ou passa cada semana, e as guardadas ficam em um botão para comparar depois.",
  },
  {
    panel: "schedules",
    mark: "schedules",
    title: "Compare as melhores grades",
    text: "Elas vêm da maior nota para a menor, com o que estudantes disseram dos docentes. Marque duas ou três para ver lado a lado.",
  },
  {
    panel: "week",
    mark: "disc",
    title: "Ouça a sua semana",
    text: "Toque em Disco. Cada sulco é um critério da nota. Gire o disco e use Tocar a grade: a semana vira música.",
  },
  {
    panel: "week",
    mark: "details",
    title: "Leve para a matrícula",
    text: "Aqui ficam as turmas, as salas e a avaliação dos docentes. Logo acima, ponha a grade no calendário ou baixe a imagem.",
  },
];
