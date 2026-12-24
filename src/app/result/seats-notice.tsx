"use client";

import { useSyncExternalStore } from "react";
import { type SeatRule, seatRule } from "../../adapters/unb/enrollment";

const NOTICES: Readonly<Record<SeatRule, string>> = {
  reserved:
    "Algumas das vagas livres, ou até todas, podem ser reservadas para outros cursos. A lista pública não informa quantas: confira, com o seu login, na tela de matrícula do SIGAA, onde um símbolo marca as turmas com reserva para o seu curso.",
  "first-come":
    "Na matrícula extraordinária, a reserva por curso deixa de valer, e as vagas livres são preenchidas por ordem de chegada.",
};

function everyMinute(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

/** What the free seats mean today, said once per screen (ADR 0051). The page is built on another day, so the server says nothing. */
export function SeatsNotice({ term }: { term: string }) {
  const rule = useSyncExternalStore(
    everyMinute,
    () => seatRule(term, new Date()),
    () => null,
  );
  return (
    rule && (
      <p className="rounded-card bg-mid-soft p-3 text-sm text-mid">
        {NOTICES[rule]}
      </p>
    )
  );
}
