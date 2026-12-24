# AGENTS.md

## Project

Ghost is a design system that must work with **any frontend framework, or none**, on web and mobile (Vue, Nuxt, React, Next, React Native, plain HTML). Every source is platform-neutral data; CSS, TypeScript and React Native outputs are generated from it. It is for the owner's own apps (and maybe their companies later), published on public npm under `@ghost-ds/*`.

The rules that decide what belongs here are in `.claude/rules/ghost-principles.md` (always loaded for Claude Code). In short:

- Only neutral sources: DTCG tokens, JSON specs, style recipes, behavior data, SVG icons. Never Vue, React, React Native, Svelte or web-component code, including in the docs site.
- Never hand-edit generated output (`dist/`, `build/`, `docs/components/`).
- **No green, or any variant of it** (hue 70°–195°, teal and cyan included). Success uses the brand's primary color.

Decisions and their reasons live in `docs/research/` (start at its `README.md`; decisions in file 04).

## Layout

| Path                 | Package               | What                                                                                         |
| -------------------- | --------------------- | -------------------------------------------------------------------------------------------- |
| `packages/tokens`    | `@ghost-ds/tokens`    | DTCG 2025.10 tokens, brands × modes, Terrazzo → CSS, web, native, JSON                       |
| `packages/specs`     | `@ghost-ds/specs`     | Component contracts (JSON), schema, generated types and docs                                 |
| `packages/recipes`   | `@ghost-ds/recipes`   | Token rules per part/option/state → CSS classes and React Native resolvers                   |
| `packages/icons`     | `@ghost-ds/icons`     | Curated Lucide subset and Ghost-drawn SVGs under Ghost names → per-icon ESM modules and JSON |
| `packages/behaviors` | `@ghost-ds/behaviors` | State machines as data → DOM-free runtime for web and React Native                           |
| `packages/skill`     | `@ghost-ds/skill`     | Usage skill for apps' AI agents: hand-written `SKILL.md`, references generated from the docs |
| `tools/gallery`      | private               | Every component × brand × mode × state; visual regression baselines                          |
| `docs`               | private               | VitePress site; component pages generated from the packages; `research/` is not published    |

Packages find each other by package name (`import.meta.resolve("@ghost-ds/specs/package.json")`), never by relative paths, so scripts work the same in the workspace and after publishing.

Dependencies between them go one way. `package-graph.json` holds this graph, one entry per package; adding a package means adding its entry. The checks look only in `packages/`, `tools/` and `docs`: a new folder in `pnpm-workspace.yaml` must be added to them.

| Package         | May use                                                                |
| --------------- | ---------------------------------------------------------------------- |
| `tokens`        | no other package                                                       |
| `specs`         | `tokens`                                                               |
| `icons`         | `tokens`                                                               |
| `recipes`       | `tokens`, `specs`                                                      |
| `behaviors`     | `tokens`, `specs`, `recipes`                                           |
| `skill`         | `tokens`, `icons`, `specs`, `recipes`, `behaviors`, `docs` (its build) |
| `tools/gallery` | `tokens`, `icons`, `specs`, `recipes`, `behaviors`                     |
| `docs`          | `tokens`, `icons`, `specs`, `recipes`, `behaviors`, `tools/gallery`    |

A published package lists the others in `devDependencies` (build scripts and tests), plus `peerDependencies` for what ships, never in `dependencies`; its peers are never private.

Each package writes generated sources to `build/`, then `vp pack` compiles TypeScript into `dist/` (JS plus `.d.ts`) and copies CSS, JSON and Markdown.

## Tooling

