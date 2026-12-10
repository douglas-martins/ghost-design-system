# @ghost-ds/skill

An [agent skill](https://docs.claude.com/en/docs/claude-code/skills) for apps that use the [Ghost design system](https://douglas-martins.github.io/ghost-design-system/). It tells an app's AI coding agent how to install Ghost, render its components with the right markup (web) or styles and behaviors (React Native), use its token variables, and upgrade.

The skill ships with the same version as the other `@ghost-ds/*` packages. Its references are generated from that version's docs: guide pages, every component page and every token variable.

## Install

```bash
vp add -D @ghost-ds/skill
# or: npm i -D @ghost-ds/skill
```

Keep it on the same version as `@ghost-ds/tokens` (a peer dependency checks it).

## Use it in Claude Code

Link the skill into the app's project skills, so it updates with the package:

```bash
mkdir -p .claude/skills
ln -s ../../node_modules/@ghost-ds/skill/skills/ghost-ds .claude/skills/ghost-ds
```

Or point the app's `CLAUDE.md` / `AGENTS.md` at it:

```md
When working with Ghost (`@ghost-ds/*`), read `node_modules/@ghost-ds/skill/skills/ghost-ds/SKILL.md` first.
```

Other agents that read Markdown instructions can use the same file.

## Contents

| Path                                            | What                                                                        |
| ----------------------------------------------- | --------------------------------------------------------------------------- |
| `skills/ghost-ds/SKILL.md`                      | Packages, web and React Native rules, tiers, entry points, breaking changes |
| `skills/ghost-ds/references/guide/*.md`         | Getting started, architecture, tokens, icons, accessibility                 |
| `skills/ghost-ds/references/components/*.md`    | Each component: markup, React Native usage, contract, behavior              |
| `skills/ghost-ds/references/token-variables.md` | Every CSS variable with its value per brand and mode                        |

## License

MIT
