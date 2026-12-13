# 0008. Own reader of public SIGAA pages

- **Date:** 2026-12-12
- **Status:** Accepted

The course offering (sections, meeting times, professors, rooms, seats) and the degree curricula are read from SIGAA's public pages, without login, by Gradear's own reader using a headless browser with a warmed-up session. It runs on the owner's home computer once a week, and once a day during enrollment. The NoFluxo data are used to cross-check the curricula.

**Owner's reason:** the Cerradinho API (evaluated on 2026-12-12) was good with caveats: only term 2026.2, fixed in its code; no campus field; meeting times not structured; hosting tied to an IP-based domain on temporary credits. He prefers owning the reader and improving those points here over asking another project to change, and the public pages without login hold all the data needed.

## Considered Options
- Cerradinho API with a local copy.
- The student saves the SIGAA page in their own browser and Gradear reads the file.
