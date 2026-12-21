import type { Metadata } from "next";
import Link from "next/link";
import { CORRECTION_URL } from "../footer";
import { pageTitle } from "../site";

export const metadata: Metadata = { title: pageTitle("Privacidade") };

export { CORRECTION_URL };

const SECTIONS = [
  {
    title: "O que fica no seu aparelho",
    items: [
      "As disciplinas, prioridades, turmas fixadas, grades favoritas e a matriz do curso que você escolher à mão ficam no endereço da página, depois do #, e na memória deste navegador. O navegador nunca envia a parte depois do # a nenhum servidor.",
      "O PDF do histórico é lido no seu aparelho e nunca é enviado. Do histórico, o Gradear guarda só os códigos das disciplinas cursadas e pendentes e o código da matriz do curso, neste navegador; a matriz lida do histórico não vai para o endereço. O botão “Apagar o histórico deste navegador” tira tudo.",
      "Não há conta, login, cookie de rastreamento nem ferramenta de análise de visitas.",
    ],
  },
  {
    title: "O que chega ao servidor",
    items: [
      "A Vercel, que hospeda o site, registra os acessos como qualquer servidor.",
      "Quando a página quebra, o navegador manda um aviso sem conteúdo: nem a mensagem do erro, nem o endereço, nem as suas escolhas.",
    ],
  },
  {
    title: "De onde vêm os dados",
    items: [
      "Turmas, horários, salas, vagas e professores: a consulta pública de turmas do SIGAA da UnB.",
      "Avaliações de professores: o UnDb e a planilha de avaliações do @UnBGeral, com autorização de quem os mantém, e grupos de WhatsApp de estudantes. As médias saem a partir de três respostas, com o número de avaliações. Sem avaliação é neutro, nunca negativo.",
      "Frases curtas sobre as aulas, da planilha e dos grupos: reescritas sem o nome de quem escreveu e aprovadas uma a uma antes de publicar, com quantas pessoas sustentam cada uma e o mês mais recente.",
    ],
  },
];

export default function Privacy() {
  return (
    <main className="mx-auto my-4 w-full max-w-2xl rounded-[25px] bg-surface px-5 py-8 shadow-[var(--shadow-window)] md:my-8 md:px-8">
      <Link href="/" className="text-sm text-accent underline">
        ← Voltar para as grades
      </Link>
      <h1 className="mt-4 text-2xl font-bold">Privacidade e correções</h1>
      <p className="mt-2 text-ink-muted">
        O Gradear é um projeto de estudante, de código aberto. Ele foi feito
        para guardar o mínimo possível.
      </p>
      {SECTIONS.map(({ title, items }) => (
        <section key={title} className="mt-6">
          <h2 className="text-lg font-semibold">{title}</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="mt-6">
        <h2 className="text-lg font-semibold">Pedir correção ou retirada</h2>
        <p className="mt-2">
          Qualquer pessoa, inclusive professoras e professores sobre os próprios
          dados, pode pedir a correção ou a retirada de uma informação. O pedido
          é feito numa issue do GitHub, que é pública: não inclua dados
          pessoais.
        </p>
        <a
          href={CORRECTION_URL}
          className="mt-3 inline-flex min-h-11 items-center rounded-control bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover"
        >
          Pedir correção no GitHub
        </a>
      </section>
    </main>
  );
}
