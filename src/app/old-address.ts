type Page = Pick<
  Location,
  "hostname" | "pathname" | "search" | "hash" | "replace"
>;

/**
 * Whoever opens gradear.vercel.app goes to the same page at gradear.com.br. The storage of the old
 * address cannot be read from the new one, so the saved choices go along in the address, as in a
 * shared link. The transcript never does (ADR 0009). It runs as an inline script before the page
 * appears, so it must not use anything outside.
 */
export function leaveOldAddress(page: Page = location) {
  if (page.hostname !== "gradear.vercel.app") return;
  let choices = page.hash;
  try {
    choices ||= localStorage.getItem("gradear.choices") ?? "";
  } catch {
    // Blocked storage: only the link itself goes along.
  }
  page.replace(
    `https://gradear.com.br${page.pathname}${page.search}${choices}`,
  );
}

export const OLD_ADDRESS_SCRIPT = `(${leaveOldAddress.toString()})()`;
