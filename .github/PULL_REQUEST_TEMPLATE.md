## What and why

<!-- One or two sentences. Link the issue if there is one. -->

## Checklist

- [ ] Sources only: no hand edits in `dist/`, `build/` or generated docs
- [ ] No framework code, and no green colors
- [ ] `vp check` and `vp run -r test` pass locally
- [ ] No new surviving mutants; each new `Stryker disable` comment gives its reason
- [ ] Visual changes reviewed in the gallery; baselines updated with `vp run test:update` (say which)
- [ ] Docs in `docs/research/` updated if a decision changed
