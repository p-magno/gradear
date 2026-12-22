import Link from "next/link";
export const CORRECTION_URL =
  "https://github.com/p-magno/gradear/issues/new?template=correcao-de-dados.yml";

/** Privacy, corrections and the code: in the left panel and in the phone menu. */
export function Footer() {
  return (
    <nav
      aria-label="Rodapé"
      className="flex flex-wrap gap-x-3 gap-y-1 px-1 text-xs text-ink-muted"
    >
      <Link
        href="/privacidade"
        className="inline-flex min-h-11 items-center underline md:min-h-6"
      >
        Privacidade
      </Link>
      <Link
        href="/opinioes"
        className="inline-flex min-h-11 items-center underline md:min-h-6"
      >
        De onde vêm as opiniões
      </Link>
      <a
        href={CORRECTION_URL}
        className="inline-flex min-h-11 items-center underline md:min-h-6"
      >
        Pedir correção
      </a>
      <a
        href="https://github.com/p-magno/gradear"
        className="inline-flex min-h-11 items-center underline md:min-h-6"
      >
        Código aberto (AGPL-3.0)
      </a>
    </nav>
  );
}
