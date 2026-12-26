"""Assemble the Pages artifact in a fresh directory from the repository root."""

import re
import sys
from html import escape
from pathlib import Path
from shutil import copytree, ignore_patterns
from urllib.parse import quote, unquote

site = Path(sys.argv[1])
site.mkdir()
home = Path("index.html").read_text(encoding="utf-8")
links = []

for project in sorted(Path(".").iterdir()):
    docs = project / "docs"
    if project.name.startswith(".") or not (docs / "index.html").is_file():
        continue
    if project.is_symlink() or docs.is_symlink() or any(p.is_symlink() for p in docs.rglob("*")):
        raise SystemExit(f"Cannot publish symlinks in {docs}")

    print(f"Publishing {docs} at /{project.name}/")
    copytree(docs, site / project.name, ignore=ignore_patterns(".*"))
    href = f"./{quote(project.name)}/"
    if f'href="{href}"' not in home:
        title = escape(project.name.replace("-", " ").replace("_", " ").title())
        links.append(f'<a href="{href}">{title} <span aria-hidden="true">↗</span></a>')

for target in re.findall(r'(?:href|src)="\./([^"]+)"', home):
    path = site / unquote(target)
    if target.endswith("/"):
        path /= "index.html"
    if not path.is_file():
        raise SystemExit(f"Broken homepage link to {target}")

(site / "index.html").write_text(
    home.replace("<!-- more projects -->", "\n".join(links)), encoding="utf-8"
)
