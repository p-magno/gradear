# 0024. Stay on TypeScript 5 until typescript-eslint supports 7

- **Date:** 2026-12-13
- **Status:** Accepted
- **Decides:** #54

Gradear stays on TypeScript 5. Dependabot ignores major versions of `typescript` (an `ignore` rule in `.github/dependabot.yml`) and keeps proposing the 5.x fixes. The TypeScript 7 pull request (#48) is closed.

The reason is outside the project: typescript-eslint, which comes inside `eslint-config-next`, refuses TypeScript 7 on purpose ("typescript-eslint does not support TS 7.0"), and its latest release (8.75.0, 2026-12-13) accepts only `typescript >=4.8.4 <6.1.0`. Issue #55 is the reminder to revisit this once typescript-eslint supports 7.

**Owner's reason:** the CI stays green and no pull request shows up that cannot be merged.

## Considered Options
- Move to TypeScript 6.0.3, the highest version typescript-eslint accepts today (closer to 7, but a major upgrade to test now).
- Leave #48 open and wait for support (a red pull request open for weeks or months).
- Drop typescript-eslint from the way: turn off its rules or replace ESLint with a linter that accepts TypeScript 7 (changes a pipeline tool and loses the Next.js lint rules).
