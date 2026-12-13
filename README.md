# Gradear

Gradear builds every conflict-free schedule a student can take next term, gives each one a score from 0 to 100 with
the reason behind every point, and helps them compare and choose. It starts at the University of Brasília (FCTE).

> **Status:** design phase. The decisions are recorded in [`docs/adr/`](docs/adr/) and the vocabulary in
> [`GLOSSARY.md`](GLOSSARY.md). Specification and issues come next; no code yet.

## Roadmap

Every milestone ships as fast as possible:

- **v0.1** — the schedule engine, criteria and scores, with the three review sources, for the owner.
- **v1** — FCTE classmates, before the 2027.1 enrollment.
- **v2** — graduation planning, criteria voted by students, the semester retrospective and the whole university.

## License

[GNU AGPL-3.0](LICENSE) ([ADR 0007](docs/adr/0007-agpl-3-0-license.md)). Data from UnDb and the evaluation spreadsheet
are used with their owners' permission and are not part of this repository.
