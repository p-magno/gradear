# 0049. The public file may take 350 KB compressed

- **Status:** Accepted
- **Date:** 2026-12-23
- **Delegated by the owner, reversible:** it is one constant.

## Context

The build stops when `public/data/term.json` takes more than 300 KB compressed, so that the file does not grow without anyone deciding how to split it. The official pass rates of 2022.1 (3,700 courses and course and professor pairs of 2027.1) add about 40 KB, and the file goes to 302 KB: the build would fail as soon as the data arrived.

## Decision

The limit is 350 KB. The rates stay in `term.json`, in the contract `passRates`.

## Consequences

- A first visit downloads about 40 KB more.
- There are about 48 KB left, and the comments grow every week. The next time the build stops, the answer is to split the data, not to raise the number again.

## Alternatives considered

- A file of their own for the rates, like the curricula: changes the contract and the loading of the screen.
- Only the rates by course: the rates by professor were asked for.
- A split of the offering by unit: the right answer later, and a larger change than this one needs.
