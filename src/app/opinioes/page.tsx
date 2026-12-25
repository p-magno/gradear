import type { Metadata } from "next";
import Link from "next/link";
import { AVALIAUNB, AVALIAUNB_URL } from "../../adapters/unb/reviews";
import { CORRECTION_URL } from "../footer";
import { pageTitle } from "../site";

export const metadata: Metadata = {
  title: pageTitle("De onde vêm as opiniões"),
};

const SOURCES: readonly { name: string; text: string; href?: string }[] = [
  {
    name: "UnDb",
    text: "Site de avaliação de disciplinas e docentes da UnB.",
  },
  {
    name: AVALIAUNB,
    href: AVALIAUNB_URL,
    text: "Site público em que estudantes da UnB avaliam docentes, feito por um grupo de Métodos de Desenvolvimento de Software. Usamos as notas de didática e dificuldade e os comentários reescritos, sempre com o nome do site ao lado.",
  },
  {
    name: "Planilha de avaliações do @UnBGeral",
    text: "Respostas de estudantes sobre as aulas.",
  },
  {
    name: "Grupos de WhatsApp de estudantes",
    text: "Mensagens sobre aulas, reescritas sem o nome de quem escreveu. Como isso é feito está em Privacidade.",
  },
  {
    name: "Perguntas do próprio Gradear",
    text: "Respostas de quem quis contar aqui como foram as aulas, depois de abrir o histórico ou na página “Avaliar um docente”.",
  },
];

const RULES = [
  "A nota de didática junta as cinco fontes, e cada avaliação vale o mesmo. A mesma pessoa pode ter respondido em mais de um lugar.",
  "Uma fonte só entra na nota de um docente numa disciplina a partir de três respostas. Com menos, o site diz só quantas avaliações há.",
  "Nas perguntas do Gradear, qualquer pessoa pode responder, com ou sem abrir o histórico, e cada resposta vale o mesmo. O site diz quantas vieram sem histórico e não tem como conferir quem cursou a disciplina.",
  "Docente sem avaliação conta como neutro na nota da grade: nunca perde pontos por isso.",
  "Em “Dificuldade equilibrada”, uma disciplina é difícil quando a opinião média passa de 60% de dificuldade ou quando menos de 60% passaram, nos números oficiais da UnB com pelo menos 30 estudantes, sem contar os trancamentos. Basta uma das duas; sem nenhuma, a disciplina é neutra.",
  "A taxa de um docente e a provisória só aparecem para informar: não mudam a nota da grade.",
  "Os comentários são reescritos por IA para não identificar ninguém e só aparecem depois de aprovados. Quando não há nenhum, uma frase de palavras fixas conta as respostas fechadas da planilha, sem IA e sem aprovação uma a uma.",
  "Cada comentário diz de quantos relatos veio. Os dados do site não dizem quem escreveu, então dois relatos podem ser da mesma pessoa.",
  "Na planilha e nos grupos, a opinião sobre um docente pode aparecer também em outras disciplinas dele. Por isso, uma frase sobre prova ou lista pode ter vindo de outra matéria. No UnDb, no AvaliaUnB e nas perguntas do Gradear, ela fica só na disciplina avaliada.",
  "Quando estudantes discordam, o baralho mostra um comentário de cada lado.",
];

export default function Opinions() {
  return (
    <main className="mx-auto my-4 w-full max-w-2xl rounded-[25px] bg-surface px-5 py-8 shadow-[var(--shadow-window)] md:my-8 md:px-8">
      <Link href="/" className="text-sm text-accent underline">
        ← Voltar para as grades
      </Link>
      <h1 className="mt-4 text-2xl font-bold">De onde vêm as opiniões</h1>
      <p className="mt-2 text-ink-muted">
        O que você lê sobre um docente foi contado por estudantes. Aqui está
        onde, e como vira uma nota.
      </p>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">As fontes</h2>
        <dl className="mt-2 space-y-3">
          {SOURCES.map(({ name, text, href }) => (
            <div key={name}>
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
              <dd className="text-ink-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Como lemos</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </section>
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Ajudar ou corrigir</h2>
        {process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE === "1" && (
          <p className="mt-2">
            Já teve aula com um docente?{" "}
            <Link
              href="/avaliar"
              className="font-semibold text-accent underline"
            >
              Avalie aqui
            </Link>
            , sem conta e sem abrir o histórico.
          </p>
        )}
        <p className="mt-2">
          Já fez a disciplina?{" "}
          <a
            href="https://undb.app.br"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-accent underline"
          >
            Avalie no UnDb
          </a>
          : a nota também chega aqui. Se algo estiver errado sobre você ou sobre
          um docente,{" "}
          <a
            href={CORRECTION_URL}
            className="font-semibold text-accent underline"
          >
            peça a correção
          </a>
          .
        </p>
      </section>
    </main>
  );
}
