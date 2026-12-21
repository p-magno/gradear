# Benchmark of other universities

Task [#41](https://github.com/p-magno/gradear/issues/41), story 7 of spec 003. Checked on 2026-12-21.

!!! note "Scope delegated by the owner, reversible"

    The owner delegated the choice of universities, because a research list is cheap to change.
    Four run SIGAA (UFRN, UFC, UFPB, UFPA), because the UnB adapter may carry over.
    Four large ones do not (USP, Unicamp, UFRJ, UFMG).
    Student numbers were not compared. UFPI, UFRRJ, UFMS and others were not studied.

## Method and limits

- Only public pages, search results and public repositories. No login, no form was submitted, no scraping.
- Blocking of automated reading was not tested. This page reports only published statements about it.
- No terms of use about automated reading were found for any university. Not finding them is not a permission.
- "Not confirmed" means no public source was found in this short search. It does not mean the thing does not exist.
- "No tool found" means the same.

## What an adapter provides

The files in `src/adapters/unb/` are the ports of [ADR 0011](../adr/0011-university-specific-code-behind-ports.md):

| Port          | What it does                                            |
| ------------- | ------------------------------------------------------- |
| Offering      | The sections of a term: professors, room, seats         |
| Meeting times | Reads codes such as `24T23` with the university's hours |
| Campus, terms | Campus list, travel time, term dates                    |
| Catalog       | Degrees, curricula, prerequisites, equivalences         |
| Transcript    | Reads the student's PDF in the browser                  |
| Reviews       | Evaluations of professors and courses                   |

The reader that collects the UnB data lives outside this repository. The [system design](../system-design.md) says UnB's SIGAA refuses
automated search, so the collector reads a page saved by the browser. Another university may need the same step.

## Comparison

Effort per port:

- **Reuse**: same system as UnB. Expect configuration and small fixes. This is an estimate, not a test.
- **New**: a new reader or parser.
- **New, sample needed**: nothing to write it from until a student gives an anonymised file.
- **Unknown**: no public source was confirmed.

| University | System     | Offering            | Meeting times    | Campus, terms | Catalog | Transcript           | Reviews   |
| ---------- | ---------- | ------------------- | ---------------- | ------------- | ------- | -------------------- | --------- |
| UFRN       | SIGAA      | Reuse               | Reuse, new hours | New data      | Reuse   | Reuse, sample needed | No source |
| UFC        | SIGAA      | Reuse               | Reuse, new hours | New data      | Reuse   | Reuse, sample needed | No source |
| UFPB       | SIGAA      | Reuse               | Reuse, new hours | New data      | Reuse   | Reuse, sample needed | No source |
| UFPA       | SIGAA      | Reuse               | Reuse, new hours | New data      | Reuse   | Reuse, sample needed | No source |
| USP        | JupiterWeb | New                 | New              | New data      | New     | New, sample needed   | No source |
| Unicamp    | DAC        | New                 | New              | New data      | New     | Unknown              | No source |
| UFRJ       | SIGA       | New                 | New              | New data      | New     | New, sample needed   | No source |
| UFMG       | SIGA       | New, per department | New              | New data      | New     | New, sample needed   | No source |

"No source" means no equivalent of UnDb or of the student spreadsheet was looked for in depth.
The UnB reviews port is tied to UnB sources ([ADR 0010](../adr/0010-review-sources-and-public-display.md)).

## SIGAA universities

### UFRN

- **Offering:** a [public class search form](https://sigaa.ufrn.br/sigaa/public/turmas/listar.jsf) opens without login. Results were not requested.
- **Curricula:** a [public course list](https://sigaa.ufrn.br/sigaa/public/curso/lista.jsf?nivel=G&aba=p-graduacao) leads to course pages
  that announce curricula. Prerequisites on those pages: not confirmed.
- **Transcript:** not confirmed.
- **Open data:** the best of the eight. [Classes](https://dados.ufrn.br/dataset/turmas), [courses, curricula and
  enrollments](https://dados.ufrn.br/group/ensino). The
  [class dictionary](https://dados.ufrn.br/dataset/turmas) has the schedule text, capacity and campus. The latest class file listed is 2025.2,
  too old to plan next term. [Enrollment files](https://dados.ufrn.br/dataset/matriculas-componentes) reach 2026.2 and their dictionary has
  grade and status, so pass rates per section can be computed.
- **Student tools:** no tool found.
- **Automated reading:** not confirmed.

### UFC

- **Offering:** a [public class search form](https://si3.ufc.br/sigaa/public/turmas/listar.jsf) opens without login.
- **Curricula:** a [public course list](https://si3.ufc.br/sigaa/public/curso/lista.jsf?nivel=G&aba=p-graduacao) leads to course pages that
  announce curricula. Prerequisites: not confirmed.
- **Transcript:** undergraduates generate it in SIGAA
  ([university quick guide for new students](https://sisu.ufc.br/wp-content/uploads/2026/02/guia-rapido-ufc-2026.pdf)). File layout: not
  confirmed.
- **Open data:** there is a [portal](https://dados.ufc.br/). A [search for "turmas"](https://dados.ufc.br/dataset/?q=turmas) found no
  undergraduate section data.
- **Student tools:** no tool found. [Planeja UFCA](https://github.com/IrlanBarros/planeja-ufca) serves another university (UFCA) on SIGAA.
- **Automated reading:** not confirmed.

### UFPB

- **Offering:** a [public class search form](https://sigaa.ufpb.br/sigaa/public/turmas/listar.jsf) opens without login, and the university's
  [knowledge base documents it](https://conhecimento.sti.ufpb.br/books/portal-publico/export/pdf).
- **Curricula:** a [public course list](https://sigaa.ufpb.br/sigaa/public/curso/lista.jsf?nivel=G&aba=p-graduacao) leads to course pages that
  announce curricula. Prerequisites: not confirmed.
- **Transcript:** not confirmed.
- **Open data:** no portal found.
- **Student tools:** [Aquário](https://github.com/aquario-ufpb/aquario), for the Informatics Center; a
  [term planner is an open issue](https://github.com/aquario-ufpb/aquario/issues/290).
- **Automated reading:** not confirmed.

### UFPA

- **Offering:** a [public class search form](https://sigaa.ufpa.br/sigaa/public/turmas/listar.jsf) opens without login.
- **Curricula:** a [public course list](https://sigaa.ufpa.br/sigaa/public/curso/lista.jsf?nivel=G&aba=p-ensino) leads to course pages that
  announce curricula. Prerequisites: not confirmed.
- **Transcript:** not confirmed.
- **Open data:** there is a [portal](https://dados.ufpa.br/). A [search for "turmas"](https://dados.ufpa.br/dataset/?q=turmas) found nothing.
- **Student tools:** no tool found.
- **Automated reading:** not confirmed.

### Other SIGAA sites seen

- UFBA has a public SIGAA used by a student tool, [que-hora-e-essa](https://github.com/ic-ufba/que-hora-e-essa).

## Universities with other systems

### USP

- **Offering:** [public in JupiterWeb](https://uspdigital.usp.br/jupiterweb/obterTurma?sgldis=MAC0110), per course, with times, professors,
  seats and enrolled.
- **Curricula:** [prerequisites are public per course](https://uspdigital.usp.br/jupiterweb/listarCursosRequisitos?coddis=MAC0121).
- **Transcript:** PDF from JupiterWeb, with login
  ([tutorial](https://www.esalq.usp.br/siesalq/sites/default/files/Historico-com-media-suja.pdf)).
- **Open data:** no central source found. One faculty has [its own page](https://dados.fflch.usp.br/turmas).
- **Student tools:** [MatrUSP](https://github.com/matrusp/matrusp), with an [active fork](https://github.com/trqt/matrusp);
  [USPY scraper](https://github.com/Projeto-USPY/uspy-scraper). MatrUSP reads JupiterWeb daily, so reading it has precedent.
- **Automated reading:** not confirmed.

### Unicamp

- **Offering:** the [Caderno de Horários](https://www.dac.unicamp.br/portal/caderno-de-horarios/2026/2/S/G) is public, by unit. A
  [course page](https://www.dac.unicamp.br/portal/caderno-de-horarios/2026/2/S/G/IC/MC102) has classes, times, rooms, seats and professors.
- **Curricula:** the [public catalogue](https://www.dac.unicamp.br/sistemas/catalogos/grad/catalogo2026/) has a curriculum per degree. Where
  prerequisites are published: not confirmed.
- **Transcript:** not confirmed.
- **Open data:** not confirmed.
- **Student tools:** no tool found.
- **Automated reading:** [`robots.txt`](https://www.dac.unicamp.br/robots.txt) asks for 10 seconds between requests. It does not disallow the
  Caderno de Horários.

### UFRJ

- **Offering:** SIGA has [timetable pages per curriculum](https://siga.ufrj.br/sira/inscricao/GradeHoraria.jsp?distribuicaoCurricular_oid=19752C45-92A4-F79A-0B10-6AA3DC70319A)
  that opened without login. Coverage of all degrees: not confirmed.
- **Curricula:** a [student manual](https://sigadocker.ufrj.br/fotos/conhecendo_o_siga_manual_do_aluno_ufrj.pdf) says requirements can be
  seen in the portal. Public access to them: not confirmed.
- **Transcript:** SIGA issues the boletim, the histórico and the BOA
  ([manual](https://sigadocker.ufrj.br/fotos/conhecendo_o_siga_manual_do_aluno_ufrj.pdf)).
- **Open data:** the [open data plan](https://ufrj.br/wp-content/uploads/2020/08/pdav2_-_ufrj.pdf) lists the course offering. Published data:
  not confirmed.
- **Student tools:** [AutoGrade](https://github.com/DaviMattos14/AutoGrade), for Computer Science, reads the BOA PDF.
- **Automated reading:** not confirmed.

### UFMG

- **Offering:** no central public source found. Departments publish their own, such as
  [Computer Science](https://dcc.ufmg.br/oferta-de-disciplinas-1o-semestre-de-2026/) (code, name, time, professor; no seats).
- **Curricula:** units publish curriculum PDFs, such as
  [Data Science](https://dcc.ufmg.br/wp-content/uploads/versao_curricular_BCD_2025.pdf). No central source found. Whether prerequisites are public: not confirmed.
- **Transcript:** PDF with a QR code, issued in SIGA with login
  ([registrar guide](https://www2.ufmg.br/drca/content/download/31627/209678/file/emissaohistoricoqrcode_vers%C3%A3o%20final.pdf)).
- **Open data:** the [portal](https://dados.ufmg.br/dataset/) has places and enrollment numbers. Section data: not found.
- **Student tools:** [DCCHub](https://github.com/amaralthalesalves/dcchub), for Computer Science, with a schedule builder and ratings.
- **Automated reading:** not confirmed.

## Conclusion

Cheapest to support next, in order:

1. **UFRN.** SIGAA, public pages and section-level open data, found nowhere else in this list. The data also give pass rates (story 6).
2. **UFC, UFPB and UFPA, tied** (alphabetical). SIGAA with public class search and course lists. No published source separates them for
   the ports.
3. **USP.** The easiest without SIGAA: offering and prerequisites are public. MatrUSP already serves this need.
4. **Unicamp.** Clean public timetable. Prerequisites and transcript are still open.
5. **UFRJ.** Public timetable pages, but coverage and curricula are not confirmed.
6. **UFMG.** One source per department. The most work.

Before committing to a SIGAA university, "reuse" has to be checked port by port. A person does it, not a robot:

| Port          | What to validate                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| Offering      | Save one class search result page and run it through the UnB reader                                          |
| Meeting times | Compare the university's time blocks with the UnB table in `meeting-time.ts`                                 |
| Campus, terms | Find the campus list, travel times and term dates in official pages                                          |
| Catalog       | Save one curriculum page: check that it has prerequisites and equivalences and that they can be read         |
| Transcript    | Get one anonymised PDF from a student and run it through the UnB parser                                      |
| Reviews       | Find out whether a source exists and whether its owner allows the use; without one, this port has no adapter |

The code also needs a small change for any second university: the offering file type fixes `university: "unb"`.
