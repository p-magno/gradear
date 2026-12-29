import Link from "next/link";
import { personName } from "../../text/format";

/** To the open page with the class already chosen, after the #: it never reaches the server. */
export function RateLink({
  course,
  professor,
  first = false,
}: {
  course: string;
  professor: string;
  /** Nobody rated the professor yet. */
  first?: boolean;
}) {
  if (process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE !== "1") return null;
  const choice = new URLSearchParams({
    disciplina: course,
    docente: professor,
  });
  return (
    <Link
      href={`/avaliar#${choice}`}
      className="inline-flex min-h-11 items-center text-xs font-semibold text-accent underline md:min-h-6"
    >
      {first ? "Seja a primeira pessoa" : "Já teve aula? Avalie"}{" "}
      <span className="sr-only">
        {first && "a avaliar "}
        {personName(professor)}
      </span>
    </Link>
  );
}
