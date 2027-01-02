# Changelog

All notable changes to **Gradear** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Seventy-five new pixel-art icons across all offered subjects, three new units (`CET`, `CBH` and `CER`) bringing courses without an icon from 33 to zero, and four redesigned themes (`Laboratório`, `Câmara`, `Cordas` and `Estágio`). Courses that show the drawing of their unit drop from 2,056 to 517 of the 3,366 offered (and in Law, `FDD`, from 50 to 3 across 13 distinct icons).
- Twelve new pixel-art icons for what many units teach: `Pesquisa`, `Estágio`, `Conclusão de curso`, `Laboratório`, `Seminário`, `Câmara`, `Ensino`, `Criação animal`, `Urbanismo`, `Prática jurídica`, `Tradução` and `Cordas`, chosen by the name of the course. Only the courses that showed the drawing of their unit change, so a week of Direito or Música repeats the same icon less (#289).
- Health and biosciences courses — including Medicine (`FMD`) and Collective Health (`DSC`) — now choose from seven new pixel-art icons (`Anatomia`, `Patologia`, `Parasitologia`, `Saúde pública`, `Clínica`, `Cirurgia` and `Diagnóstico`) by course name, alongside the existing health icons, so a Medicine schedule no longer repeats the same heart icon across different subjects.
- When a curriculum without a number gets the one of SIGAA, the links and the choices saved with its provisional code will open the official one. The list that says which is which, `src/curriculum/official-codes.ts`, has 15 curricula read on SIGAA, among them Ciência da Computação, Estatística, Engenharia de Redes de Comunicação, Letras - Língua Inglesa and Psicologia: once their data is published, the field "Matriz" shows the number of SIGAA in place of the term (ADR 0066).
- The 13 degrees that were missing from the field "Curso", such as Direito, Psicologia and Ciência da Computação, are there now. A curriculum without the number of SIGAA is named by its term, as in "2019.2 bacharelado", with the notice that it is not confirmed, and never gets "(atual)" (ADR 0066).
- The record has a tone arm: it lands when "Tocar a grade" plays, goes in a little each day and rests at the end, and on a computer a click on it plays the week too. Two chalk arrows point to what the student has not used yet, from the week to "Disco" ("ouça a sua grade") and from there to the arm ("toque no braço e ouça"). Each one goes away for good after the first use, kept on the device only. "Tocar a grade" and the days of the week come right below the record (ADR 0068).
- "Meu curso" writes "diurno" or "noturno" beside the code of the curriculum when an official document of UnB confirms it, and puts "(atual)" on the newest version of each shift: in Administração, "8117/1 diurno (atual)" and "8150/1 noturno (atual)". The version chosen by the name of the degree does not change (ADR 0065).
- Search engines and link previews: `robots.txt`, `sitemap.xml`, a title and a description for each page, and a 1200×630 preview card for WhatsApp and Telegram (#270).
- Discreet badges mark, already on the first visit and on shared links, sections that opened or changed times since the December 2026 reference list (using each unit's exact reading day), and an inline notice tells when a section from a shared or pinned schedule left the list. The diff is computed at build time into `/data/changes.json` using the same silence rules as ADR 0063, reconciled against the loaded offering in the browser, without changing `term.json` (ADR 0064).
- Who comes back on the same device is told what changed in the sections: first what left or changed its time in a saved schedule, then what opened for the courses of the list, for the ones that had none and for the equivalents. It stays until it is read, and nothing leaves the device (ADR 0063).
- `/avaliar` takes 2026.2, whose classes ended on 2026-12-14, and the invitation after the transcript covers it too. The newest term comes chosen (ADR 0059).
- An answer that was not sent stays on the device as a draft for up to seven days, to go on from the question that was left, and can be erased (ADR 0059).
- After an answer is sent, the site says from which Sunday it may count (ADR 0059).
- "De onde vêm as opiniões" tells the day of the last reading of each source (ADR 0059).
- A professor nobody rated shows "Ninguém avaliou ainda." and a link that asks for the first one (ADR 0059).
- Each suggestion in "Também dá em outro campus" says when its equivalence was checked on SIGAA, and the request to confirm it there stays only while some suggestion on the screen was not checked (ADR 0031).
- Anyone can rate a professor at `/avaliar`, without a transcript; the site says how many answers came that way, and they count like the others (#238, ADR 0055).
- "Dificuldade equilibrada" also reads the official pass rate: a course is hard when less than 60% of at least 30 students passed, or when the opinions say so. The hard courses go from 9 to 59 (#234, ADR 0054).
- Section details show the approval of Cálculo 1 and the failure of CCA0015 and CCA0077 by term, as UnB sent them, saying that the number of students is missing (#235, ADR 0056).
- What the free seats mean at each stage of the enrollment: until the second round closes, some or all may be reserved for other degrees; in the extraordinary enrollment, first come, first served (#206, ADR 0051).
- The tour has a step for the choice of campus and shows where an equivalent at another campus appears: seven steps in all (#205).
- Every sentence about a professor tells how many reports are behind it: "Relato de uma pessoa" or "N relatos" (#204).
- An official pass rate that counts withdrawals says so, with the number of enrollments (#215).
- Where a professor has only a count of reviews, the site says what the rating needs. The page of the opinions and the privacy page tell which sentences are made from closed answers, with no AI and no approval one by one (#218).
- Official pass rates of the term 2022.1, released by UnB under the Access to Information Law, by course and by professor, each with the term and the number of students; they stay out of the score. The public data file may now take 350 KB compressed (ADR 0049).
- AvaliaUnB as a source of ratings and of rewritten comments, with its name, a link and the number of ratings (ADR 0047).
- "Quero pegar" shows how many mandatory courses wait for each one, the whole chain included, and a touch names what opens now and what comes later (ADR 0045).
- "Libera disciplinas" counts in the score once the student's course is known; until then the priorities say how to turn it on (ADR 0045).
- Four stops from the first screen to SIGAA, with what was already passed apart from what to take now, and what is left of the degree by semester with "Quero pegar" (ADR 0043).
- What students say of the professors beside the card of the deck, with the section that changed first; the comparison also has the professors of each week (ADR 0043).
- The calendar of the site asks how the classes were in a dialogue box, one question at a time (ADR 0044).
- A page that tells where the opinions come from (`/opinioes`).
- The page of the opinions and the notice below the comments say that a comment may come from another course of the same professor.
- "Conheça o site em 6 passos": an optional tour over the real screens, with example courses that leave at the end. It is offered on the first screen and stays in the menu (ADR 0042).
- The list of schedules shows the rating of the professors of each one.
- Optional sounds, made in code, on from the first click and turned off with one button: a light click, keeping and discarding a week, and the schedule found (ADR 0040).
- The record turns with a finger, the mouse or the keyboard, each groove with its own note, and "Tocar a grade" goes through the week day by day (ADR 0040).
- The kept weeks open at any moment from the deck and from the result, to compare, take out or choose, and stay on the device after a reload (ADR 0040).
- What students say of each professor of a week, on the card of the deck and on the result (ADR 0040).
- "Priorizar docentes pela nota": an optional choice for each course that puts the sections of well rated professors first. No schedule leaves the search and no score changes (ADR 0040).
- Each chosen course says which prerequisites are missing, or what it asks for before the student marks what was passed. It only warns: no schedule is cut (ADR 0041).
- 39 more sentences about professors, from the general student groups, the FCTE group and prints of a professor's name, each read against the comment it came from.
- The deck shows the priorities beside the cards, with the weight and the points each one gave to the week. A new weight deals the deck again and the kept weeks stay (#148, ADR 0039).
- Pixel-art icons for the courses of every campus, 80 drawings by subject and area, in the search, the list, the week, the deck and the side panel (#149).
- "Meu curso" says when a curriculum is not confirmed, and has the last eight matrices whose hours do not add up in SIGAA itself.
- "Saiu o resultado?" on the chosen schedule: mark the granted sections and Gradear builds the rest around them, for the second round and the extraordinary enrollment. Seats are hidden until the first result; after it they show the day they were read, and full sections leave the search (ADR 0038).
- 76 more matrices read from SIGAA in "Meu curso": 350 in all, 218 of them official. They replace 17 unconfirmed copies of the same degree and term.
- The README and the visitor pages of the documentation site in Brazilian Portuguese (`README.pt-BR.md`, `/pt-BR/`), with a language selector on both (ADR 0037).
- SIGAA-verified equivalences overlay (`data/catalog/verified.json` applied over the 2022 open-data catalog at build time), with the 46 mandatory Software Engineering (`6360/2`) courses checked on 2026-12-21 and the verification date and SIGAA link shown in the Equivalents footer (#96, #162, ADR 0036).
- Clear hint above the disabled "Seguir para o caminho guiado →" button explaining why a degree cannot yet proceed (missing unit offering or no classes this term), plus curriculum confidence propagation from `gradear-dados` (#160, #161).
- Official pass rates (currently per course from the 2024–2025 LAI release, with support for official per-professor rates once available) and provisional per-professor pass rates (shown only with at least 5 students and 20% of the professor's usual seats until a dedicated LAI request), displayed for information only in the section details under `GRADEAR_PUBLISH_REVIEWS` (#40, ADR 0035).
- Anonymous questionnaire after reading the transcript (enabled by `NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE=1`): on-device invitation, optional and separate transcript result sharing, a deletion code accepted on the privacy page (`POST /api/questionnaire` and `POST /api/questionnaire/delete` writing to the orphan `inbox` branch of the private data repository), and the "Questionário do Gradear" review source with three-way trait counts (#145, ADR 0035).
- Opinion lines grouped by aspect and stance inside a professor's evaluation, student groups as a third numeric review source (`groups.json` with per-field counts and `oldExams`), `oldExams` grouped under the "Material e provas antigas" aspect, and routine-only rows shown without a "0 avaliações" rating line (#150, ADR 0034).
- A benchmark of eight other universities against the adapter ports, with what to check before supporting each one, on the docs site (#41).
- Sections that run only part of the term (an optional `period` in the offering file): two sections at the same times conflict only when their periods overlap, and the section details show the days, such as "15/03 a 11/05" (#136).
- Guided path: choose a specific free weekday (Friday shortcut, Monday to Thursday) or keep any weekday, and filter by free mornings, free afternoons, classes in fewer days and no night class followed by a morning class the next day. Lunch preferences are unchanged (#135).
- "Meu curso": pick the degree and the version of its curriculum (found by itself from the transcript), mark by level what was passed, and see the mandatory courses still to take by level, the ones with a section in 2027.1 to choose with a touch, the hours left and the optional courses apart. The curricula travel in their own file and work offline after the first opening; a curriculum picked by hand goes in the address (`m=`), the one read from the transcript stays on the device (#129).
- Professor ratings on the public site, from UnDb and from the @UnBGeral sheet, with the number of reviews and the month of the newest one, and an invitation to review a course on UnDb (#127, ADR 0010, ADR 0028).
- How a course is run, told by the answers of the sheet: attendance, tutor, material, old exams, exercise lists, extra points, project and seminar, each with how many say it (#128).
- Computer Science, Statistics, Mathematics, Physics and Chemistry in the 2027.1 offering: 871 sections of 426 courses in all.
- A guided path of three questions, with a funnel that counts the schedules left after each answer and a third question drawn on the week, by time or as a deck of weeks (#100, #104, ADR 0032).
- A new look: a window over the cerrado, with a rail, a side panel, tabs on a phone, light and dark themes and a landscape that follows the hour (#102, ADR 0033).
- The schedule as a record: a groove for each criterion and the week as a sound wave, next to the calendar and the table (#105).
- "É esta": the codes and sections to copy into SIGAA, and for each section what to take if it fills up (#106).
- A first screen that starts with the transcript or a search and shows a possible week (#103).
- Equivalent courses: the site suggests the courses of other campuses that count for the ones you chose, and you accept them one by one (#95).
- Passed and pending courses by name, with search and no codes to remember (#89).
- A campus control: only sections of the accepted campuses enter the schedules, Gama by default (#91, #92, ADR 0030).
- Equivalences and prerequisites of UnB's open data in the public file, with their source and date, and the logic to accept an equivalent course (#93, #94, ADR 0031).
- Sections at the same times as one option, with a button to swap one for another; six courses with 40 sections each are now searched in a third of a second (#101).
- Real 2027.1 offering on the public site: 133 courses and 229 sections, every one compared with SIGAA's page (#31, ADR 0028).
- Installable app that opens offline with the last term data (#29).
- System design page: today's architecture, enrollment day, the first bottlenecks and what v2 adds.
- Privacy page, a footer on every page and a public issue form to ask for corrections (#28, ADR 0029).
- Production on Vercel at <https://gradear.vercel.app>, a preview for every pull request and the uptime check turned on (#30).

### Changed

- The equivalences of Farmacologia (FCE0256) and Farmacologia Clínica (FCE0370) come from the published data again, like those of every other course, and no longer from the site itself. Nothing changes on the screen (ADR 0036).
- Schedule searches follow the credit limit per semester of the chosen curriculum, no longer 32 for everyone; when the degree or its limit is not known, the highest published limit applies. Saved and shared schedules still open above the limit. Eight terms of Medicina that had no schedule now have one (#277, ADR 0067).
- Four sentences in the spirit of "ACHOOU!": "ABRIU TURMA!" on the first visit that shows a new section (ADR 0063), "PEGOU TUDO!" when the last granted section is marked (ADR 0038), "Copiado! Agora é no SIGAA." after a copy, and "Embaralhando as grades…" while the schedules are counted (ADR 0043).
- The last screen says "ACHOOU!" to who has just chosen a schedule, and "Grade escolhida", its name in the menu, to who opens it again. It was "É esta" for both (ADR 0043).
- The standing format of the picture of the week is called "Em pé"; it was "Em pé, para story".
- A visit asks the network only for what can change: from 9 requests to 4 from the third visit on. The planner works offline right after an update (#240).
- Mutation testing asks for more: the floors go from 70% to 85% in the domain and from 50% to 80% in the rest, after new tests took the scores of `main` from 88.27% to 93.53% and from 83.19% to 92.34% (#203).
- The build reads gradear-dados in one request instead of more than 400, all from the same commit (#220).
- The page of the opinions and the privacy page name the sources without the note about permission.
- The site is now at <https://gradear.com.br>. The old address takes to the same page, with the choices saved on the device; the transcript has to be read again (ADR 0048).
- One connection can send up to 30 questionnaire answers in ten minutes, and the whole site up to 400 an hour (it was 60). The count no longer loses files when the inbox has more than 1,000. The IP address is not kept, and the privacy page says how it is used. When a limit is reached, the screen says why and keeps what was answered (ADR 0046).
- The opinions show the comments first, with one rating and the total. The name of each source left the screens (ADR 0043).
- Question 3 of the guided path opens on the deck; "Por horário" is one touch away (ADR 0043).
- "Meu curso" only marks what was passed, and says "semestre" where SIGAA says "nível" (ADR 0043).
- Final projects, internships and extension without a section are out of the weekly schedule, and not "without a section" (ADR 0043).
- Discarding and keeping a week stay within reach on a computer while the comments scroll.
- The privacy page says that the short sentences are approved before publication by the maintainer or, at the maintainer's request, by an external AI model that may also correct them and reads only excerpts with the names replaced by markers (ADR 0010).
- The site opens in the light theme on every device; the dark theme is one button away and the choice is remembered.
- A pixel art calendar with a sprout is the mark, in place of the owl; the side panel shows full course names (#125).
- The colour of the identity is the pink of the ipê tree, in place of the green, in both themes, the record, the icons and the exported picture (#131).
- The interface and the exported picture use IBM Plex Sans (#126).
- The profile quiz and the duels between two schedules gave way to the guided path.
- An address without a screen opens on the guided path; one that names a schedule still opens its week.

### Fixed

- In the guided path, interrupted searches no longer rule out unseen schedules or leave questions counting after a failure, and going back retries while keeping answers.
- A professor with no rating and no sentence to read no longer shows "há relatos" or "há comentários": the step of the professors and the compare screen tell how many reviews there are, as in "1 avaliação, ainda sem nota" (#274).
- The build accepts only regular files and folders from the data package and stops with a clear error on anything else (#269).
- The questionnaire refuses a result whose status is approved and whose mention does not approve (#268).
- A saved section whose course left the list is no longer reported as "o código parece ter mudado" when another course with the same name or equivalence already had that same section at the same time (ADR 0063).
- Farmacologia (FCE0256) and Farmacologia Clínica (FCE0370) are no longer offered in exchange for FAR0177 or FAR0004 alone: UnB's list of 2022 said so, and SIGAA asks for something else since. The site shows what SIGAA accepts, and who had already accepted one of the two no longer gets it in the schedules (ADR 0036).
- On iPhone, reopening Gradear or changing a course could make the schedule search fail even when schedules were available.
- A mandatory course without a section shows another course that counts as it, with its sections and the button to accept it. With none, the screen gives the day of the list, how old the equivalences are and where to check on SIGAA (ADR 0062).
- When no schedule fits, the site says which required courses clash, with the day and the hour, and offers the smallest set to make optional, even when more than one must go. The first screen of the path shows the same way out (ADR 0061).
- "Uma semana possível" counts the courses of that week, not of the whole list.
- The site accepts the campus where the degree of the student is given, instead of Gama for everybody: a student of Letras saw 1 of the 14 sections of Organização da Educação Brasileira (ADR 0058). Shared links and saved choices keep their campus when the degree changes. Equivalents wait for the degree before adding another campus, and leaving the tour clears the example’s default campus (#91).
- One connection can ask for 20 deletions of answers in an hour, counted apart from the answers it sends, and the screen says when that limit is reached (#236, ADR 0046).
- Answers sent at the same time are tried again instead of lost. When the site cannot tell whether an answer was saved, the screen says so and asks not to send it again (#241, ADR 0046).
- The names of the courses no longer break in the middle of a word on the card of the deck: a long word is cut where it can be read, and the card is wider on a laptop 1280 px wide.
- No missing course is called "not loaded yet" because the offering does not name its unit: the units come from the curricula.
- On wide screens the deck shows three whole cards again: the one in front covered the other two.
- "Meu curso" no longer uses the same taken course twice when the transcript already says what it fulfilled, names the equivalent it really counted, and undoes it with one touch.
- A course marked by hand as passed now counts for its equivalents, and taking it off stops counting.
- An equivalent counts one step only, from a course that was taken: a course only counted as fulfilled is no longer shown as "already taken", cannot be accepted into a schedule and fulfils nothing else in "Meu curso" (ADR 0031). Nothing saved on the device is erased; a record that does not say how a course was passed no longer counts it for equivalents until it is unmarked and marked again.
- The keyboard focus is visible on the accent buttons, and a pinned section no longer offers a plan B that never exists (#165).
- The side panel shows the right day for the data in Brazil's time zone (#115).
- A schedule with no waiting says "sem espera", and no longer "sem espera de espera" (#116).
- On a phone, the button to go on is always in view on the guided path, and no course name is cut in the week (#124).

## [0.1.0] - 2026-12-19

### Added

- Reader of UnB's meeting-time codes (`24T23`, `35M5 35T1`) that refuses a code it does not
  know, and a time-clash check with one bit mask per weekday (#11).
- Hard constraints: campus travel, credits, prerequisites and courses already passed (#12).
- Schedule generator that tries every possibility and keeps the best ones (#13).
- Twelve criteria, each with a value and a sentence in Portuguese (#15, ADR 0026).
- Score from 0 to 100 with its breakdown, from a priority list or from points (#16).
- Reader of the UnB transcript PDF on the student's own device (#17, ADR 0009).
- Documentation site, security policy and true badges (#9).
- Weekly mutation testing with a floor per group (#7) and monthly DORA metrics (#10).
- Background search in a Web Worker, cancelled by the next one (#14).
- Offering read from `gradear-dados` at build time, or an invented sample without a token (#24, ADR 0016).
- First screen: pick courses, see the best schedules and where each score comes from (#19).
- Official design system and its tokens (#2, ADR 0027).
- Weekly calendar with an equivalent table, and slots to avoid marked on it (#20).
- Professor ratings from UnDb next to each section and in the score, with the number of reviews (#25, ADR 0010).
- Priority list that changes the score at once, preferred shift, pinned sections, favourites and an address that carries every choice (#22).
- Transcript read on the device: courses already passed leave the schedules, and the pending mandatory ones with a section can be added at once (#18).
- Open schedule exported to a calendar file and to a picture, and the required course to let go when nothing fits (#23).
- Two or three schedules compared side by side, with the differences marked (#21).

[Unreleased]: https://github.com/p-magno/gradear/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/p-magno/gradear/releases/tag/v0.1.0
