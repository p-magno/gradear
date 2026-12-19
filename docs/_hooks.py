"""MkDocs hooks: publish the root documents, the specs and the ADR list without copying them.

- GLOSSARY.md, SECURITY.md, CHANGELOG.md, AI-USAGE.md and specs/ stay where they are; the site reads them in place.
- Every docs/adr/NNNN-*.md is added to the navigation after adr/index.md, titled by its own heading.
"""

from pathlib import Path

from mkdocs.structure.files import File

REPO_ROOT = Path(__file__).resolve().parent.parent
ADR_DIR = REPO_ROOT / "docs" / "adr"

ROOT_DOCS = {
    "glossary.md": "GLOSSARY.md",
    "security.md": "SECURITY.md",
    "changelog.md": "CHANGELOG.md",
    "ai-usage.md": "AI-USAGE.md",
}


def on_files(files, config):
    for src_uri, root_name in ROOT_DOCS.items():
        files.append(_file(src_uri, REPO_ROOT / root_name, config))
    for path in sorted((REPO_ROOT / "specs").glob("*/*.md")):
        files.append(_file(path.relative_to(REPO_ROOT).as_posix(), path, config))
    return files


def _file(src_uri, path, config):
    return File.generated(config, src_uri, abs_src_path=str(path))


def on_config(config):
    for entry in config["nav"]:
        if "Architecture decisions" in entry:
            entry["Architecture decisions"].extend(
                {f"{path.name[:4]} — {_title(path)}": f"adr/{path.name}"}
                for path in sorted(ADR_DIR.glob("[0-9][0-9][0-9][0-9]-*.md"))
            )
    return config


def _title(path):
    first_line = path.read_text(encoding="utf-8").splitlines()[0]
    return first_line.removeprefix("# ").split(". ", 1)[-1].strip()


def on_page_markdown(markdown, page, config, files):
    """Root documents link to docs/adr/ from the repository root; on the site that folder is adr/."""
    return markdown.replace("](docs/adr/", "](adr/")
