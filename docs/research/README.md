# Ghost Design System: research notes

Context documents saved from the first desk-research rounds (compiled 2026-10-24). Not a project plan. They exist so the research can be resumed later without redoing searches.

## Project goal (from the user)

- A design system **not tied to a framework** such as React or Vue.
- It will be the foundation for **multiple apps** built with Vue, Nuxt, React, Next, React Native and other multiplatform frameworks.
- Purpose: make building apps easier and give them a shared pattern.

## Files

| File                                                                 | Content                                                                                                                                               |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| [01-market-landscape.md](01-market-landscape.md)                     | Popular libraries, large-company reference systems, standards, trends                                                                                 |
| [02-framework-agnostic.md](02-framework-agnostic.md)                 | Platform reach, architecture options, tokens, web components, React Native, headless, repo layout, suggested direction                                |
| [03-open-questions-and-sources.md](03-open-questions-and-sources.md) | Unverified items, proposed spikes, all source links                                                                                                   |
| [04-decisions-and-direction.md](04-decisions-and-direction.md)       | User decisions (2026-12-07), what Ghost contains, component test, revised next steps                                                                  |
| [05-token-architecture.md](05-token-architecture.md)                 | Step 1: multi-brand token tiers, DTCG resolver, Terrazzo vs Style Dictionary spike, recommendation, color policy (no green)                           |
| [06-component-spec-format.md](06-component-spec-format.md)           | Step 2: component spec format 0.1, schema, Ghost rules, Button and Dialog samples, generated types and docs                                           |
| [07-recipe-format.md](07-recipe-format.md)                           | Step 3: recipe format 0.1, style vocabulary, rule strength, CSS and React Native outputs, browser equivalence test                                    |
| [08-visual-testing.md](08-visual-testing.md)                         | Gallery generated from specs, recipes and tokens; visual regression baselines; Playwright MCP; how it grows                                           |
| [09-behavior-format.md](09-behavior-format.md)                       | Step 4: Zag.js without a DOM (tested), behavior format 0.1, DOM-free runtime, model test, Chrome comparison, native flow                              |
| [10-repository-setup.md](10-repository-setup.md)                     | Step 5: monorepo from the spikes, uimed-vue reference, Vite+, VitePress docs, npm release, CI/CD, open items                                          |
| [11-icons.md](11-icons.md)                                           | Icon sets compared (license, count, grid, weights), sourcing options, web and React Native outputs, fit in the layers, recommendation, open questions |
| [12-e2e-testing.md](12-e2e-testing.md)                               | E2E quality gate: gaps, accessibility and install measurements, pattern to adopt, docs site e2e and package consumer test, rollout, open questions    |
| [13-accessibility-wcag.md](13-accessibility-wcag.md)                 | WCAG 2.2 AA gate: token contrast measured per brand and mode, checks at data, page and manual level, open questions                                   |
| [14-visual-identity.md](14-visual-identity.md)                       | Visual identity: shape references, generic traits today, `corner-shape` and React Native costs, four candidate directions, decision (anchored corner) |

## Claude Code setup for this project

The spikes named in files 05 to 09 are now packages (`packages/*`, `tools/gallery`); see file 10 and `AGENTS.md`.

