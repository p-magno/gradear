# Feature Specification: v0.1 — Schedule Engine, Scores and Review Sources

**Feature Branch**: `001-v0-1-engine-scores-and-sources`
**Created**: 2026-12-12
**Status**: Clarified (grounded in `GLOSSARY.md` and ADRs 0001–0016)
**Milestone**: `v0.1`
**Audience**: the owner only (ADR 0001)

## User Scenarios & Testing

### User Story 1 — Quality Pipeline from Day One (Priority: P1)
As the repository owner, I want every pull request to run lint, formatting, unit and property tests with coverage, a dependency audit and the SonarQube Cloud quality gate, so that no code lands without the owner's quality pipeline (ADR 0015).

**Independent Test**: open a pull request with a smoke test and see every check run and report.

**Acceptance Scenarios**:
1. **Given** a pull request, **When** GitHub Actions runs, **Then** ESLint, Prettier, Vitest with coverage, `npm audit` and the SonarQube Cloud quality gate all run and block on failure.
2. **Given** the scheduled mutation workflow, **When** it runs, **Then** StrykerJS enforces >= 70% on the engine and criteria and >= 50% elsewhere, keeping the report.
3. **Given** the repository root, **When** a reviewer reads it, **Then** `README.md` shows only truthful badges, and `SECURITY.md`, `CHANGELOG.md` and `AI-USAGE.md` exist.

---

### User Story 2 — Every Feasible Schedule, Nothing Impossible (Priority: P1)
As a **Student**, I want every **Schedule** that can be built from my **Pending courses** and the **Term**'s **Sections**, and none that breaks a **Hard constraint** (ADR 0002).

**Independent Test**: feed a small offering whose feasible schedules are known by brute force and compare.

**Acceptance Scenarios**:
1. **Given** two **Sections** whose **Meeting times** overlap, **When** schedules are generated, **Then** no **Schedule** contains both.
2. **Given** consecutive classes on Gama and Darcy Ribeiro the same day without travel time, **When** generated, **Then** that combination is a **Campus travel conflict** and is cut.
3. **Given** a credit range, an unmet prerequisite or a **Course** already passed, **When** generated, **Then** schedules outside the range, with that **Course** or repeating a passed one are cut.
4. **Given** any random offering (property test), **When** generated, **Then** every **Schedule** respects every **Hard constraint**, and the set equals the brute-force set on small inputs.
5. **Given** a large offering, **When** generated in the browser (ADR 0004), **Then** the interface stays responsive and the best N schedules arrive without blocking it.

---

### User Story 3 — A Score I Can Understand (Priority: P1)
As a **Student**, I want each **Schedule** scored from 0 to 100 by my **Weights**, with a **Score breakdown** per **Criterion** (ADR 0003).

**Independent Test**: two schedules that differ only in one **Criterion** get scores whose difference equals that criterion's weighted contribution.

**Acceptance Scenarios**:
1. **Given** the criteria (free lunch hour, free days, no weekend classes, gaps between classes, compact days, maximum consecutive hours, morning or afternoon, professor rating, difficulty balance, courses that unlock the most prerequisites, seats left, "I'd rather not have class here"), **When** a **Schedule** is scored, **Then** each yields a value from 0 to 1 and a sentence explaining it.
2. **Given** a priority tier list, **When** the **Student** moves a **Criterion** between tiers, **Then** the **Weights** and every **Score** update live.
3. **Given** the **Character sheet**, **When** points are spent on **Criteria**, **Then** the **Weights** follow the points.

---

### User Story 4 — What Is Still Pending (Priority: P1)
As a **Student**, I want my **Transcript** read from the SIGAA PDF on my device, or typed by hand, so that Gradear knows my **Pending courses** (ADR 0009).

**Acceptance Scenarios**:
1. **Given** a transcript PDF, **When** loaded, **Then** it is parsed in the browser and never sent anywhere.
2. **Given** the parsed **Transcript** and the degree **Curriculum**, **When** combined, **Then** the **Pending courses** are those not passed whose prerequisites are met.
3. **Given** a parsing failure, **When** it happens, **Then** the **Student** can type or fix the passed **Courses** by hand.

---

### User Story 5 — See, Compare and Choose (Priority: P1)
As a **Student**, I want to see the ranked **Schedules**, open each as a weekly calendar, compare two or three side by side and keep the one I choose (ADR 0005).

**Acceptance Scenarios**:
1. **Given** the generated schedules, **When** listed, **Then** each shows its **Score** and one bar per **Criterion**.
2. **Given** a **Schedule**, **When** opened, **Then** a weekly calendar and an equivalent table show it, and colour is never the only cue.
3. **Given** two or three schedules, **When** compared, **Then** their differences are highlighted.
4. **Given** a chosen **Schedule**, **When** exported, **Then** an `.ics` file and an image are produced, and the URL reproduces the same state.
5. **Given** no feasible **Schedule**, **When** that happens, **Then** Gradear suggests which **Course** to drop.

---

### User Story 6 — Review Sources Side by Side (Priority: P2)
As a **Student**, I want each **Professor**'s evaluations from each **Review source** shown separately with their number of reviews, plus a summary weighted by those numbers (ADR 0010).

**Acceptance Scenarios**:
1. **Given** the published files in `gradear-dados` (ADR 0016), **When** the site is built, **Then** UnDb ratings, spreadsheet summaries and **Themes** appear per source with counts.
2. **Given** a **Professor** with no reviews, **When** shown, **Then** "no reviews" is neutral, never negative.

## Requirements

- **FR-001**: Generation and scoring run in a Web Worker in the browser (ADR 0004).
- **FR-002**: Everything specific to the University of Brasília sits behind ports (ADR 0011).
- **FR-003**: No accounts; favourites, weights and the parsed transcript live in browser storage (ADR 0012).
- **FR-004**: The interface is in Brazilian Portuguese; code and documents in English (ADR 0014).
- **FR-005**: Tests never use a real transcript (ADR 0009).

## Out of Scope (v0.1)
Archetype quiz and duels (v1), privacy page and correction channel (v1, before classmates use it), graduation planning, accounts and crowd criteria (v2).

## Dependencies
The collectors in the private `gradear-dados` repository (ADR 0004 there) publish the offering, curricula, UnDb snapshots, spreadsheet copies and themes.
