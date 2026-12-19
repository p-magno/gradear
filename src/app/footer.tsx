import Link from "next/link";
import { CORRECTION_URL } from "./privacidade/page";

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <nav
        aria-label="Rodapé"
        className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 px-4 py-4 text-sm text-ink-muted md:px-6"
      >
        <Link href="/privacidade" className="underline">
          Privacidade
        </Link>
        <a href={CORRECTION_URL} className="underline">
          Pedir correção
        </a>
        <a href="https://github.com/p-magno/gradear" className="underline">
          Código aberto (AGPL-3.0)
        </a>
      </nav>
    </footer>
  );
}
