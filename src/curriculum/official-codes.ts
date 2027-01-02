export type OfficialCodes = ReadonlyMap<string, string>;

/**
 * Provisional code → the official one, for each curriculum that got the number of SIGAA (ADR 0066).
 *
 * To add a line: on the left, the code as the address of the site writes it after "m=", without the
 * "nf-" and the negative number of the data; on the right, the code of SIGAA with the slash.
 *
 *   "direito-bacharelado-2019.2": "1234/1",
 *
 * The line enters the site before the official number enters gradear-dados, or together with it,
 * and stays for good: saved links and choices go on using the code on the left.
 */
const LINES: Record<string, `${number}/${number}`> = {
  "ciencia-da-computacao-bacharelado-2021.2": "1856/2",
  "ciencia-da-computacao-bacharelado-2025.1": "1856/3",
  "educacao-fisica-ciclo-basico-bacharelado-2024.2": "1000/2",
  "engenharia-de-redes-de-comunicacao-bacharelado-2020.1": "6351/2",
  "engenharia-de-redes-de-comunicacao-bacharelado-2024.2": "6351/3",
  "estatistica-bacharelado-2021.2": "1716/2",
  "estatistica-bacharelado-2024.2": "1716/3",
  "jornalismo-bacharelado-2021.2": "850/2",
  "letras-lingua-inglesa-e-respectiva-literatura-bacharelado-2016.2": "4316/1",
  "letras-lingua-inglesa-e-respectiva-literatura-bacharelado-2024.1": "4316/2",
  "letras-lingua-inglesa-e-respectiva-literatura-licenciatura-2021.2": "4324/2",
  "letras-lingua-inglesa-e-respectiva-literatura-licenciatura-2024.2": "4324/3",
  "musica-trompa-bacharelado-2013.2": "5568/1",
  "pedagogia-licenciatura-2020.1": "9296/2",
  "psicologia-bacharelado-2017.2": "2712/1",
};

export const OFFICIAL_CODES: OfficialCodes = new Map(Object.entries(LINES));