[Vite+](https://viteplus.dev) (`vp`, `vpr`, `vpx`) manages install, lint (Oxlint), format (Oxfmt), tasks with caching, and library builds (`vp pack`). Package manager: pnpm 10 (through Vite+). Node 24.

Setup on a new machine: install Vite+ (`curl -fsSL https://vite.plus | bash`), then `vp install`. Or open the repo in its devcontainer.

### Updating Vite+

A `vite-plus` bump touches more than its version, and Dependabot only changes the version and re-resolves the lockfile. Its pull request then has two `@voidzero-dev/vite-plus-core` versions and two `vitest` instances, and the Stryker dry run can fail in CI with "The snapshot state ... is not found". Do the bump by hand on `main`'s lockfile:

1. Find the `@voidzero-dev/vite-plus-core` version the new `vite-plus` depends on, and the Vitest it bundles.
2. Move together: `vite-plus` in every `package.json`, the root `vite` alias, the `vite@*` override in `pnpm-workspace.yaml` (and `vitest@*` and the root `@vitest/coverage-v8` if the Vitest version changed).
3. Run `vp install --lockfile-only`, then check that `grep -cE "^  '?vitest@5\.1\.2\(" pnpm-lock.yaml` prints 1 (use the pinned Vitest version) and that `grep -oE "vite-plus-core@[0-9.]+" pnpm-lock.yaml | sort -u` prints one version.
4. Run `vp install --frozen-lockfile`, then the checks in the `verify` skill, with `full` for the mutation tests.
5. Close Dependabot's own pull request as superseded.

`dependency-updater` follows the same steps.

## Commands

From the root:

- `vp check` — lint and format check (`vp check --fix` to format). Runs on staged files before every commit.
- `vp run -r build` — build every package in dependency order (cached).
- `vp run depcruise` — import rules and package boundaries (below). Builds what it needs first (cached).
- `vp run globals` — type-checks what ships without DOM or Node.js types (`tsconfig.shipped.json`), so `document`, `window`, `process` and the like fail. Builds what it needs first (cached).
- `vp run depcruise:graph` — the import graph in `reports/dependencies.svg`. Needs [Graphviz](https://graphviz.org/).
- `vp run test` — unit tests of every package, with coverage. Fails below 100% of statements, branches, functions or lines. Needs no build.
- `vp run -r test` — every test suite: the unit tests, then each package's checks on its built output.
- `vp run test:consumer` — packs every package, installs the tarballs into an empty project outside the workspace (all together, then each with only the peers it declares), imports and type-checks every export and loads the published CSS in Chrome, with each brand (`scripts/consumer-test.mjs`). Builds the packages first.
- `vp run --filter @ghost-ds/docs test:e2e` — [Playwright](https://playwright.dev) tests of the built docs site, gallery included. Builds it first.
- `vp run test:mutations` — [Stryker](https://stryker-mutator.io/) mutation tests of the hand-written code. Fails when any mutant survives. Takes minutes; CI runs it.
- `vp run --filter @ghost-ds/docs dev` — docs site at http://localhost:5173 (generates component pages first).
- `vp run --filter @ghost-ds/gallery serve` — gallery at http://localhost:4173 (the only origin the Playwright MCP may open).

Inside a package folder, `vp run build` and `vp run test` do the same for that package and what it depends on (not the unit tests, which run from the root).

### Tests

All tests live in `__tests__/` folders:

- `*.test.mjs` are unit tests (Vitest, bundled with Vite+; `describe`, `test`, `expect` and `vi` are globals). They run from the root with coverage, and every hand-written script and module must stay at 100%. Add tests in the same change as the code.
- `*.spec.mjs` are the end-to-end tests of the docs site (`docs/__tests__/e2e/`, Playwright; below).
- The other files are the checks on built output that each package's `test` task runs (below).
- Lint rejects focused and skipped tests (`.only`, `.skip`, `.skipIf`, `.fixme`).

The generators and validators work when imported, so unit tests run them with `runScript` (`__tests__/support/`) on a virtual file system: reads fall through to the real files, writes never reach the disk.

| Package   | `test` runs                                                                                                |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| tokens    | (build only: the lint enforces tier, naming and color rules; `contrast.json` pairs meet WCAG 2.2 AA)       |
| specs     | (build only: schema plus GS-01 to GS-10)                                                                   |
| recipes   | Browser CSS = recipe = React Native for every combination, touch targets (Chrome); build: RC-10 to 14      |
| behaviors | Exhaustive invariants with no DOM globals; behavior → recipe → tokens; Button vs real Chrome               |
| skill     | Every import path, CSS variable and link in the skill exists in this version; every spec has a reference   |
| icons     | Every module and the JSON match the manifest (after the lint, the LICENSE notices check and the generator) |
| gallery   | Section screenshots vs `baselines/`; every case rendered                                                   |

Browser tests use `CHROME_PATH`, else `/usr/sbin/google-chrome-stable`, else Playwright's Chromium (`vpx playwright-core install chromium`).

Gallery baselines depend on the machine's Chrome and fonts. They were created on the owner's Linux machine; regenerate them (`vp run test:update` in `tools/gallery`) after reviewing the screenshots, never to silence a real difference. CI skips the gallery test until baselines are generated in a pinned CI image.

Generated text and data (types, docs, CSS, modules, the style and input vocabularies) are checked with snapshots (`__tests__/__snapshots__/`) of made-up components. Update one with `vp test run <test file> -u` (with `-u` before the file, it updates every snapshot) only when the output change is intended, and read the diff.

### End-to-end tests

`vp run --filter @ghost-ds/docs test:e2e` runs against the production build (`vitepress preview`, port 4175). They cover:

- The critical flows: home → guide → component page → gallery, search, and the appearance toggle. How component states look stays in the gallery and the recipe test.
- Every component page: no errors. Where there is a demo (spec-only components have none), also that Ghost's CSS styles it, and an ARIA snapshot of it (what a screen reader gets).
- [axe](https://github.com/dequelabs/axe-core) on every built page, light and dark, with the WCAG 2.0 to 2.2 A and AA rules and best practices. Any violation fails; a disabled rule needs its reason written next to it.
- Interaction states (`states.spec.mjs`): every enabled gallery case, in every brand and mode, is hovered, focused with Tab and pressed with real input, then checked with axe (same rules) once its transitions end. Focus must also draw a visible outline. The states come from each spec; a new kind of interaction state needs its input added to the test.
- Keyboard (`keyboard.spec.mjs`, the `keyboard-flow` check that specs cite): on every gallery and docs page that renders a component whose spec says it is focusable, Tab reaches each instance, disabled ones included, in order and shows a visible focus outline, the keys its behavior activates it with click each enabled one, Shift+Tab goes back, and focus gets past the last one. Also the three critical flows with the keyboard alone.

The pages come from the build output, so a new component needs no new test code, only its snapshot if it has a demo (spec-only components have none): the first local run writes `__snapshots__/components-<name>.aria.yml` and CI fails without it. After an intended change, run `test:e2e:update` and read the diff. A snapshot fails on any element added or removed, but not on a state it doesn't list (a button that becomes disabled still matches). There are no screenshots here: visual regression stays in the gallery.

In CI a failure uploads the HTML report with a trace of the retry (`reports/e2e/`).

### Mutation tests

Stryker changes the code in small ways ("mutants") and expects a unit test to fail for each. `stryker.config.json` lists what it mutates (the same files as coverage) and sets every threshold to 100. CI runs it as the last step of "Check and test", in [incremental mode](https://stryker-mutator.io/docs/stryker-js/incremental/): it restores the results of the last full run and re-runs only the mutants whose source or tests changed. Incremental mode doesn't see changes to what it doesn't track (the data the tests read, snapshots, the Vite and Stryker configs, the lockfile), so the cache key hashes those files and any change to them starts from a full run. `.github/workflows/mutation-baseline.yml` does the full run on `main` (every push and weekly) and saves the results that pull requests restore. That run also sends its report to the [Stryker Dashboard](https://dashboard.stryker-mutator.io) (the `dashboard` reporter, with the `STRYKER_DASHBOARD_API_KEY` secret), which serves the README badge; pull requests and local runs don't report.

Locally, `vp run test:mutations --incremental` reuses `reports/stryker-incremental.json` (seconds when little changed; a full run takes about 6 minutes). Add `--force` to re-run every mutant: do it when you changed the lockfile, a config, data the tests read or a snapshot since the last run, and before opening a pull request when unsure.

When a mutant survives, in this order:

1. Add or sharpen a test. The report (`reports/mutation/mutation.html`; CI uploads it when the step fails) shows each mutant.
2. If no test could tell the difference, simplify the code so the mutant can't exist.
3. Only then exclude it, on the line above, with the reason: `// Stryker disable next-line <Mutator>: <why no test can see it>`.

Never lower a threshold or exclude a file or a whole block to make the run pass.

It mutates the files in place (a copy would resolve the workspace packages outside itself), so commit or save your work first. An interrupted run leaves the sources full of `stryMutAct_` calls, and its backups in `.stryker-tmp/` can be empty: check them before restoring from git, or uncommitted edits are lost.

It runs 4 test processes (`concurrency`), as many as CI, to leave a developer's machine some CPU.

One mutant at a time, for a faster loop: `vpx stryker run --mutate <file>` (comma-separated files, no braces).

## Import rules (dependency-cruiser)

`.dependency-cruiser.cjs` checks the imports of every hand-written module and of the generated ones that ship (`packages/*/build/`); CI runs it right after `vp check`, and CD after building the packages. The cruised folders are listed in the root `vite.config.ts`.

- No cycles, orphan modules, unresolvable or deprecated imports.
- Every npm package imported is declared in the closest `package.json`, once. A workspace package that isn't declared doesn't resolve (a package may import itself).
- Only tests import from `__tests__/` folders.
- A package imports another only by name, never through a relative path, and only along the graph in `package-graph.json` (Layout, above).
- A published package never imports another's `scripts/`, `terrazzo/` or tests.
- What ships to apps (`packages/*/build/` and the templates `packages/*/scripts/runtime.ts`) imports only its own package's `build/` and its peer dependencies: no npm or dev dependencies, and a template imports no generator.
- What ships never imports Node.js core modules, nor a UI framework or platform package (React, React Native, Vue, Svelte, Lit, Zag.js and the like), even as a peer. The list is `FRAMEWORKS` in the config. Platform globals aren't imports: `vp run globals` covers them (Commands, above).
- No optional dependencies.

The same task first runs `scripts/check-package-graph.mjs`, which checks every `package.json` against the graph and the dependency types above. It also rejects workspace packages in the root `package.json` and under other names. dependency-cruiser can't see dependency types, nor the files read through `import.meta.resolve()`; pnpm only links what a package declares, so the manifests cover both for imports by name. Neither check sees a relative path in a file read (`new URL("../../…")`) or a missing peer dependency that no shipped module imports (CSS that uses token variables): those are left to review.

Fix what it reports. An exception goes in the config with its reason; never lower a rule to `warn`.

## Static analysis (SonarQube Cloud)

Project `douglas-martins_ghost-design-system` (public). `sonar-project.properties` configures it; `vp run sonar` runs it (needs `SONAR_TOKEN`). CI analyzes every pull request and CD analyzes `main`, `beta` and `alpha` before releasing; both fail when the quality gate fails. Coverage comes from the unit tests (`vp run test` writes `coverage/lcov.info`); only the `vite.config.ts` files are excluded.

Write code that avoids the rules that already failed here: give `sort()` a compare function (S2871); avoid regular expressions with overlapping quantifiers, such as `^\s*` with the `m` flag (S8786); use `Number.parseInt` and `Number.parseFloat` (S7773); don't build file paths from command-line arguments (S8707); no `http://` URLs in code (S5332); pin GitHub Actions to a full commit SHA with the tag in a comment (S7637).

Agents read results with the read-only `sonarqube` MCP (Docker; set `SONAR_TOKEN` in your shell to a SonarQube Cloud token), or with the public API: `https://sonarcloud.io/api/qualitygates/project_status?projectKey=douglas-martins_ghost-design-system`.

## Adding a component

Deliver in this order, each step with its own build passing:

1. **Spec** (`packages/specs/components/<name>.spec.json`): decide the tier first (full or spec-only). Skill `component-specs`, agent `spec-author`.
2. **Component tokens** (`packages/tokens/tokens/component/<name>.tokens.json`), aliasing semantic tokens. Skill `design-tokens`, agent `token-architect`.
3. **Recipe** (`packages/recipes/recipes/<name>.recipe.json`), full tier only. Skill `component-recipes`, agent `recipe-designer`.
4. **Behavior** (`packages/behaviors/behaviors/<name>.behavior.json`), unless the component has no interaction: its spec has `keyboard: []`, is not focusable, and declares no interaction-triggered state, behavior rule or event (BV-11 requires the file otherwise; see research file 06, "Components without behavior"). Skill `component-behaviors`, agent `behavior-designer`.
5. **Gallery and docs** need no code: pages appear from the data. Add `tools/gallery/fixtures/<name>.json` only for sample text or layout hints. Review visually (skill `visual-review`), then create its baselines.
6. Run `vp run --filter @ghost-ds/docs test:e2e`. For a component with a demo, read the ARIA snapshot it writes for the new page and commit it.
7. `vp check` and `vp run -r test` pass.

RC-14 and BV-10 read every spec, so a new spec that cites a check such as `contrast` fails the recipes build until its recipe exists (step 3), and one that cites `keyboard-model` fails the behaviors build until its behavior exists (step 4). That is expected until then.

## Usage skill

- `packages/skill/skills/ghost-ds/SKILL.md` is what apps' AI agents read about Ghost. Update it in the same change when the packages, entry points, setup, CSS contract or usage rules change, and add an entry to its "Breaking changes" section for every breaking change (`!` commit). Its test fails when it names an import path, CSS variable or link that doesn't exist.
- Its `references/` are generated from the docs guide pages, the generated component pages and the token CSS by the skill's build, and aren't committed. They leave out HTML blocks (live demos, gallery links) and `:::` markers, so anything apps need must be in a page's text or code blocks.

## Conventions

- Code, specs, docs and skills are in English.
- Scripts are plain ES modules (`.mjs`); runtimes shipped to apps are TypeScript compiled by `vp pack`.
- Generators and validators are data-driven: no per-component lists or branches in code.
- Keep temporary files outside the repo.
- Before using a library API this repo doesn't use yet, check its current docs (Context7 through its MCP server, or the `ctx7` CLI if the server isn't connected; send only library names and API questions, never secrets, personal data or large pieces of source); the stack (Vite+ 1.9, VitePress 2 alpha, Terrazzo 2, TypeScript 6) is newer than most training data.

## Git workflow

- Trunk-based: `main` is the only long-lived branch (`beta`/`alpha` for pre-releases). Short-lived branches named after their intention.
- `main` is protected by the "Protect main" ruleset, with no bypass: every change reaches it through a pull request whose CI job ("Check and test", which includes the SonarQube Cloud quality gate and the mutation tests) passes on a branch up to date with `main`, with every review thread resolved. No direct pushes, force pushes or deletion.
- Pull requests merge by rebase only, so `main` keeps a linear history of the branch's own commits, each already checked by commitlint (semantic-release reads them). Merged branches are deleted automatically.
- [Conventional Commits](https://www.conventionalcommits.org/), enforced by commitlint in the `commit-msg` hook and in CI. Scopes: `tokens`, `specs`, `icons`, `recipes`, `behaviors`, `skill`, `gallery`, `docs`, `root`.
- CodeRabbit reviews pull requests on GitHub (`.coderabbit.yaml`): it comments and suggests, never commits or approves, and is not a required check. Fix or answer each of its threads and resolve it before merging. If no review appears, comment `@coderabbitai review`. It doesn't replace the local review: run `code-reviewer` before opening.
- Releases are turned off until the project is ready to publish (#62; the `RELEASES_ENABLED` repository variable in `cd.yml`). They are automated by semantic-release: all `@ghost-ds/*` packages share one version. Commits with the `root` scope never release, whatever their type, so don't use it for a change apps receive. Don't hand-edit versions or changelogs.

## Claude Code

`.claude/` holds path-scoped rules, skills and subagents for each layer (`token-architect`, `spec-author`, `recipe-designer`, `behavior-designer`), and `.mcp.json` registers a Playwright server limited to the gallery, a Context7 server (`context7`, library docs; optional `CONTEXT7_API_KEY`) and a read-only SonarQube Cloud server (`sonarqube`). Every issue is explored before it goes **In progress**: `/explore-issue <number>` (works while the issue is in Backlog) has `issue-explorer` write the scenarios, constraints, files to mirror, checks and open questions (for a component, after `issue-planner`), and posts them as one comment after your yes. If the comment says research is needed, `/research-issue <number>` has `issue-researcher` write the next numbered `docs/research/` file and its README row; it sends only library names and API questions outside. To work on a GitHub issue end to end, run `/resolve-issue <number>`: it runs the explore step unless the issue already has an `## Exploration` comment, `issue-planner` proposes the contract, you approve it, the issue moves to **In progress** and is assigned to you, the layer agents implement it in the order above, `docs-writer` updates the guide and package READMEs, and `code-reviewer` reviews the result.

To turn security and quality findings (Dependabot, secret and code scanning, repository settings, SonarQube Cloud) into issues, run `/triage-findings`: `security-quality-triager` reads them with `scripts/security-findings.mjs` (read-only; a source it can't read is "not checked", never clean) and drafts issues whose fixes are hypotheses, and the skill creates each one in **Backlog** after your yes. It never fixes anything. A vulnerability in Ghost or an exposed secret never goes in a public issue (`SECURITY.md`).

The board status and the assignee change together through `node scripts/issue-status.mjs <number> <status>` (project 1; `resolve-issue` and `open-pr` call it): **In progress** assigns the logged-in user, **Ready** and **Backlog** remove only that user, **In review** and **Done** keep the assignees, and a forward move never undoes progress. A move made by hand in the board UI isn't seen by it. To check the work as CI will, run `/verify` (`/verify full` before a pull request); to commit, push and open the pull request, run `/open-pr`. For dependency bumps (including Dependabot pull requests), use the `dependency-updater` agent. See `docs/research/README.md` for the full list.
