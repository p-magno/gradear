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
const LINES: Record<string, `${number}/${number}`> = {};

export const OFFICIAL_CODES: OfficialCodes = new Map(Object.entries(LINES));
