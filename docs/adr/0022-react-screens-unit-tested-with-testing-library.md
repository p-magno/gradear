# 0022. React screens unit-tested with Testing Library and jsdom

- **Date:** 2026-12-13
- **Status:** Accepted
- **Decides:** #51

React screens are unit-tested in Vitest with React Testing Library on jsdom: a test renders the screen and checks what a student sees (headings, text, buttons) by role and text. Server-only shells such as the root layout are rendered to static markup with external pieces (Google fonts) replaced by test doubles. No file is excluded from coverage: every screen counts towards the SonarQube Cloud gate (>= 80% on new code, ADR 0015). Playwright end-to-end tests keep covering whole flows.

**Owner's reason:** every screen stays inside the coverage gate with no exception list to watch, and Testing Library is the standard way React teams test components, the stack his job robot shows employers asking for (ADR 0006).

## Considered Options
- Vitest browser mode on a real Chromium (closer to a real browser, but slower and newer, with fewer examples).
- Playwright component testing (real browser, but its coverage does not reach SonarQube without extra setup).
- Excluding the Next.js shell files (`layout.tsx`, `page.tsx`) from coverage (one line today, but an exception that must be watched).
- Lowering the 80% gate (weakens the pipeline for everything).
