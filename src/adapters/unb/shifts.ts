/** When the classes of a degree are given: "diurno" or "noturno" (ADR 0065). */
export type Shift = "day" | "night";

interface ConfirmedShift {
  readonly shift: Shift;
  /** The public UnB document that writes the code and the shift together. */
  readonly source: string;
  /** Where to read it in the document. */
  readonly where: string;
}

const MATHEMATICS =
  "https://mat.unb.br/images/smat/graduacao-cursos/2019_07_02/PPC-Licenciaturas.pdf";
const PHILOSOPHY = "https://fil.unb.br/graduacao/curriculo/";

/**
 * The degree codes whose shift a public UnB document confirms. The data has no shift, and SIGAA
 * writes it apart from the code. A code goes in only when the document names it: never by its
 * number of semesters, nor because the code beside it is of the other shift.
 */
export const CONFIRMED_SHIFTS: ReadonlyMap<string, ConfirmedShift> = new Map([
  [
    "8117",
    {
      shift: "day",
      source:
        "https://adm.unb.br/wp-content/uploads/2024/02/Projeto_PPC_diurno_alterado_compressed.pdf",
      where: "page 4, Curso/Opção SIGRA",
    },
  ],
  [
    "8150",
    {
      shift: "night",
      source:
        "https://adm.unb.br/wp-content/uploads/2024/02/Projeto_PPC_noturno_alterado_compressed_1.pdf",
      where: "page 4, Curso/Opção SIGRA",
    },
  ],
  ["1325", { shift: "day", source: MATHEMATICS, where: "pages 1 and 7" }],
  ["1368", { shift: "night", source: MATHEMATICS, where: "pages 1 and 17" }],
  [
    "5711",
    {
      shift: "day",
      source:
        "https://cen.unb.br/wp-content/uploads/2025/01/PPC_Licenciatura_Artes_Cenicas__-_Diurno__marco_2023.pdf",
      where: "pages 1 and 7",
    },
  ],
  [
    "5720",
    {
      shift: "night",
      source:
        "https://cen.unb.br/wp-content/uploads/2020/03/PPC-Artes-Cenicas-Licenciatura-Noturno.pdf",
      where: "pages 1 and 7",
    },
  ],
  ["3336", { shift: "day", source: PHILOSOPHY, where: "Fluxo Curricular" }],
  ["3352", { shift: "night", source: PHILOSOPHY, where: "Fluxo Curricular" }],
  [
    "3417",
    {
      shift: "day",
      source:
        "https://his.unb.br/wp-content/uploads/2026/01/Bacharelado_Diurno_em_Histria.pdf",
      where: "page 1, table 1",
    },
  ],
  [
    "3476",
    {
      shift: "night",
      source:
        "https://his.unb.br/wp-content/uploads/2025/12/Licenciatura_Noturno_em_Histria-1.pdf",
      where: "page 1, table 1",
    },
  ],
  [
    "2259",
    {
      shift: "night",
      source:
        "https://icb.unb.br/wp-content/uploads/2026/08/SEI_11797794_Projeto_Pedagogico_de_Curso.pdf",
      where: "page 2, quadro 1",
    },
  ],
  [
    "1147",
    {
      shift: "night",
      source:
        "https://if.unb.br/wp-content/uploads/2025/02/PPP-fisica-licenciatura.pdf",
      where: "page 4, table 1",
    },
  ],
]);

/**
 * The shift of "8150/1", or null when no document confirms the code "8150". An old version, as
 * "3476-antiga-2-2017.1", starts with the same code of the degree (ADR 0066).
 */
export function shiftOf(curriculumCode: string): Shift | null {
  return CONFIRMED_SHIFTS.get(curriculumCode.split(/[/-]/)[0])?.shift ?? null;
}
