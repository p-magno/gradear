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

## Considered Options

- **Overlay file `data/catalog/verified.json` in `gradear-dados` (chosen):** separates official open data from manual SIGAA checks, keeps provenance and dates per course, and requires no site code change to add future degree checks.
- **Patching `data/catalog/components.json` in place:** mixes two sources and two dates in one file, making it harder to re-import a newer open-data dump without losing manual checks.
- **Hardcoding verified pairs in the site repository:** couples data updates to site code changes and breaks ADR 0016's boundary between `gradear` and `gradear-dados`.
