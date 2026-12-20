# Feature Specification: The Guided Path and the New Look

**Feature Branch**: `005-guided-path-and-new-look` · **Created**: 2026-12-20 · **Milestone**: `v1`
**Input**: "make a site with every function we discussed" · **Decisions**: ADRs 0031, 0032, 0033

## User Stories

1. **Arrive and start (P1)**: in three seconds the student knows what it is and starts, with the transcript PDF or by searching courses. An example schedule is visible before anything is asked.
2. **Answer and narrow (P1)**: "O que não pode faltar?" and "O que estraga a sua semana?", with the number of schedules each option leaves. An option that leaves none cannot be picked and says why.
3. **Choose by the week (P1)**: the third question shows the week with the course names; what is equal stays quiet and what is in dispute lights up in its possible times. Every answer can be undone.
4. **Understand (P1)**: the score and where each point comes from, on every screen. The score never changes its ruler without the screen saying so.
5. **See it as a record (P2)**: "Semana | Disco" on the open schedule. Each groove is a criterion; touching one explains it. It stands still with reduced motion.
6. **Leave with it ready (P1)**: the codes and sections to type on SIGAA, with copy; the calendar file and the picture; and, for each section, what to take if it fills up.
7. **Go elsewhere (P1, v1.1)**: campus control and equivalent courses, as in spec 004.
8. **Everything else one touch away (P1)**: courses, list of schedules, week, comparison, priorities and transcript, with keyboard shortcuts on a computer.
9. **Light and dark (P2)**: follows the device, with a switch; the landscape follows the time of the day.

## Requirements

- **FR-501**: counts come from the complete search, never from the twenty schedules kept.
- **FR-502**: a search longer than 2.5 seconds stops, shows the best found so far, and says how many it saw and that there may be more.
- **FR-503**: sections of a course at the same times are one option, and the student sees all of them with their professors.
- **FR-504**: text contrast of at least 4.5:1 over any part of the landscape; touch targets of 44 px; everything works with the keyboard.
- **FR-505**: the landscape weighs at most 150 KB on a phone and never delays the first text.
- **FR-506**: addresses shared before this change still open.
