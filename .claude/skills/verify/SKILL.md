---
name: verify
description: Runs this repository's pull request CI locally and summarizes failures with file and line. Default (quick) - package builds with their validators, lint and format, import rules, unit tests with 100% coverage. "full" adds the package test suites, the gallery and docs builds, the package install test, the docs end-to-end tests, the gallery visual test, commitlint and the mutation tests. Use before committing (quick) and before opening a pull request (full).
argument-hint: "[quick|full] [target-branch]"
allowed-tools:
  - Bash(vp --version)
  - Bash(vp check)
  - Bash(vp run depcruise)
  - Bash(vp run test)
  - Bash(vp run --filter "./packages/*" build)
  - Bash(vp run --filter "./packages/*" test)
  - Bash(vp run --filter @ghost-ds/gallery build)
  - Bash(vp run --filter @ghost-ds/gallery test)
  - Bash(vp run --filter @ghost-ds/docs build)
  - Bash(vp run test:consumer)
  - Bash(vp run --filter @ghost-ds/docs test:e2e)
  - Bash(vp test run *)
  - Bash(vp run test:mutations)
  - Bash(vp run test:mutations *)
  - Bash(vpx commitlint *)
  - Bash(git merge-base *)
  - Bash(git fetch origin *)
  - Bash(gh pr view *)
---

`AGENTS.md` is already in your context and is the source of truth ("Commands", "Static analysis", "Git workflow"). This skill mirrors the "Check and test" job of `.github/workflows/ci.yml`, so failures show up before CI does. If the two disagree, follow the workflow and say that this skill is out of date.

Arguments: `$ARGUMENTS` (mode, empty means `quick`, then an optional target branch).

## 1. Pre-check

1. Run `vp --version`. If it fails, stop and ask the user to install Vite+ or open the devcontainer.
2. `full` only:
   - Target branch: the second argument; else the base of the branch's open pull request (`gh pr view --json baseRefName`); else `main`. If `git log --oneline origin/main..HEAD` lists commits that are already on another remote branch (`git branch -r --contains <sha>`) and there is no pull request, the branch is probably stacked: ask for the target.
   - Run `git fetch origin <target>`. If it fails, go on with the local `origin/<target>` and say in the report that it may be stale. Then `git merge-base origin/<target> HEAD` gives `<base>`.

## 2. Steps

`quick` (default), in this order:

1. `vp check`: lint and format.
2. `vp run --filter "./packages/*" build`: the token lint and the spec, recipe and behavior validators run here.
3. `vp run depcruise`: the import rules.
4. `vp run globals`: no platform globals in what ships.
5. `vp run test`: unit tests, which fail below 100% coverage.

`full`: the steps of `quick`, then:

6. `vp run --filter "./packages/*" test`: the checks on built output (they need Chrome; see `AGENTS.md` for `CHROME_PATH`).
7. `vp run --filter @ghost-ds/gallery build`.
8. `vp run --filter @ghost-ds/docs build`: fails on dead links.
9. `vp run test:consumer`: packs the packages and uses them from an empty project.
10. `vp run --filter @ghost-ds/docs test:e2e`: the built docs site in Chrome, with the accessibility scan. It writes a missing ARIA snapshot instead of failing, as CI would: report ❌ if `git status` shows a new one that isn't committed.
11. `vp run --filter @ghost-ds/gallery test`: CI skips it, because the baselines only match on the machine that made them. When every screenshot differs in size on another machine, report ⚠ with the sizes. When the branch changes tokens, recipes, specs, fixtures or the gallery, report ❌ and look at `tools/gallery/dist/diffs/` (skill `visual-review`). Never update baselines.
12. `vpx commitlint --from <base> --to HEAD --verbose`. Skip it when there are no commits since `<base>`.
13. `vp run test:mutations --incremental`, with `--force` added when the branch changed (`git diff --name-only <base>`) the lockfile, `stryker.config.json`, a `vite.config.ts`, a snapshot under `__snapshots__/`, or data the tests read (specs, recipes, behaviors, tokens, fixtures, `package-graph.json`): incremental mode doesn't see those, and CI starts from a full run for them too. `full` with no earlier `reports/stryker-incremental.json` is a full run anyway. Last, because it can take minutes. It mutates the sources in place: don't edit files while it runs, and first save uncommitted work outside the repo (`git diff` to the scratchpad). If it is interrupted, follow "Mutation tests" in `AGENTS.md` before restoring anything. Report each surviving mutant with `file:line` and its replacement.

Run the long steps with `timeout: 600000`. Don't stop at the first failure: run every step and report all of them, saying when one failed only because an earlier one did. A failed task stops the other tasks of the same command, so run each command above on its own.

## Accessibility

Ghost claims WCAG 2.2 AA (`docs/guide/accessibility.md`). Both modes check part of it, and a passing run never proves conformance:

- Step 2: token contrast, recipe contrast, focus ring and target sizes (RC-10 to RC-14), and specs naming how each criterion is verified.
- Step 10 (`full` only): axe on every page, also on hover, focus and pressed, and keyboard use.
- No step: the manual checks (keyboard, 200% zoom, forced colors, screen readers), listed in "Manual checks" of the accessibility guide and on each component page.

## 3. Report

- A table with each step, ✅, ⚠ or ❌ and its duration.
- For each failure, the minimal excerpt with `file:line`, without stack traces. A dead link names only the file: find the line with `grep -n` on the link target. A formatting error names only the file: report it and suggest `vp check --fix`.
- Uncovered lines and branches, with the command that reproduces them (`vp test run --coverage <folder>`). The coverage table truncates paths: get the full ones with `vp test run --coverage --coverage.reporter=json-summary` and the entries under 100% in `coverage/coverage-summary.json`.
- When the branch changes tokens, recipes, specs, behaviors or the demo renderer (`tools/gallery/scripts/`), or the working tree does: a reminder to run the manual checks and record them in "Manual check record" (`docs/research/13-accessibility-wcag.md`). In `quick` mode, also say that the browser accessibility checks did not run.
- The suggested next step, e.g. which layer agent (`token-architect`, `spec-author`, `recipe-designer`, `behavior-designer`, `docs-writer`) owns a failure.

Don't fix anything yourself.

SonarQube (`vp run sonar`) is out of scope: it needs a token and sends the code to the server. Remind the user that CI runs it and that its quality gate must pass.
