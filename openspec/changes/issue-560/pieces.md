# Reuse dependencies in the compressed-size job

| Piece | Builds | Files | Test | Size | Waits on | Issues |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | Reuses the compressed-size dependency install when the lockfile matches | `.github/workflows/pr-ci.yml`, `pieces.md`, `tasks.md` | Temporary shell smoke test and GitHub Actions checks with matching and changed lockfiles | One workflow input and two checklists | None | https://github.com/kurkle/chartjs-chart-sankey/issues/560 |

## P1. Reuse the compressed-size dependency install

The action uses the same inline Bash command on the head and base checkouts.
It stores the last successfully installed lockfile in `node_modules` and
reuses the installed dependencies when the current lockfile matches.
