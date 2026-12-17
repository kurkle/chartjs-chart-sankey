# AGENTS.md

Rules for agents working in chartjs-chart-sankey. Each is here because it is easy to get wrong.

## Commits and releases
- Use Conventional Commits; `.githooks/commit-msg` rejects anything else. semantic-release (`.releaserc.json`, default preset) publishes on `fix`, `feat` and `perf`, so use those only when the published package (`dist`) changes; otherwise use `test`, `docs`, `chore`, `refactor` or `ci` (see `test:` and `docs:` commits such as 99b7c59 and f83e88d).
- Every commit message reaches `main` and can trigger a release: amend instead of adding "address review" commits.
- Write the full issue URL in a commit body, never a bare `#123`; put `Closes #123` in the pull request body only.
- Never use `--no-verify`. `.githooks/pre-commit` runs lint, typecheck, build, tests and docs, and may take minutes.
- The package is 0.x (`version` is `0.0.0-development`). A breaking change is allowed in a minor release: describe it in the commit body and pull request, never with a `BREAKING CHANGE` footer, which would publish 1.0.0.

## Tests
- Reference images in `test/fixtures/*.png` are made only by `npm run fixtures:update` (Chromium alone; see `vitest.browser.config.ts:5-14`). A changed image is a finding to explain in the pull request, never to regenerate silently.
- `npm test` loads the built package, so run `npm run build` first. Lint is `npm run lint` (Biome); `npm run format` fixes it.

## Design
- Larger features are specified under `openspec/` (`specs`, `changes`), as in d753a43 (#519), 8b5cf8f (#511) and f83e88d (#520); follow it for new options.

## Writing
- All text is in English, written for a reader who knows nothing of the task.
