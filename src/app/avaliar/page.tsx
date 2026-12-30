import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OpenQuestionnaire } from "../questionnaire/open-questionnaire";
import { pageTitle, socialMetadata } from "../site";

export const metadata: Metadata = socialMetadata({
  title: pageTitle("Avaliar um docente"),
  description:
    "Conte como foi ter aula com um docente da UnB em 10 perguntas rápidas, sem cadastro e sem enviar histórico. Sua avaliação ajuda outros estudantes na matrícula.",
  path: "/avaliar",
});

export default function Rate() {
  if (process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE !== "1") notFound();
  return (
    <main className="mx-auto my-4 w-full max-w-2xl rounded-[25px] bg-surface px-5 py-8 shadow-[var(--shadow-window)] md:my-8 md:px-8">
      <Link href="/" className="text-sm text-accent underline">
        ← Voltar para as grades
      </Link>
      <h1 className="mt-4 text-2xl font-bold">Avaliar um docente</h1>
      <p className="mt-2 text-ink-muted">
        Já teve aula? Conte como foi: são 10 toques e um comentário, se quiser.
        Qualquer pessoa pode responder, sem conta e sem abrir o histórico.
      </p>
      <p className="mt-2 text-sm text-ink-muted">
        A resposta leva o aviso “sem histórico” e vale o mesmo que as outras. A
        nota só aparece com três respostas ou mais. O que vai e o que nunca vai
        está em{" "}
        <Link href="/privacidade" className="text-accent underline">
          Privacidade
        </Link>
        .
      </p>
      <OpenQuestionnaire />
    </main>
  );
}
