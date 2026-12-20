import Link from "next/link";
export const CORRECTION_URL =
  "https://github.com/p-magno/gradear/issues/new?template=correcao-de-dados.yml";

/** A public mailbox only. Mail headers or multiple recipients are never accepted. */
export function CorrectionEmail({ className }: { className: string }) {
  const address = process.env.NEXT_PUBLIC_CORRECTION_EMAIL?.trim();
  if (!address || address.length > 254) return null;
  const [local, domain, ...extra] = address.split("@");
  if (
    extra.length ||
    !domain ||
    local.length > 64 ||
    !/^[\w+-]+(?:\.[\w+-]+)*$/.test(local)
  )
    return null;
  const labels = domain.split(".");
  if (
    labels.some(
      (label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label),
    ) ||
    !/\.[a-z]{2,}$/i.test(domain)
  )
    return null;
  return (
    <a href={`mailto:${address}`} className={className}>
      Pedir correção por e-mail
    </a>
  );
}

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
      <a
        href={CORRECTION_URL}
        className="inline-flex min-h-11 items-center underline md:min-h-6"
      >
        Pedir correção
      </a>
      <CorrectionEmail className="inline-flex min-h-11 items-center underline md:min-h-6" />
      <a
        href="https://github.com/p-magno/gradear"
        className="inline-flex min-h-11 items-center underline md:min-h-6"
      >
        Código aberto (AGPL-3.0)
      </a>
    </nav>
  );
}
