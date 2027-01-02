import { DeleteForm } from "../questionnaire/delete-form";
import type { Metadata } from "next";
import Link from "next/link";
import { CORRECTION_URL } from "../footer";
import { pageTitle, socialMetadata } from "../site";

export const metadata: Metadata = socialMetadata({
  title: pageTitle("Privacidade"),
  description:
    "Entenda o que fica só no seu navegador, como o PDF do histórico da UnB é lido localmente sem cadastro e como pedir correção ou retirada de dados no Gradear.",
  path: "/privacidade",
});

const SECTIONS = [
  {
    title: "O que fica no seu aparelho",
    items: [
      "As disciplinas, prioridades, turmas fixadas, grades favoritas, os docentes que você quer ou evita e a matriz do curso que você escolher à mão ficam no endereço da página, depois do #, e na memória deste navegador. O navegador nunca envia a parte depois do # a nenhum servidor. Quem recebe o seu link vê todas essas escolhas, também quem você evitou.",
      "Os horários que você marca com “Não posso” ficam só neste navegador: não vão para o endereço da página, e quem recebe o seu link não vê. Para apagar, use “Limpar” ou “Liberar” em cada um. Os que você marca com “Evitar” são preferência e vão no link.",
      "As turmas da sua grade que ainda estavam sem docente ficam anotadas neste navegador, para o site avisar quando a UnB definir alguém.",
      "Para avisar quando uma turma abre, muda de horário ou sai da lista, este navegador guarda as turmas como você as viu por último: código, nome, departamento e horário das disciplinas da sua lista, das grades que você guardou, das que faltam no seu curso e das equivalentes. A comparação é feita aqui e nada disso é enviado. O botão “Apagar o histórico deste navegador” apaga essa cópia, e só o que você ainda tiver na lista ou nas grades é anotado de novo.",
      "O PDF do histórico é lido no seu aparelho e nunca é enviado. Do histórico, o Gradear guarda os códigos e nomes das disciplinas cursadas e pendentes, o código da matriz do curso e, para o questionário, professores, períodos, situações e menções, neste navegador; a matriz lida do histórico não vai para o endereço. O botão “Apagar o histórico deste navegador” remove esses dados. As preferências do convite e os pares de professor e disciplina já respondidos ficam separados.",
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
      "Avaliações de professores: o UnDb, a planilha de avaliações do @UnBGeral, as páginas públicas do AvaliaUnB (avaliaunb.com.br) e grupos de WhatsApp de estudantes. As médias saem a partir de três respostas, com o número de avaliações. Sem avaliação é neutro, nunca negativo.",
      "Frases curtas sobre as aulas, da planilha e dos grupos: reescritas sem o nome de quem escreveu e aprovadas antes de publicar pelo mantenedor ou, a pedido dele, por um modelo de IA de um serviço externo, que também pode corrigir o texto e lê só trechos com os nomes trocados por marcadores. Comentários do questionário nunca vão para esse modelo. Cada uma sai com o mês mais recente e com quantos relatos teve.",
      "Quando há respostas na planilha e nenhuma frase aprovada, o site monta uma só com as respostas fechadas: se recomenda, didática de 0 a 10, dificuldade, presença, monitor, forma de avaliação e quanto aprendeu. As palavras são fixas, sem IA e sem aprovação uma a uma. O que a pessoa escreveu não entra.",
      "Frases do AvaliaUnB: os comentários de lá já são públicos. Um modelo de IA de um serviço externo lê o texto inteiro e reescreve. Cada frase é aprovada antes de publicar pelo mantenedor ou, a pedido dele, por um modelo de IA de um serviço externo. Quando um comentário é apagado lá, a frase sai daqui na atualização seguinte.",
    ],
  },
  {
    title: "Questionário sobre as aulas",
    items: [
      "O convite aparece no seu aparelho; a lista das disciplinas sai do histórico lido aqui e não é enviada.",
      "Também dá para responder sem histórico, na página “Avaliar um docente”: você escolhe a disciplina, o docente e o período, e nenhum histórico é lido. Essa resposta leva o aviso “sem histórico”, e o site mostra só quantas vieram assim.",
      "Enquanto você responde, o rascunho (disciplina, docente, período, respostas e comentário) fica só neste navegador. Ele é apagado quando você envia, apaga o rascunho ou apaga o histórico, ou na primeira visita à avaliação depois de 7 dias.",
      "Se você responder, vai: professor, disciplina, período, as respostas e o comentário. Nunca nome, matrícula nem o histórico.",
      "O seu endereço de internet (IP) não é guardado com a resposta nem em arquivo. Para limitar envios repetidos, o servidor transforma o IP num código, com uma chave sorteada quando ele liga, e conta até 30 respostas em 10 minutos e, à parte, até 20 pedidos de apagar em 1 hora. O código fica só na memória do servidor e é apagado quando esse tempo acaba; se o servidor estiver pausado nesse momento, é apagado depois que ele volta ou quando é desligado. Quem usa o mesmo Wi-Fi divide essas contagens.",
      "O resultado (situação e menção) só vai se você marcar a caixa própria; serve para uma taxa de aprovação marcada como provisória, mostrada só com 5 alunos ou mais e pelo menos 20% das vagas que o professor costuma abrir.",
      "As respostas ficam num repositório privado até a rodada semanal, que as passa para um banco no computador do mantenedor e apaga o arquivo.",
      "O comentário é reescrito sem nomes e só aparece depois de aprovado.",
      "Com o código que aparece depois do envio, você pede para apagar a sua resposta. Use a seção “Apagar minha resposta” nesta página de Privacidade. A frase que só ela contava sai do site; a que outras respostas também contam fica, sem contar a sua. As cópias de segurança cifradas ainda guardam a resposta apagada por algumas semanas, até serem trocadas por cópias mais novas.",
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
      {process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE === "1" && <DeleteForm />}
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
