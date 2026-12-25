import Link from "next/link";
import { personName } from "../../text/format";

/** To the open page with the class already chosen, after the #: it never reaches the server. */
export function RateLink({
  course,
  professor,
}: {
  course: string;
  professor: string;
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
      Já teve aula? Avalie{" "}
      <span className="sr-only">{personName(professor)}</span>
    </Link>
  );
}
