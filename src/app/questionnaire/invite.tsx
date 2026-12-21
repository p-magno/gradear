import { useEffect, useRef, useState } from "react";
import {
  invitations,
  normalizeName,
  type Invitation,
  type Taken,
} from "../../questionnaire/eligible";
import { loadAsked, saveAsked } from "../../questionnaire/state";
import { Questionnaire, primary } from "./questionnaire";

interface Props {
  taken: readonly Taken[];
  reviewCount: (course: string, professor: string) => number;
  termEnd: (term: string) => Date | null;
}
function pair({ course, professor }: Invitation) {
  return course + "|" + normalizeName(professor);
}
export function Invite(props: Props) {
  return process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE === "1" ? (
    <InvitationList {...props} />
  ) : null;
}
function InvitationList({ taken, reviewCount, termEnd }: Props) {
  const [asked, setAsked] = useState(loadAsked);
  const [today] = useState(() => new Date());
  const [selected, setSelected] = useState<Invitation>();
  const dialog = useRef<HTMLDialogElement>(null);
  const items = invitations(taken, reviewCount, asked, today, termEnd);
  const visible = !!selected || items.length > 0;
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    element.scrollTop = 0;
    element.querySelector<HTMLElement>("h2")?.focus();
  }, [visible, selected]);
  function dismiss(never: boolean) {
    const current = loadAsked();
    const next = never
      ? { ...current, never: true }
      : {
          ...current,
          snoozed: [...new Set([...current.snoozed, ...items.map(pair)])],
        };
    saveAsked(next);
    setAsked(next);
  }
  function answered(item: Invitation) {
    const current = loadAsked();
    const next = { ...current, answered: [...current.answered, pair(item)] };
    saveAsked(next);
    setAsked(next);
  }
  if (!visible) return null;
  return (
    <dialog
      ref={dialog}
      className="score-dialog"
      aria-labelledby="question-title"
      onCancel={(event) => {
        event.preventDefault();
        if (event.currentTarget.querySelector('[aria-busy="true"]')) return;
        if (selected) setSelected(undefined);
        else dismiss(false);
      }}
    >
      {selected ? (
        <Questionnaire
          item={selected}
          onSent={() => answered(selected)}
          onBack={() => setSelected(undefined)}
        />
      ) : (
        <>
          <h2
            tabIndex={-1}
            id="question-title"
            className="text-xl font-semibold"
          >
            Como foram as aulas?
          </h2>
          <p className="mt-2 text-ink-muted">
            Escolha uma disciplina para responder ao questionário opcional.
          </p>
          <ul className="my-4 divide-y divide-line">
            {items.map((item) => (
              <li
                key={pair(item)}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <strong>{item.name}</strong>
                  <p>
                    {item.professor} · {item.term}
                  </p>
                </div>
                <button
                  type="button"
                  className={primary}
                  onClick={() => setSelected(item)}
                >
                  Responder
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-between gap-2 text-accent">
            <button
              type="button"
              className="min-h-11"
              onClick={() => dismiss(false)}
            >
              Agora não
            </button>
            <button
              type="button"
              className="min-h-11"
              onClick={() => dismiss(true)}
            >
              Não perguntar de novo
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
