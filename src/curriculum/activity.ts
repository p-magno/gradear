/**
 * What UnB enrols in as an "atividade" (final project, internship, extension): the student agrees
 * on it with a supervisor and the coordination records it, so most of the time there is no Section
 * to open. The data have no field for it, so the name tells.
 */
const ACTIVITY =
  /TRABALHOS? DE CONCLUS|\bTCC\b|ESTAGIO|PROJETO FINAL|PROJETO DE GRADUACAO|TRABALHO FINAL|MONOGRAFIA|ATIVIDADES? (COMPLEMENTAR|DE EXTENSAO)|DIPLOMACAO/;

export function isActivity(name: string): boolean {
  return ACTIVITY.test(
    name.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase(),
  );
}
