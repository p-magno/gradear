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
      <Link href="/privacidade" className="min-h-6 underline">
        Privacidade
      </Link>
      <a href={CORRECTION_URL} className="min-h-6 underline">
        Pedir correção
      </a>
      <a
        href="https://github.com/p-magno/gradear"
        className="min-h-6 underline"
      >
        Código aberto (AGPL-3.0)
      </a>
    </nav>
  );
}
