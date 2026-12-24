# Tasks

- [x] Compare the current lockfile to the last successfully installed lockfile.
  Reinstall when the snapshot is missing or differs.
- [x] Exercise the action's parsed install command with matching and changed
  lockfiles, missing dependencies, and a failed install followed by a retry.
- [ ] Verify in GitHub Actions that both checkouts build, matching lockfiles
  install once, and changed lockfiles install twice.
- [ ] Confirm the Compressed size step takes under 17 seconds on a
  same-lockfile pull request and its comment reports all three bundles.
