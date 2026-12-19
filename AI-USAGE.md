# AI usage

| Date | What the AI did | What the owner did |
| --- | --- | --- |
| 2026-12-12 | Ran the grilling (questions and options in rounds), researched existing schedule tools and the Cerradinho API, drafted the ADRs, the glossary and the README | Made every decision and gave the reasons recorded in each ADR; reviewed and published |
| 2026-12-13 | Wrote the Next.js skeleton, the unit, property and end-to-end tests, the CI workflow, Dependabot and the SonarQube configuration from the owner's decisions (ADRs 0006, 0013, 0014, 0015) | Chose the tools and the folder layout, reviewed every file and merges the pull request |
| 2026-12-13 | Wrote the screen unit tests with Testing Library and jsdom (#51), the Vitest config change and ADR 0022 | Chose Testing Library with no coverage exclusions; reviewed and merges the pull request |
| 2026-12-13 | Found why Dependabot pull requests never got the SonarQube Cloud check, laid out the options, wrote ADR 0023 and turned the skipped scan into a failing step (#53) | Chose the Dependabot secret and the failing step; registers the token himself; reviewed and merges |
| 2026-12-13 | Read why the TypeScript 7 pull request (#48) failed, laid out the options, wrote ADR 0024 and the Dependabot `ignore` rule (#54) | Chose to stay on TypeScript 5 with the rule and a reminder issue (#55); reviewed and merges |
| 2026-12-14 | Gemini 4 Neon second review of #44, #47 and #56: `sonar.qualitygate.wait=true` so the required check (ADR 0015) enforces the gate, and `engines.node` 26.x as ADR 0019 says | Ran the review, checked the findings and wrote the change | Asked for the review and its fixes; reviews and merges |
| 2026-12-18 | Added application health, runtime error signals, smoke tests and the scheduled uptime check (#59) | Chose existing monitoring tools. Review pending. |
| 2026-12-19 | Wrote the tests, the meeting-time parser and the bit-mask clash check (#11, ADR 0004), and broke the code by hand in 12 ways to check the tests | Set the priority (a version he would use for his own 2027.1 enrolment). Review pending. |
| 2026-12-19 | Wrote the constraints, the generator, the criteria, the score, the transcript reader, the mutation and DORA workflows and the documentation site (#7, #9, #10, #12, #13, #15, #16, #17); checked the transcript reader against one real document on the owner's computer, reporting counts only | Asked for the issues to be closed, delegated the decisions that are cheap to undo (ADR 0026 and the constants in the code) and their merge. His own review of this code is pending. |
