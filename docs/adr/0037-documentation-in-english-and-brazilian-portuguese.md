# 0037. Documentation in English and Brazilian Portuguese

- **Date:** 2026-12-21
- **Status:** Accepted
- **Relates to:** ADR 0014, ADR 0015

ADR 0014 keeps the documentation in English, while the interface and the users are Brazilian.

## The owner's decision

The README exists as two files, `README.md` (English) and `README.pt-BR.md`, each with a language selector at the top.
The documentation site is bilingual, with a language button, built by the `mkdocs-static-i18n` plugin pinned in
`requirements-docs.txt`.

English stays the source. A translation sits beside it as `<page>.pt-BR.md`, and a page without one is served in English
on the Portuguese site. The pages for visitors are translated (home, system design, glossary, application health,
security policy and the index of this list). This extends ADR 0014, which still holds for code, identifiers, issues and
commits.

**Owner's reason:** Brazilian students can read the visitor pages in their language, and the English documentation stays
complete for international readers.

## Consequences

- A change to a translated page changes its `.pt-BR.md` sibling in the same pull request; nothing checks this.
- ADRs, specs, research, the changelog and the AI usage log are not translated. The design system is already written in
  Portuguese and is the same on both sites.
- The plugin's `material` extra asks for an older Material for MkDocs than the one pinned here, so the extra is not
  installed; the strict build is the check.
- The plugin only translates files inside `docs/`, so `docs/` now holds symbolic links to the glossary, the security
  policy, the changelog, the AI usage log and `specs/`, in place of the hook that added them from the repository root.
  The files themselves do not move.
- The search uses the English and Portuguese rules on both sites.
