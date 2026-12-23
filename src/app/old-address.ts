type Page = Pick<
  Location,
  "hostname" | "pathname" | "search" | "hash" | "replace"
>;

/**
 * Whoever opens gradear.vercel.app goes to the same page at gradear.com.br. The storage of the old
 * address cannot be read from the new one, so the saved choices go along in the address, with a
 * mark. The new address saves what came with the mark, unless this device already has choices
 * there, and erases the mark. A shared link has no mark, so it never replaces what is saved. The
 * transcript never goes along (ADR 0009). It runs as an inline script before the page appears, so
 * it must not use anything outside.
 */
export function moveToNewAddress(page: Page = location) {
  const saved = "gradear.choices";
  const mark = "?veio=vercel";
  if (page.hostname === "gradear.vercel.app") {
    let rest = page.search + page.hash;
    try {
      const choices = localStorage.getItem(saved);
      if (!page.hash && choices) rest = mark + choices;
    } catch {
      // Blocked storage: only the link itself goes along.
    }
    page.replace(`https://gradear.com.br${page.pathname}${rest}`);
  } else if (page.search === mark) {
    try {
      if (!localStorage.getItem(saved)) localStorage.setItem(saved, page.hash);
    } catch {
      // Blocked storage: the address still carries the choices.
    }
    history.replaceState(null, "", page.pathname + page.hash);
  }
}

export const OLD_ADDRESS_SCRIPT = `(${moveToNewAddress.toString()})()`;
