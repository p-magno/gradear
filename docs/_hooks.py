"""MkDocs hooks: the ADR list in the navigation and the links of the root documents.

- GLOSSARY.md, SECURITY.md, CHANGELOG.md, AI-USAGE.md and specs/ stay where they are; docs/ holds symbolic links to
  them, because the i18n plugin only translates files inside docs/ (ADR 0037).
- Every docs/adr/NNNN-*.md is added to the navigation after adr/index.md, titled by its own heading.
"""

from pathlib import Path

ADR_DIR = Path(__file__).resolve().parent / "adr"


def on_config(config):
    for entry in config["nav"]:
        if "Architecture decisions" in entry:
            pages = entry["Architecture decisions"]
            for path in sorted(ADR_DIR.glob("[0-9][0-9][0-9][0-9]-*.md")):
                adr = {f"{path.name[:4]} — {_title(path)}": f"adr/{path.name}"}
                if adr not in pages:
                    pages.append(adr)
    return config


def _title(path):
    first_line = path.read_text(encoding="utf-8").splitlines()[0]
    return first_line.removeprefix("# ").split(". ", 1)[-1].strip()


def on_page_markdown(markdown, page, config, files):
    """Root documents link to docs/adr/ from the repository root; on the site that folder is adr/."""
    return markdown.replace("](docs/adr/", "](adr/")
