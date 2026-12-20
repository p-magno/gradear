# Tasks: The Degree and Its Curriculum

- [x] T601 (#129) Reader of `curricula.json`, versions in force first, curriculum code of the transcript (`src/curriculum/read.ts`)
- [x] T602 (#129) Pending by level, offer of each course by campus, hours left (`src/curriculum/progress.ts`)
- [x] T603 (#129) `fetch-data`: curricula in a file of their own; folder absent does not stop the build
- [x] T604 (#129) Service worker and warm-up keep the curricula for offline use
- [x] T605 (#129) Address parameter `m` and the code kept with the transcript, only in this browser
- [x] T606 (#129) "Meu curso" panel, entry on the first screen and in Histórico
- [x] T607 (#129) Privacy page, glossary, changelog
- [x] T608 (#129) Checked against the six real files of gradear-dados (6360/2, 6360/1, 60836/3, 6297/3, 6289/2, 6131/3): `effectiveFrom`, `minElectiveHours`

Order: T601 and T602 have no screen; T603 to T605 are independent of each other; T606 needs them all.
