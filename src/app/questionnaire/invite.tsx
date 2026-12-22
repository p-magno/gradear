import { useEffect, useState } from "react";
import {
  invitations,
  normalizeName,
  type Invitation,
  type Taken,
} from "../../questionnaire/eligible";
import { loadAsked, saveAsked } from "../../questionnaire/state";
import { titleCase } from "../../adapters/unb/offering";
import { personName, plural } from "../../text/format";
import { Questionnaire } from "./questionnaire";
import { Replies, Talk } from "./talk";

/** The student looks at the week first; the calendar only speaks after this. */
const PAUSE_MS = 1500;
/** More than this does not fit the box: the newest ones are asked first. */
const SHOWN = 4;

interface Props {
  taken: readonly Taken[];
  reviewCount: (course: string, professor: string) => number;
  termEnd: (term: string) => Date | null;
  /** Whether this is a moment to talk: a week is already on screen, and nothing else asks. */
  calm: boolean;
}
type Scene = "hello" | "privacy" | "choose";

function pair({ course, professor }: Invitation) {
  return course + "|" + normalizeName(professor);
}
export function Invite(props: Props) {
  return process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE === "1" ? (
    <Conversation {...props} />
  ) : null;
}

/** The invitation to tell how the classes were (ADRs 0035 and 0044): a talk, never a wall. */
function Conversation({ taken, reviewCount, termEnd, calm }: Props) {
  const [asked, setAsked] = useState(loadAsked);
  const [today] = useState(() => new Date());
  const [started, setStarted] = useState(false);
  const [scene, setScene] = useState<Scene>("hello");
  const [selected, setSelected] = useState<Invitation>();
  const items = invitations(taken, reviewCount, asked, today, termEnd);
  const waiting = items.length > 0;

  useEffect(() => {
    if (!calm || !waiting || started) return;
    // Another window over the screen (the kept weeks, the menu) is not the moment either.
    const wait = setInterval(() => {
      if (!document.querySelector("dialog[open]")) setStarted(true);
    }, PAUSE_MS);
    return () => clearInterval(wait);
  }, [calm, waiting, started]);

  function remember(next: typeof asked) {
    saveAsked(next);
    setAsked(next);
  }
  function leave(never = false) {
    const current = loadAsked();
    setSelected(undefined);
    setStarted(false);
    setScene("hello");
    remember(
      never
        ? { ...current, never: true }
        : {
            ...current,
            snoozed: [...new Set([...current.snoozed, ...items.map(pair)])],
          },
    );
  }
  // Leaving the week before answering anything sends the invitation back to wait. Once the student
  // is answering, it follows them: no answer is lost by looking at another screen.
  if (started && !calm && !selected) setStarted(false);
  if (!started || (!calm && !selected)) return null;
  if (selected) {
    const others = items.filter((item) => pair(item) !== pair(selected));
    return (
      <Questionnaire
        key={pair(selected)}
        item={selected}
        others={others.length}
        onSent={() => {
          const current = loadAsked();
          remember({
            ...current,
            answered: [...current.answered, pair(selected)],
          });
        }}
        onNext={() => {
          setSelected(undefined);
          setScene("choose");
        }}
        onBack={() => {
          setSelected(undefined);
          setScene("choose");
        }}
        onEnd={() => leave()}
      />
    );
  }
  if (!waiting) return null;
  const start = () =>
    items.length === 1 ? setSelected(items[0]) : setScene("choose");
  const later = { label: "Agora não", onPick: () => leave(), quiet: true };
  if (scene === "privacy") {
    return (
      <Talk
        says="Seu histórico fica neste aparelho. Só vai o que você responder."
        hint="Junto vão a disciplina, o docente e o semestre. Nunca o seu nome nem a sua matrícula."
        onClose={() => leave()}
      >
        <Replies
          options={[{ label: "Entendi, vamos lá!", onPick: start }, later]}
        />
      </Talk>
    );
  }
  if (scene === "choose") {
    return (
      <Talk says="De qual aula você quer falar?" onClose={() => leave()}>
        <Replies
          options={[
            ...items.slice(0, SHOWN).map((item) => ({
              label: `${titleCase(item.name)} · ${personName(item.professor)}`,
              onPick: () => setSelected(item),
            })),
            later,
          ]}
        />
      </Talk>
    );
  }
  return (
    <Talk
      says={`Oi! Você já teve aula com ${plural(items.length, "docente", "docentes")} que quase ninguém avaliou. Conta como foi?`}
      hint="São 10 toques. Ajuda quem vai se matricular agora."
      answering={false}
      onClose={() => leave()}
    >
      <Replies
        options={[
          { label: "Claro, vamos lá!", onPick: start },
          {
            label: "O que vocês guardam de mim?",
            onPick: () => setScene("privacy"),
          },
          later,
          {
            label: "Não perguntar de novo",
            onPick: () => leave(true),
            quiet: true,
          },
        ]}
      />
    </Talk>
  );
}
