# Implementation Plan: v0.1 — Schedule Engine, Scores and Review Sources

**Spec**: `spec.md` · **Milestone**: `v0.1` · **Decisions**: ADRs 0001–0016

## Technical Context
- **Front end**: Next.js + React + TypeScript + Tailwind, installable web app (ADR 0006); deployed on Vercel (ADR 0013).
- **Engine**: pure TypeScript package inside the repo (`src/engine`), no framework imports, run in a Web Worker (ADR 0004).
- **Ports** (ADR 0011): `OfferingSource`, `CurriculumSource`, `TranscriptReader`, `ReviewSource`; UnB adapters in `src/adapters/unb`.
- **Data**: JSON files published by `gradear-dados`, fetched at build time with a read-only token (ADR 0016).
- **Quality** (ADR 0015): Vitest, fast-check, Playwright, StrykerJS, ESLint + Prettier, `npm audit`, SonarQube Cloud.

## Structure
```
src/engine/        meeting-time parser, bit masks, backtracking, hard constraints, top-k
src/criteria/      one pure function per Criterion → value 0..1 + explanation
src/scoring/       weights (tier list, character sheet) → score 0..100 + breakdown
src/transcript/    PDF reader (pdf.js) and manual entry
src/adapters/unb/  SIGAA code format, campuses, UnDb/spreadsheet/theme files
src/app/           Next.js screens (list, calendar, compare, weights)
tests/             unit, property, e2e (Playwright), fixtures with invented data only
```

## Order (vertical slices, test first)
1. Quality pipeline (US1).
2. Meeting-time parser and bit masks → hard constraints → backtracking with top-k (US2).
3. Criteria and scoring (US3).
4. Transcript reader and pending courses (US4).
5. Screens (US5), following the design system chosen in D001.
6. Review sources (US6), once `gradear-dados` publishes files.
