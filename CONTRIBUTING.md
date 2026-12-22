# Contributing

1. Open the repo in its devcontainer, or install [Vite+](https://viteplus.dev) and run `vp install`.
2. Create a short-lived branch named after the change (`add-badge-spec`, `fix-button-focus-ring`).
3. Follow the steps in [AGENTS.md](AGENTS.md#adding-a-component) for components, and the rules in `.claude/rules/` for each layer.
4. Commit with [Conventional Commits](https://www.conventionalcommits.org/) (`feat(recipes): …`, `fix(tokens): …`). The `commit-msg` hook checks it; the `pre-commit` hook runs `vp check --fix` on staged files.
5. Before opening a pull request, run what CI runs:

   ```sh
   vp check
   vp run depcruise
   vp run globals
   vp run -r test
   vp run --filter @ghost-ds/docs build
   vp run test:consumer
   vp run --filter @ghost-ds/docs test:e2e
   vp run test:mutations
   ```

   A surviving mutant fails the pull request: see [Mutation tests](AGENTS.md#mutation-tests).

6. Visual changes: review the gallery (`vp run --filter @ghost-ds/gallery serve`), then update baselines with `vp run test:update` in `tools/gallery` and say so in the pull request.
7. CodeRabbit reviews the pull request. Fix or answer each of its comments: every thread must be resolved before merging. If no review appears, comment `@coderabbitai review`.

## Releases

**Releases are turned off** until the project is ready to publish ([#62](https://github.com/douglas-martins/ghost-design-system/issues/62)): nothing is tagged or published, and no `@ghost-ds/*` package is on npm yet. The CD workflow releases only when the repository variable `RELEASES_ENABLED` is `true`. Then it works like this.

Merges to `main` release automatically with semantic-release. `feat` bumps the minor version, `fix` the patch, and `!` or `BREAKING CHANGE:` the major. Commits with the `root` scope (repository tooling, CI, devcontainer) never release. All `@ghost-ds/*` packages share one version. `beta` and `alpha` branches publish pre-releases.

Publishing needs the `@ghost-ds` npm organization and an `NPM_TOKEN` secret in the repository.

## Security

Report vulnerabilities privately, never in a public issue or pull request: see [SECURITY.md](SECURITY.md).
