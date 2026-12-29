"use client";
import {
  AVALIAUNB,
  AVALIAUNB_URL,
  type SourceId,
} from "../../adapters/unb/reviews";
import { useTerm } from "../planner/use-term";

const SOURCES: readonly {
  id: SourceId;
  name: string;
  text: string;
  href?: string;
}[] = [
  {
    id: "undb",
    name: "UnDb",
    text: "Site de avaliação de disciplinas e docentes da UnB.",
  },
  {
    id: "avaliaunb",
    name: AVALIAUNB,
    href: AVALIAUNB_URL,
    text: "Site público em que estudantes da UnB avaliam docentes, feito por um grupo de Métodos de Desenvolvimento de Software. Usamos as notas de didática e dificuldade e os comentários reescritos, sempre com o nome do site ao lado.",
  },
  {
    id: "spreadsheet",
    name: "Planilha de avaliações do @UnBGeral",
    text: "Respostas de estudantes sobre as aulas.",
  },
  {
    id: "groups",
    name: "Grupos de WhatsApp de estudantes",
    text: "Mensagens sobre aulas, reescritas sem o nome de quem escreveu. Como isso é feito está em Privacidade.",
  },
  {
    id: "questionnaire",
    name: "Perguntas do próprio Gradear",
    text: "Respostas de quem quis contar aqui como foram as aulas, depois de abrir o histórico ou na página “Avaliar um docente”.",
  },
];

/** "2026-12-27" as "27/12/2026". Nothing for a date nobody can read. */
function describeDay(day = ""): string | null {
  const [, year, month, date] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day) ?? [];
  return year ? `${date}/${month}/${year}` : null;
}

/** Where the opinions come from, each with the day it was last read (ADR 0059). */
export function Sources() {
  const state = useTerm();
  const readings = state.status === "ready" ? state.reviews.readings : null;
  return (
    <dl className="mt-2 space-y-3">
      {SOURCES.map(({ id, name, text, href }) => {
        const day = describeDay(readings?.get(id));
        return (
          <div key={id}>
            <dt className="font-semibold">
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent underline"
                >
                  {name}
                </a>
              ) : (
                name
              )}
            </dt>
            <dd className="text-ink-muted">
              {text}
              {day && (
                <>
                  {" "}
                  <span className="whitespace-nowrap">
                    Última leitura: {day}.
                  </span>
                </>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
