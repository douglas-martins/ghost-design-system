# 12. End-to-end tests as a quality gate

Compiled 2026-12-09. Question: what should an end-to-end (e2e) gate look like in this repository, per package or through the VitePress docs site? The reference for the pattern is a private product template of the owner's (a single web app). Decisions are at the end; the work is tracked in #56.

## Short answer

Both, because they catch different things:

1. **Docs site e2e** (new): Playwright Test against the production build, which also contains the gallery. Critical flows, accessibility scan (axe) and ARIA snapshots.
2. **Package consumer test** (new): pack every package, install it into an empty app outside the workspace, and use it.
3. **Per-package browser tests** (exist): keep them as they are.

## What exists today

| Check                         | Where                     | What it proves                               | In CI    |
| ----------------------------- | ------------------------- | -------------------------------------------- | -------- |
| CSS = recipe = React Native   | `recipes` test (Chrome)   | Generated styles agree                       | yes      |
| Behavior vs real browser      | `behaviors` test (Chrome) | The Button model matches a native `<button>` | yes      |
| Built output matches manifest | `icons`, `skill` tests    | Modules, links and import paths exist        | yes      |
| Docs and gallery build        | CI steps                  | They compile; VitePress fails on dead links  | yes      |
| Gallery visual regression     | `tools/gallery` test      | Components look as reviewed                  | no (#34) |

## Gaps

| Gap                                           | Example of what would get through                                  |
| --------------------------------------------- | ------------------------------------------------------------------ |
| Nothing opens the docs site in a browser      | A script error, a demo without styles, broken search or navigation |
| Nothing checks accessibility                  | Low contrast, a missing label or landmark                          |
| Nothing installs the packages as an app would | A file left out of `files`, a wrong `exports` path, a missing peer |
| Visual regression doesn't run in CI           | An unreviewed change of look                                       |

## Measurements (2026-12-09)

Both were throwaway scripts outside the repository.

**Accessibility.** axe-core (tags WCAG 2.0, 2.1, 2.2 A and AA, plus best-practice) on all 14 pages of the built docs site, gallery included (404 page left out), in light and dark. It took about 30 seconds.

| Finding                                                 | Elements | Real?                                                                                                   |
| ------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------- |
| Contrast: gallery captions (`.cap`), light, 3.05–3.06:1 | 48       | Yes. Gallery page chrome, needs 4.5:1                                                                   |
| Contrast: home page brand button, light, 4.48:1         | 1        | Yes. VitePress default theme colors                                                                     |
| Contrast: disabled buttons                              | 26       | No. WCAG exempts inactive controls; the previews mark them with `data-disabled` only, so axe can't tell |
| Gallery pages have no level-one heading                 | 5 pages  | Best practice, not a WCAG failure                                                                       |
| Home page has no `main` landmark                        | 1 page   | Best practice; VitePress home layout                                                                    |

No enabled Ghost component failed the text contrast check.

**Consumer install.** `pnpm pack` for the six packages, `npm install` of the tarballs into an empty project, then an import of every JavaScript export: 46 entry points, no failures. Not tried: types, CSS in a browser, a bundler, React Native.

## The reference pattern, and what fits Ghost

| Template practice                                                                       | Ghost             | Notes                                                                                                                   |
| --------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `@playwright/test`, Chromium only                                                       | Adopt             | Ghost already has `playwright-core`; the runner adds assertions, retries, reports                                       |
| E2E covers **critical flows only**                                                      | Adopt             | Component states stay in the gallery and the recipe test                                                                |
| axe through `@axe-core/playwright`, all WCAG A/AA tags, any violation fails             | Adopt             | A disabled rule needs a written reason next to it                                                                       |
| ARIA snapshots (`toMatchAriaSnapshot`) of the screen a flow ends on                     | Adopt             | Text files, so they don't depend on the machine's fonts                                                                 |
| Page screenshots (`toHaveScreenshot`)                                                   | Skip              | The gallery already does visual regression; two systems would drift. Fix #34 instead                                    |
| `forbidOnly` and 2 retries in CI, trace on first retry, HTML report kept as an artifact | Adopt             |                                                                                                                         |
| Focused or skipped tests rejected by lint                                               | Adopt             |                                                                                                                         |
| Shared helpers for repeated steps and the axe check                                     | Adopt             |                                                                                                                         |
| Controlled time (`page.clock`) instead of waiting                                       | Adopt when needed | Matters for Toast and Tooltip delays                                                                                    |
| Tests run against the dev server                                                        | Change            | Run against the production build: it is what gets published                                                             |
| E2E in a top-level `e2e/` folder, TypeScript                                            | Change            | Ghost keeps tests in `__tests__/` and writes scripts in `.mjs`                                                          |
| E2E in its own CI job after unit tests                                                  | Adapt             | `main` requires the "Check and test" job; add steps to it, before the mutation tests, or add the new job to the ruleset |
| Lighthouse CI with every category at 100                                                | Later             | Useful for the public site, but scores of a VitePress site were not measured                                            |

## Proposed design

### Docs site e2e

```text
docs/
  playwright.config.mjs        webServer: vitepress preview (built site), port 4175
  __tests__/e2e/
    support.mjs                expectNoAccessibilityViolations(page)
    navigation.spec.mjs        home → guide → component page → gallery, search
    components.spec.mjs        every component page: demo styled, no console errors, ARIA snapshot
    accessibility.spec.mjs     axe on every built page, light and dark
```

- The page list comes from the build output, so a new component is covered with no new code (the repository's data-driven rule).
- `*.spec.mjs` keeps Vitest (`*.test.mjs`) from picking these files up.
- New dev dependencies of `docs`: `@playwright/test`, `@axe-core/playwright`.
- Task: `vp run --filter @ghost-ds/docs test:e2e`.

### Package consumer test

One script at the root (for example `scripts/consumer-test.mjs`, task `test:consumer`):

1. `pnpm pack` every package into a temporary folder.
2. Install the tarballs into an empty project there.
3. Import every entry in each `exports`, and type-check those imports.
4. Load a plain HTML page with the published CSS in Chrome and check a few computed styles.

The list of packages and exports is read from the manifests. As a script in `scripts/`, it needs unit tests at 100% coverage and no surviving mutants.

### Order in CI

lint → import rules → unit tests → package tests → build gallery and docs → **consumer test** → **docs e2e** → SonarQube → mutation tests.

## Rollout

| Phase | What                                       | Fix first                                                                                                                       |
| ----- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Docs e2e: navigation, component pages, axe | Caption contrast, home button contrast; give disabled previews `aria-disabled="true"`; add a level-one heading to gallery pages |
| 2     | Package consumer test                      | — (best before the first beta, #31)                                                                                             |
| 3     | Visual regression in CI                    | #34                                                                                                                             |
| 4     | Lighthouse on the docs site                | Measure first, then set budgets                                                                                                 |

## WCAG

Phase 1 covers what axe can see: text contrast, names, roles, landmarks. It doesn't replace a WCAG issue, which still needs:

- Contrast of token pairs for every brand and mode, including non-text parts such as focus rings (3:1), checked at build time.
- Hover, focus and pressed states exercised with real input, not only the static previews.
- Manual review: automated tools find only part of the WCAG failures.

## Decisions (2026-12-09)

| #   | Question                                           | Decision                                                                                        |
| --- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | One CI job, or a separate e2e job?                 | **Add the steps to "Check and test".** No ruleset change.                                       |
| 2   | VitePress's default theme colors, or Ghost tokens? | **Ghost tokens.** That also fixes the home page button's contrast.                              |
| 3   | Does the consumer test need a React Native app?    | **Not yet:** importing in Node.js is enough for now. The React Native app is future work (#57). |

## Found while implementing (#56)

- The 404 page also failed axe: no `main` landmark, and a link whose label didn't contain its text. Fixed.
- Code blocks used greens and cyans from VitePress's syntax themes, which axe can't see. They are now the accent color.
- VitePress's appearance toggle only sets a `dark` class, so the docs mirror it into `data-mode`.
- The install test also installs each package alone with its declared peers: one shared install can't catch a missing peer. It runs in CD too.
- Under a dark operating system, `data-mode="light"` on an element below the root stays dark: the token CSS has no block for it. Not fixed here.

## Not checked

- React Native e2e (for example Maestro or Detox): Ghost ships data and style resolvers, no screens.
- Browsers other than Chromium.
- Lighthouse scores of the docs site.
- Current versions and options of `@axe-core/playwright` and Lighthouse CI beyond how the template uses them.
