# 10. Repository setup (step 5)

Compiled 2026-12-07. Step 5 of file 04: turn the four spikes into a publishable monorepo, using [uimed-vue](https://github.com/nexdom-healthtech/uimed-vue) as the reference for repository practice.

## User decisions

| Topic        | Decision                                                                     |
| ------------ | ---------------------------------------------------------------------------- |
| Distribution | Public npm, scope `@ghost-ds`                                                |
| Docs         | VitePress, English, demos as plain HTML with Ghost CSS (no `.vue` files)     |
| Tooling      | Vite+ (`vp`) for install, lint, format, tasks and library builds; global CLI |
| Reference    | uimed-vue: adopt the repository practice, keep Vue-specific parts for later  |

This resolves the distribution question in file 04.

## What was taken from uimed-vue

Adopted, adapted to a multi-package, framework-neutral repo:

- Vite+ as the single tool (`vp check`, `vp run`, `vp pack`, `vp staged`) and git hooks in `.vite-hooks/` (`pre-commit` runs `vp staged`, `commit-msg` runs commitlint).
- Conventional Commits with commitlint, in the hook and in CI.
- semantic-release on `main`, `beta`, `alpha`. Ghost uses `@semantic-release/exec` to set one shared version on every `packages/*` and publish them together (lockstep), instead of `@semantic-release/npm` for a single package.
- CI on pull requests (`ci.yml`) and CD on push (`cd.yml`): release, then docs to GitHub Pages.
- VitePress docs with the default theme and local search; the base path comes from `DOCS_BASE`.
- Dependabot, PR template, issue forms, devcontainer, VS Code settings, `AGENTS.md` with `CLAUDE.md` importing it.

Left out:

- **SonarCloud and Stryker mutation testing.** Ghost's tests are generated-exhaustive (equivalence, invariants, Chrome comparison), not unit tests over hand-written code. Revisit if hand-written runtime code grows.
- **Vitest and coverage.** The suites are plain Node scripts today. Moving them to Vitest (bundled with Vite+) is an open item, not a blocker.
- **Everything Vue-specific** (SFC components, `vue-tsc`, component demos in `.vue`, plugin install pattern, Vue Test Utils). Saved in Claude's memory (`uimed-vue-vue-patterns`) for a possible future Vue adapter package, which would live outside the neutral packages.

## Layout

The spikes moved into packages; the `spikes/` folder no longer exists.

| From                    | To                   | Package                       |
| ----------------------- | -------------------- | ----------------------------- |
| `spikes/token-pipeline` | `packages/tokens`    | `@ghost-ds/tokens`            |
| `spikes/component-spec` | `packages/specs`     | `@ghost-ds/specs`             |
| `spikes/recipe`         | `packages/recipes`   | `@ghost-ds/recipes`           |
| `spikes/behavior`       | `packages/behaviors` | `@ghost-ds/behaviors`         |
| `spikes/gallery`        | `tools/gallery`      | `@ghost-ds/gallery` (private) |
| (new)                   | `docs`               | `@ghost-ds/docs` (private)    |

Style Dictionary and the Terrazzo comparison script were removed: Terrazzo won in file 05.

Build pattern: each package's generators write to `build/`, then `vp pack` (tsdown) compiles TypeScript into `dist/` with `.d.ts` and copies CSS, JSON and Markdown. Scripts locate other packages by package name (`import.meta.resolve("<name>/package.json")`), so they work in the workspace and after install.

Tasks live in each package's `vite.config.ts` (`run.tasks`) with `dependsOn` on the packages they read, so `vp run -r build` and `vp run -r test` run in dependency order with caching.

## Usage skill for apps

Adapted from uimed-vue's `skills/uimed-vue`. Decided 2026-12-07: a separate package, `@ghost-ds/skill`, because the references come from the docs pages, which depend on all four packages (shipping it inside `@ghost-ds/tokens` would create a build cycle).

- `skills/ghost-ds/SKILL.md` is hand-written: packages, web and React Native rules, tiers, color, entry points, breaking changes.
- `references/` are generated at build time and not committed: guide pages and component pages converted from the docs (HTML blocks and `:::` markers dropped, links rewritten to files), plus `token-variables.md` with every CSS variable and its value per brand and mode.
- Component pages gained a markup code block (generated from the gallery renderer) so the web contract survives without the live demo.
- The test checks every import path against the packages' `exports`, every CSS variable against the brand CSS, links, coverage of specs and guide pages, and the page conversion.
- A peer dependency on the exact same `@ghost-ds/tokens` version keeps it in step. npm 7+ treats a peer mismatch as an install error, so apps upgrade all `@ghost-ds/*` packages together.

## Docs site

`docs/scripts/generate.mjs` writes, from the built packages and with no per-component code:

- `components/<name>.md`: description, tier and status, a live HTML demo (rendered by the gallery's renderer, styled by the real recipe CSS), usage for web and React Native, the spec contract and the behavior docs;
- `.vitepress/theme/components.generated.css`: imports every recipe CSS;
- `public/gallery/`: the built gallery, linked from each component page.

A new component appears on the site once its spec (and recipe, behavior) exists. `research/` is excluded from the site.

## Verified (2026-12-07)

| Check               | Result                               |
| ------------------- | ------------------------------------ |
| `vp check`          | passes (120 files formatted, 0 lint) |
| `vp run -r test`    | 17/17 tasks                          |
| Recipe equivalence  | 328,320 checks                       |
| Behavior model      | 105,117 invariant checks             |
| Behavior vs Chrome  | 57 sequences, 1,029 steps            |
| Gallery visual test | 4 sections match baselines           |
| Docs build          | OK; demo button renders brand color  |

## Open items

- Done 2026-12-07: public repository `douglas-martins/ghost-design-system`, docs on GitHub Pages, npm organization `@ghost-ds`, `NPM_TOKEN` secret (granular, `@ghost-ds` scope only, read and write, bypass 2FA, expires in 90 days or less: rotate it before then).
- Decided 2026-12-07: no npm release yet (formats are 0.1, only Button is full tier). Commits stay `chore`/`docs` until then; consider a `beta` branch for a first `1.0.0-beta.1` to test the pipeline.
- After the first release, switch to npm trusted publishing (OIDC from GitHub Actions, no token): it can only be configured for packages that already exist on npm.
- The first CD run passed (no release, docs deployed). CI (`ci.yml`) runs on pull requests and has not run yet.
- A repo `.npmrc` sets `lockfile=true` because a user-level `package-lock=false` stopped pnpm writing `pnpm-lock.yaml`. npm prints an "Unknown project config lockfile" warning; pnpm reads it.
- CI skips the gallery visual test until baselines are made in a pinned CI image (fonts and Chrome differ per machine).
- Tests are plain Node scripts, not Vitest.
- pnpm prints "Failed to create bin … vite/vitest" warnings caused by the Vite+ overrides; builds and tests are unaffected.