- `.claude/rules/ghost-principles.md`: always loaded. The framework-agnostic rule and where decisions live.
- `.claude/rules/design-tokens.md`: loads when token files are touched. Tier, naming and reference rules.
- `.claude/skills/design-tokens/`: `/design-tokens` skill with the token workflow, recipes and value reference.
- `.claude/agents/token-architect.md`: subagent for token changes and reviews; preloads the skill.
- `.claude/rules/component-specs.md`: loads when spec files are touched. Spec content and naming rules.
- `.claude/skills/component-specs/`: `/component-specs` skill with the spec workflow, recipes, reference and a template that passes validation.
- `.claude/agents/spec-author.md`: subagent for writing and reviewing specs; preloads the skill.
- The spec rules are enforced by `packages/specs/scripts/validate.mjs`, which runs first in each package's `vp run build`.
- `.claude/rules/component-recipes.md`: loads when recipe files are touched. Enforced by `packages/recipes/scripts/validate.mjs` and the browser equivalence test.
- `.claude/skills/component-recipes/`: `/component-recipes` skill with the recipe workflow, recipes for common changes and a reference (vocabulary, rule strength, CSS contract, native API, RC rules).
- `.claude/agents/recipe-designer.md`: subagent for recipe work and visual review; preloads `component-recipes` and `visual-review` and has the Playwright MCP.
- `.claude/skills/visual-review/`: `/visual-review` skill: serve the gallery, use the Playwright MCP, review checklist, baselines, growing the gallery.
- `.claude/rules/gallery.md`: loads when gallery files or `.mcp.json` are touched.
- `.claude/rules/component-behaviors.md`: loads when behavior files are touched. Enforced by `packages/behaviors/scripts/validate.mjs`, the model test and the Chrome comparison.
- `.claude/skills/component-behaviors/`: `/component-behaviors` skill with the behavior workflow, recipes for common changes and a reference (fields, inputs, invariant semantics, runtime API, BV rules).
- `.claude/agents/behavior-designer.md`: subagent for behavior work and reviews; preloads the skill.
- `.claude/skills/resolve-issue/`: `/resolve-issue <number>` (user-invoked only). Orchestrates a GitHub issue: explore, plan, open questions, contract approval, layer agents in order, full checks, review (two fix rounds at most), report with friction. Adapted from uimed-vue (file 10).
- `.claude/skills/verify/`: `/verify [quick|full] [target]`. Runs what CI runs and reports failures with file and line, without fixing them. Used by `open-pr`. Adapted from a GitLab project's skill. `full` includes the mutation tests (file 10).
- `.claude/skills/open-pr/`: `/open-pr [issue…] [target]` (user-invoked only). Commits, pushes and opens a pull request from the template, after one preview and an explicit yes.
- `.claude/skills/explore-issue/`: `/explore-issue <number>` (user-invoked only). Explores an issue before it goes In progress (planner first for components, then `issue-explorer`) and posts the `## Exploration` comment after a yes. Works while the issue is in Backlog.
- `.claude/skills/research-issue/`: `/research-issue <number>` (user-invoked only). Runs `issue-researcher` when the exploration says research is needed; writes the next numbered file here and its row in the table above.
- `.claude/agents/issue-explorer.md`: read-only subagent that writes the exploration: scenarios, constraints, files to mirror, checks, open questions with a recommendation, and whether research is needed. Doesn't repeat the planner's contract.
- `.claude/agents/issue-researcher.md`: subagent that writes only in this folder, with Context7 and the web; sends only library names and API questions.
- `scripts/issue-status.mjs`: sets the board status and the assignee together (In progress assigns the logged-in user, Ready and Backlog remove only that user). Used by `resolve-issue` and `open-pr`. No scheduled sync for moves made by hand in the board UI.
- `.claude/skills/triage-findings/`: `/triage-findings` (user-invoked only). Runs `security-quality-triager`, shows each draft, and creates the approved ones in Backlog on project 1. Vulnerabilities in Ghost and exposed secrets never go in an issue.
- `.claude/agents/security-quality-triager.md`: read-only subagent that works out what each finding reaches and drafts issues with testable hypotheses. Never fixes, dismisses or posts.
- `scripts/security-findings.mjs`: reads the findings with fixed GET requests and prints each source as findings, clean or not checked, without secret values.
- `.claude/agents/issue-planner.md`: read-only subagent that turns an issue into a tier and contract proposal per layer, with open questions and contract additions flagged.
- `.claude/agents/docs-writer.md`: subagent that updates the hand-written docs (guide pages, nav and sidebar, package READMEs) from the package exports and data, never generated pages, then runs the docs build.
- `.claude/agents/dependency-updater.md`: subagent for dependency updates (Dependabot pull requests, tools, actions, MCP, devcontainer): reads changelogs, compares generated outputs before and after, runs every check, recommends merge or hold. Adapted from uimed-vue.
- `packages/skill` (`@ghost-ds/skill`): the usage skill shipped to apps, adapted from uimed-vue (file 10). Not a Claude setting for this repo: apps link it into their own `.claude/skills/`.
- `.mcp.json` server `context7`: Context7 library-docs MCP (local `npx`, version pinned; optional `CONTEXT7_API_KEY` from your shell). Available to the main agent, `issue-planner` and `dependency-updater`; the `ctx7` CLI stays as a fallback.
- `.mcp.json` server `sonarqube`: read-only SonarQube Cloud MCP (Docker, needs `SONAR_TOKEN` in your shell). See file 10.
- `.coderabbit.yaml`: CodeRabbit's pull request review on GitHub (comments only, advisory). See file 10.
- `.claude/agents/code-reviewer.md`: read-only subagent that reviews a branch or pull request against the Ghost principles and layer rules and reports verified findings by severity.
- `.mcp.json`: project MCP server `playwright` (headless Chrome, allowed only on `localhost:4173`). Approve it when Claude Code asks.
- The rules are enforced by `packages/tokens/scripts/lint-tokens.mjs`, which runs first in each package's `vp run build`.

## How to read confidence marks

- **firm**: several sources agree, or a primary source.
- **likely**: one or two secondary sources.
- **weak**: vendor claim, conflicting figures, or my inference.

## Caveats that apply to everything

- 21 web searches in total. Nearly all results were blogs and vendor pages. No npm, GitHub or official docs were checked directly.
- Figures (downloads, stars, survey percentages) conflict between sources. Use them as direction only.
- The "suggested direction" in file 02 is a judgment, not a decision.

## Published artifact

The same findings as a visual page (private): https://claude.ai/artifact/7cySzvQZUYsFad4PUHobuY
Source HTML was in the session scratchpad and may be gone; these docs are the durable copy.
