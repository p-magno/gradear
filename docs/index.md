# Gradear

Gradear builds every conflict-free schedule a student can take next term, gives each one a score from 0 to 100 with the
reason behind every point, and helps them compare and choose. It starts at the University of Brasília (FCTE).

## Where to start

- [Glossary](glossary.md): the vocabulary used in the code, the specs and the interface.
- [Architecture decisions](adr/index.md): one record per decision, with the owner's reason.
- Specs: [v0.1](specs/001-v0-1-engine-scores-and-sources/spec.md),
  [v1](specs/002-v1-classmates-release/spec.md) and [v2](specs/003-v2-graduation-crowd-and-university/spec.md).
- [Application health](health.md), [security policy](security.md), [changelog](changelog.md) and
  [AI usage](ai-usage.md).

## Roadmap

Every milestone ships as fast as possible:

- **v0.1**: the schedule engine, criteria and scores, with the three review sources, for the owner.
- **v1**: FCTE classmates, before the 2027.1 enrollment.
- **v2**: graduation planning, criteria voted by students, the semester retrospective and the whole university.

## Source

The code is on [GitHub](https://github.com/p-magno/gradear) under the [GNU AGPL-3.0](https://github.com/p-magno/gradear/blob/main/LICENSE).
