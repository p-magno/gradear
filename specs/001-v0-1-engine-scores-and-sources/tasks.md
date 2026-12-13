---
description: "Vertical-slice TDD tasks for Gradear v0.1"
---

# Tasks: v0.1 — Schedule Engine, Scores and Review Sources

**Input**: `specs/001-v0-1-engine-scores-and-sources/{spec.md,plan.md}` · **Milestone**: `v0.1`

## Phase 0: Decisions (owner)

- [ ] D001 [DECISION] Choose the design tool after the spike (Claude Design, pen.dev, Paper, Google Stitch) and record the design system → ADR
- [ ] D002 [DECISION] Choose how monthly DORA metrics are collected (reuse the uirasu approach or another) → ADR

## Phase 1: Quality pipeline (US1)

- [ ] T001 [US1] Next.js + TypeScript + Tailwind skeleton with ESLint, Prettier and Vitest (coverage) and a smoke test
- [ ] T002 [US1] GitHub Actions CI (lint, format, tests with coverage, `npm audit`) and Dependabot *(depends on T001)*
- [ ] T003 [US1] SonarQube Cloud with a required quality gate, `sonar.sources` limited to product code *(depends on T002)*
- [ ] T004 [US1] StrykerJS mutation workflow (weekly and manual; >= 70% engine/criteria, >= 50% rest) *(depends on T002)*
- [ ] T005 [US1] fast-check and Playwright set up with one example each *(depends on T001)*
- [ ] T006 [US1] `SECURITY.md`, `CHANGELOG.md`, truthful badges, MkDocs Material site on GitHub Pages
- [ ] T007 [US1] Monthly DORA metrics workflow *(blocked by D002)*

## Phase 2: Engine (US2)

- [ ] T008 [US2] Meeting-time parser for the SIGAA code (e.g. `24T23`) into weekday/slot bit masks, behind the UnB adapter
- [ ] T009 [US2] Hard constraints: time clash, campus travel conflict, credit range, prerequisites, already passed *(depends on T008)*
- [ ] T010 [US2] Backtracking generator with pruning and top-k, with a brute-force property test on small inputs *(depends on T009)*
- [ ] T011 [US2] Run the generator in a Web Worker with cancellation *(depends on T010)*

## Phase 3: Criteria and score (US3)

- [ ] T012 [US3] Criterion functions (value 0..1 + explanation) for the twelve criteria in the spec *(depends on T010)*
- [ ] T013 [US3] Score 0..100 with breakdown; weights from the tier list and the character sheet *(depends on T012)*

## Phase 4: Transcript (US4)

- [ ] T014 [US4] Transcript PDF reader in the browser (pdf.js) with invented fixtures; references NoFluxo, Integralizei_UnB, MonitoraUnB
- [ ] T015 [US4] Manual entry and correction of passed courses; pending courses from the curriculum *(depends on T014)*

## Phase 5: Screens (US5)

- [ ] T016 [US5] Ranked list with score bars *(depends on T013, D001)*
- [ ] T017 [US5] Weekly calendar with an equivalent table view *(depends on T016)*
- [ ] T018 [US5] Compare two or three schedules with highlighted differences *(depends on T017)*
- [ ] T019 [US5] Live weights, pin section, "I'd rather not have class here", favourites, state in the URL *(depends on T016)*
- [ ] T020 [US5] Export `.ics` and image; suggest which course to drop when nothing fits *(depends on T018)*

## Phase 6: Review sources (US6)

- [ ] T021 [US6] Build-time fetch of the `gradear-dados` files with a read-only token; JSON schemas as the contract
- [ ] T022 [US6] Per-source display with counts and the count-weighted summary *(depends on T021)*
