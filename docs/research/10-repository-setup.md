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

- **Stryker mutation testing and SonarQube Cloud.** Left out at first; both added later, see [Mutation tests](#mutation-tests-issue-41) and [Static analysis](#static-analysis-sonarqube-cloud).
- **Vitest and coverage.** Left out at first; added later, see [Tests and coverage](#tests-and-coverage-issue-3).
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

## Static analysis (SonarQube Cloud)

Adapted from uimed-vue, which runs `@sonar/scan` in CI with `sonar-project.properties` and `sonar.qualitygate.wait=true`. Set up 2026-12-07:

- Project `douglas-martins_ghost-design-system` in organization `douglas-martins` (public). It started with Automatic Analysis; CI-based analysis replaces it, so Automatic Analysis must be turned off in the project's Administration → Analysis Method.
- `vp run sonar` (root task, `@sonar/scan`) runs it with the `SONAR_TOKEN` secret: in CI on every pull request (skipped for forks, which get no secrets) and in CD on `main`, `beta`, `alpha` before semantic-release, so a failing gate stops a release.
- Coverage was excluded at first, because the tests produced no report; it is measured now (below).
- The first automatic analysis found 17 issues, all in scripts, tests and workflows; all fixed before switching (sort comparators, regexes without backtracking, `Number.parse*`, no command-line paths, no `http://` URL, actions pinned to commit SHAs).
- Read-only SonarQube MCP for agents (decided 2026-12-07): Docker image `sonarsource/sonarqube-mcp`, pinned, `SONARQUBE_READ_ONLY=true`, toolsets `issues, quality-gates, rules, measures, security-hotspots`, token from the developer's `SONAR_TOKEN` environment variable. `code-reviewer` uses it; the public REST API is the fallback. Evaluation: useful but not essential, because the project is public and its API needs no token.
- Later option: SonarSource's secretless GitHub Actions authentication (OIDC, `SonarSource/sonarqube-auth-action`) would remove the `SONAR_TOKEN` secret.

## Tests and coverage ([issue #3](https://github.com/douglas-martins/ghost-design-system/issues/3))

Decided 2026-12-07: 100% coverage of the hand-written code, and every test inside a `__tests__/` folder.

- Unit tests (`__tests__/*.test.mjs`) run with Vitest from the root (`vp run test`), with a 100% threshold. CI and CD run them before the SonarQube Cloud analysis, which reads `coverage/lcov.info`.
- Measured: package scripts and runtimes, the Terrazzo config, the gallery scripts, the docs generator, VitePress config and theme. Not measured: `vite.config.ts` files.
- The generators and validators run on import, so the tests import them against a virtual file system (`__tests__/support/virtual-fs.mjs`) instead of changing them to export functions.
- The checks on built output (equivalence, behavior model, Chrome comparison, native flow, skill, visual) stay plain Node scripts, moved from `test/` to `__tests__/`.
- Root `devDependencies` also name `vite` (the Vite+ build): without it, pnpm installs the real `vite` as a peer of `@vitest/coverage-v8`, despite the override.

## Mutation tests ([issue #41](https://github.com/douglas-martins/ghost-design-system/issues/41))

Decided 2026-12-07: Stryker is a quality gate, and a pull request fails when any mutant survives (`high`, `low` and `break` at 100). This reverses the first decision. It was made when Ghost's tests were only the generated-exhaustive ones; since issue #3 the hand-written code has unit tests, and 100% coverage only shows that lines run, not that a test would notice them changing. Writing the tests to this gate found real defects: a demo markup indenter that could glue lines together, and a gallery server that served sibling folders of `dist`.

- Mutated: what coverage measures. Package scripts and runtimes, the Terrazzo config, the gallery scripts (`serve.mjs` included), the docs generator, VitePress config and theme.
- Left out: `vite.config.ts` files (task wiring), tests and generated output.
- Runner: `@stryker-mutator/vitest-runner`, which runs only the tests that cover each mutant. The browser suites and gallery screenshots are not part of the run; unit tests cover the same code.
- `inPlace`, because Stryker's sandbox copy resolves workspace packages outside the copy. Tests stub `process.cwd()` instead of `process.chdir()`, which worker threads lack. The virtual file system refuses the writes, copies and removals Node would refuse, so mutated options can't pass unnoticed.
- A mutant no test can see is removed by simplifying the code when possible; otherwise one `Stryker disable next-line <Mutator>: <reason>`. Most are the `"utf8"` argument before `JSON.parse`.
- Snapshots of made-up components pin generated text and data.
- CI: last step of "Check and test", already required by the ruleset, so the ruleset is unchanged. The HTML report is uploaded when it fails. Not in CD: `main` only takes commits that passed it.
- No incremental mode: Stryker tracks changes to source and test files, not to snapshots, fixtures or test helpers, so it could reuse stale results.
- Cost: about 3,400 mutants. On a 12-core machine, 3 minutes with 11 workers and 5 with 3. CI's runner takes 6 minutes with 4.
- The tests must pass on a fresh checkout, where no build folder exists: a test that expects output to be removed creates a stale file first.

Decided 2026-12-08: `concurrency` is 4. With the default (11 processes on a 12-CPU machine), WSL went down about 30 seconds into a run. The same run succeeded right after the restart, and others had before, so the load is the likely trigger and the root cause is unknown. CI's runner already used 4.

## Pull request review ([issue #42](https://github.com/douglas-martins/ghost-design-system/issues/42))

Decided 2026-12-08: CodeRabbit is the review of record on pull requests. The local `code-reviewer` and `/code-review` stay as the review before opening one, but they leave nothing on the pull request and don't see Dependabot or github.com edits.

User decisions:

- **Advisory.** Not a required check: rate limits or an outage must not block a merge. "Protect main" already requires review threads to be resolved.
- Reviews Dependabot pull requests, not drafts.
- One collapsed walkthrough comment; the pull request description isn't edited; no diagrams, poems, effort estimate, related items, or label and reviewer suggestions.

Configuration (`.coderabbit.yaml`, checked against the [v2 schema](https://coderabbit.ai/integrations/schema.v2.json)):

- Comments and suggestions only: no approvals, and every finishing touch that commits or opens a pull request is off.
- `chill` profile. Auto-pause is off, so later commits are reviewed too.
- It reads `AGENTS.md`, `CLAUDE.md` and `.claude/rules/` by itself, so the rules aren't copied. Path instructions only add what to look for in each layer.
- Generated output, gallery baselines and the lockfile are filtered out.
- Docstring check off, Biome off (Oxlint and Oxfmt), no issue enrichment or planning.
- App installed on this repository only.

Plan: free for public repositories, with hourly rate limits that depend on the star count, and repositories with fewer than 10 stars [can need a manual trigger](https://docs.coderabbit.ai/management/plans) (`@coderabbitai review`).

## Import rules ([issue #36](https://github.com/douglas-martins/ghost-design-system/issues/36))

Taken from the reference project on 2026-12-08: [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) with `recommended-strict`, run in CI and CD. Rules in `AGENTS.md`; rules specific to Ghost's packages came with issues #37 and #38 (below).

Differences from the reference:

- One root config and task for the whole monorepo. `combinedDependencies` stays off, so each package declares what it imports.
- `not-to-spec` became "only tests import from `__tests__/`".
- `use-peer-deps` became the rules for what ships (below); everything else is build tooling.
- Generated folders use `doNotFollow`, not `exclude`: with `exclude`, a script that only imports built output looked like an orphan.
- The task depends on the builds (user decision): some imports are of built files, so without them they don't resolve. Allowing unresolvable paths instead would also pass a wrong one. Side effect: CI now builds before the unit tests, so it no longer proves they need no build.
- Left out: the Vue-specific rules.

### Package boundaries ([issue #37](https://github.com/douglas-martins/ghost-design-system/issues/37))

- The allowed graph is data in `package-graph.json`, outside the config because dependency-cruiser rejects unknown keys. The config makes one rule per entry from it.
- dependency-cruiser reports every workspace import as `undetermined`, not dev or peer (it reads npm's `workspaces`, not `pnpm-workspace.yaml`). So `scripts/check-package-graph.mjs` checks the dependency types in each `package.json`.
- Reads through `import.meta.resolve()` need no scan of the code: pnpm links only what a package declares, and the script checks the declarations.
- The issue let `gallery` and `docs` use anything published. They can't use `skill`: it is built from the docs, so that would be a cycle.

### Shipped modules ([issue #38](https://github.com/douglas-martins/ghost-design-system/issues/38))

- Cruised in the same task and config, on the sources (`packages/*/build/` and the runtime templates), not on `dist/`: `vp pack` copies the code of an imported dev dependency into `dist/` and leaves no import to find (tried on 2026-12-08).
- One `shipped-imports` rule per package, with the peers read from its `package.json`, because workspace peers aren't reported as peers.
- The framework rule also rejects declared peers.
- `no-orphans` skips `build/`: a token module imports nothing, and apps are its users.
- Platform globals aren't imports. The behaviors model test only watches its own runtime, on the paths it runs, so `vp run globals` type-checks the same sources with `lib: es2022` and no `types` (user decision, 2026-12-08). That also rejects globals both platforms do have, such as `setTimeout` or `console`: nothing shipped uses one. The model test stays.
- Neither check reads the spec types (`@ghost-ds/specs/types/*`): they are `.d.ts` written straight to `dist/`, whose payloads the schema limits to `boolean`, `string` and `number`.

## Devcontainer

Aligned with uimed-vue's working devcontainer on 2026-12-07, after a crash left the cached VS Code server in the `vscode` Docker volume truncated (empty `product.json`; removing that folder fixed the connection):

- Same image, features and `devcontainer-lock.json` as uimed-vue (helpers4 `vite-plus` 1.0.7, `github-cli` 1.1.2). A fresh lock had resolved newer feature versions.
- pnpm's store stays inside the repo (`.pnpm-store/`, ignored by git), as in uimed-vue.
- Differences kept, each tested with the Dev Containers CLI: one ordered `postCreateCommand` (the object form runs in parallel); `CI=true vp install`, because the repo's `node_modules` is shared with the host, which installed from another pnpm store, and pnpm refuses to reinstall without a terminal; Chromium for the browser tests; SonarLint instead of the Vue and Portuguese extensions.
- In the container, `vp run --filter "./packages/*" test` (what CI runs) passes. The gallery test fails there, as on any machine other than the one that made the baselines; when it fails inside `vp run -r test`, Vite+ stops the other running tasks, which shows as exit code 137 in the behaviors browser test.
- Switching between host and container reinstalls `node_modules` (on the host: `vp install`, confirming the reinstall).

### Container does not connect: empty VS Code server ([issue #4](https://github.com/douglas-martins/ghost-design-system/issues/4))

The container starts, then VS Code logs `Error reading shell environment`, `Container server terminated early` and `SyntaxError: Unexpected end of JSON input`.

Cause, outside the repo: Dev Containers unpacks the VS Code server into the shared `vscode` Docker volume without flushing it to disk, and later reuses the folder if it exists, without checking its content. On 2026-12-07 the server was unpacked at 19:08:22–28 UTC and ran; WSL then stopped uncleanly within seconds (the Docker disk needed journal recovery on the next boot). Windows did not restart. All 3,663 files were left with their names and dates but no content.

The devcontainer runs `sync` before `postCreateCommand` and on every attach. This shortens the time in which a stop can lose the server; it does not remove it.

Check (a healthy server has only a few empty files):

```bash
docker run --rm -v vscode:/v:ro alpine sh -c 'for d in /v/vscode-server/bin/*/*; do echo "$(find $d -type f -size 0 | wc -l) empty of $(find $d -type f | wc -l)  $d"; done'
```

Fix: delete the broken folder (`<commit>` is the one the check shows), then run **Dev Containers: Rebuild Container**. The rebuild matters when the stop also interrupted `postCreateCommand`, which does not run again on the same container.

```bash
docker run --rm -v vscode:/v alpine rm -rf /v/vscode-server/bin/linux-x64/<commit>
```

To keep the server out of the shared volume, turn off `dev.containers.cacheVolume` in the VS Code user settings (a repository cannot set it). A broken copy then goes away with a rebuild, but each new container downloads or copies the server again.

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
- Decided 2026-12-07: commits with the `root` scope never release (`releaseRules` of the commit analyzer), breaking ones included. A `fix(root)` devcontainer change had asked for 1.0.0, against the decision above; only the error below kept it from being published.
- CD failed at semantic-release from 2026-12-07: `cd.yml` installed `conventional-changelog-conventionalcommits` unpinned, and its major 10 needs `conventional-changelog-writer` 9, newer than the one `semantic-release-action` v6 ships (8.2.0). Pinned to 9.3.1; raise it together with the action. The action's 8.1.4 still ships writer 8 (8.4.0), so the pin stays (checked 2026-12-08 with a local dry run: 10.4.1 still fails).
- 2026-12-13: releases turned off in `cd.yml` (repository variable `RELEASES_ENABLED`), issue #62. The release step had run on `feat` and `fix` commits despite the decision above: it created the tags `v1.0.0` to `v1.2.0` and failed before publishing anything.
- After the first release, switch to npm trusted publishing (OIDC from GitHub Actions, no token): it can only be configured for packages that already exist on npm.
- The first CD run passed (no release, docs deployed). CI (`ci.yml`) runs on pull requests.
- Decided 2026-12-07: `main` is protected by a repository ruleset ("Protect main", no bypass actors). Changes reach it only through pull requests whose "Check and test" job passes (lint, tests, builds and the SonarQube Cloud quality gate) on a branch up to date with `main`; review threads must be resolved; no approvals are required (one maintainer). Merge by rebase only, with linear history, so semantic-release reads the commits commitlint checked (a squash commit would take the unchecked pull request title). Force pushes and deletion are blocked; merged branches are deleted. semantic-release only pushes tags, which the branch ruleset doesn't cover.
- A repo `.npmrc` sets `lockfile=true` because a user-level `package-lock=false` stopped pnpm writing `pnpm-lock.yaml`. npm prints an "Unknown project config lockfile" warning; pnpm reads it.
- CI skips the gallery visual test until baselines are made in a pinned CI image (fonts and Chrome differ per machine).
- pnpm prints "Failed to create bin … vite/vitest" warnings caused by the Vite+ overrides; builds and tests are unaffected.
