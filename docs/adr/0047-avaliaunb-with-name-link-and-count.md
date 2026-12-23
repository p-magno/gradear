# 0047. AvaliaUnB with its name, link and count

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0010, ADR 0034, ADR 0043; ADR 0031 of `gradear-dados`

[AvaliaUnB](https://avaliaunb.com.br) is a public site where students of UnB rate professors. `gradear-dados` now has its means and its comments, rewritten and approved one by one.

## The owner's decision

The means and the rewritten comments enter Gradear with the name of the site, the link and the number of ratings.

## Details

Delegated by the owner, reversible.

- **The rating** joins the others: each person counts as one review (ADR 0010). The site does not ask whether students recommend the professor, so it adds nothing to that share. The build refuses a mean of fewer than three, as in the other sources.
- **The credit is an exception to ADR 0043**, which stopped naming the sources beside each professor. Under the total, a line says how many ratings came from AvaliaUnB, with the link. Each sentence from there has the count, even of one person, the month and the link. On the card of the deck, which is a button and cannot hold a link, the sentence has only the name.
- **`avaliaunb.json` is optional** in the build, like the groups and the questionnaire.
- **No code of AvaliaUnB was copied**, so its MIT notice is not needed.
- The public texts do not say "with permission" until the proof of it is on file.

## Considered Options

- Only the means: leaves out what tells what the class is like (rejected by the owner).
- Only for the owner's own use (rejected by the owner).
- The credit only on the page of the sources: less text beside the professor, but the reader would not see whose the rating is.
