# 0048. The address is gradear.com.br

- **Date:** 2026-12-23
- **Status:** Accepted
- **Relates to:** ADRs 0009 and 0012

The site was at `gradear.vercel.app`. The owner registered `gradear.com.br` on 2026-12-23.

## The owner's decision

The site moves to `gradear.com.br`, the old address stops being a site of its own, and what is needed goes along.

## Details

Delegated by the owner, reversible.

- **The same project on Vercel serves both**, so data, variables and the questionnaire need no transfer. `www.gradear.com.br` redirects to the address without `www`.
- **The old address sends to the same page of the new one**, before the page appears. It is a script of the site and not a redirect of Vercel, because a browser keeps what is saved apart for each address: only a page of the old one can read the choices and take them along, in the address, as in a shared link. The new address saves them, unless the device already has choices there. A shared link wins over what is saved, and is not saved itself.
- **The transcript does not go along** (ADR 0009 keeps it out of the address). Neither do the kept weeks, the theme, the sound and the answers to the questionnaire invitation. Who had them reads the transcript again.
- **Search engines** get `gradear.com.br` as the address of every page.
- Previews of pull requests keep their own addresses.

## Considered Options

- A redirect in the panel of Vercel: simpler and works without JavaScript, but loses the choices saved on the device. It can replace the script after the 2027.1 enrollment.
- Both addresses as they are: two copies in search results, and saved choices split between them (rejected by the owner).
- Take the old address off: links already sent would stop working.
