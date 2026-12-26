# AI-slop

[Browse projects](https://chxei.github.io/AI-slop/) or [play Sloppy Racing](https://chxei.github.io/AI-slop/sloppy-racing/) in desktop Chrome. The [game](sloppy-racing/) supports Georgian and English. For offline play, download [the standalone HTML file](sloppy-racing/docs/index.html).

## Publish a project

Commit the static site under `<project>/docs/` with an `index.html` entry point. Use relative links so assets work under `/AI-slop/<project>/`. Keep source files, dependencies and private data outside `docs/`.

On pushes to `main`, [GitHub Actions](.github/workflows/pages.yml) collects the sites, lists them on the homepage and deploys them together. Each project builds its own files before they are committed. The workflow skips dotfiles and rejects symbolic links.

To preview the published layout locally, run these commands from the repository root and open [the homepage](http://localhost:8000/AI-slop/).

```sh
preview=$(mktemp -d)
python3 scripts/build-pages.py "$preview/AI-slop"
python3 -m http.server 8000 --bind 127.0.0.1 --directory "$preview"
```
