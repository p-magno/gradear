export const SITE_NAME = "Gradear";
export const SITE_URL = "https://gradear.com.br";
export const SITE_DESCRIPTION =
  "Todas as grades sem choque de horário, com nota de 0 a 100 e o motivo de cada ponto.";

export function pageTitle(page?: string): string {
  const name = page?.trim() ?? "";
  return name === "" ? SITE_NAME : `${name} · ${SITE_NAME}`;
}
