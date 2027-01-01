# 0036. SIGAA-verified equivalents as an overlay over the open catalogue

- **Date:** 2026-12-21
- **Status:** Accepted
- **Relates to:** ADR 0016, ADR 0031

UnB's open data catalogue (`data/catalog/components.json` in `gradear-dados`) carries equivalence expressions from 2022-03-28 (ADR 0031). Courses created after that date have `equivalents: null` ("unknown"), and older courses can change in SIGAA without a new open-data dump.

## The owner's decision

Hand-checked SIGAA equivalences are published in a separate optional overlay file, `data/catalog/verified.json`, in `gradear-dados`, and applied on top of `data/catalog/components.json` at build time.

**Owner's reason:** keep the 2022 open-data catalogue untouched and reproducible while layering traceable SIGAA checks (date, degree and source URL) on top.

## First check: Software Engineering (`6360/2`, 2026-12-21)

All 46 mandatory courses of Software Engineering (`6360/2`) were checked by hand on SIGAA's public course search on 2026-12-21:

- **2 divergences from the 2022 open catalogue:** `FGA0085` accepts `CIC0002` (was `[]`), and `FGA0146` accepts `FGA0145` or `FGA0147` (was `null`).
- **11 newer courses (`FGA0302`–`FGA0318`)** missing from the 2022 expressions file were confirmed to have no equivalents (`equivalents: []`), moving them out of the "unknown" state without inventing `prerequisites` (`null`).

## Rules

- `data/catalog/verified.json` is optional: builds without it (such as the invented sample or older offline caches) keep working unchanged.
- Each entry in `verified.components` replaces `equivalents` for that code in the build output. A code absent from `components.json` enters the catalogue with `name`, `unit`, `equivalents` from the overlay and `prerequisites: null`.
- Equivalences are still never reversed or chained (ADR 0031).
- `catalog.source.verified` carries the SIGAA source title, publisher, URL, the latest `checkedAt` date (`YYYY-MM-DD`) and the count of verified courses; the equivalents panel shows the count, date and link in its footer.

## Update on 2026-12-29: two courses written in the site for a few days

SIGAA, read on 2026-12-29, no longer accepts two equivalences of the 2022 list that the site offered: `FAR0177` alone for `FCE0256`, and `FAR0004` alone for `FCE0370`. The right ones are in p-magno/gradear-dados#165, which only enters in January. Until then `readCatalog` holds the two expressions, exactly as that pull request brings them.

- It is the exception to the last option below, and temporary: **delete `READ_ON_SIGAA` and its tests when p-magno/gradear-dados#165 is published.** Forgotten, it does nothing, because a course with `equivalencesCheckedAt` in the data keeps what the data says.
- It acts where the site reads the data and not where the build writes it, so a file already kept on a phone is read right too, and the public file does not change.
- The date on the screen is true: it is the day the two were read on SIGAA. The count of checked courses in the footer does not include them.
- Who had accepted one of the two keeps it in the address and in the browser, where it no longer matches anything. It leaves the search, the course is again one without a section until the student accepts what SIGAA accepts, and a chosen week that had it gives way to the best one left, as with any section that disappears.

Asked for by the coordinating agent, reversible. The owner's review is pending.

**Removed on 2027-01-01:** p-magno/gradear-dados#165 is published, so `READ_ON_SIGAA` and its tests are gone, and the two courses come from the overlay like every other one. Read with the data of that day, the catalogue is the same with and without the exception. A test goes from the overlay to what the site reads.

## Considered Options

- **Overlay file `data/catalog/verified.json` in `gradear-dados` (chosen):** separates official open data from manual SIGAA checks, keeps provenance and dates per course, and requires no site code change to add future degree checks.
- **Patching `data/catalog/components.json` in place:** mixes two sources and two dates in one file, making it harder to re-import a newer open-data dump without losing manual checks.
- **Hardcoding verified pairs in the site repository:** couples data updates to site code changes and breaks ADR 0016's boundary between `gradear` and `gradear-dados`.
