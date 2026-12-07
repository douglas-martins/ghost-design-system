# 08. Gallery, visual tests and the Playwright MCP

Recorded 2026-12-07, between steps 3 and 4. Package: [`tools/gallery/`](../../tools/gallery/).

## Why

The equivalence test (file 07) proves that CSS and React Native agree with the recipe. It does not say whether the result **looks right**. The gallery shows every case so people and Claude can look at it, and the visual test catches unintended changes.

## What it is

A static site generated from the neutral sources. Nothing in it is written per component.

| Input                                                            | Used for                                                             |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| Specs (`packages/specs/components/`)                             | Coverage index, anatomy to render, options and states for the matrix |
| Recipe preview CSS (`packages/recipes/dist/css/<c>.preview.css`) | The look                                                             |
| Token CSS (`packages/tokens/dist/css/`)                          | Brands and modes                                                     |
| `fixtures/<c>.json` (optional)                                   | Slot text, row axis, options to hide                                 |

Output in `dist/`:

- `index.html`: every spec with tier, status, recipe or "no recipe yet", case count and page links. Spec-only components and missing recipes are visible here.
- `<brand>/<component>.html`: a light and a dark section. The main matrix has one row per value of the row option, and one column per state (default, each interaction state, each prop state). Further rows show the remaining option values.
- `cases.json`: every case with its id, page, brand, mode, options and states. 96 cases today (Button × 2 brands × 2 modes × 24).
- Case id: `<component>.<brand>.<mode>[.<option>-<value>…][.<state>…]`, e.g. `button.nova.dark.variant-danger.focus-visible`. The build guarantees uniqueness.

Interaction states are shown statically with `data-preview="hover"` and the preview CSS (file 07), so no pointer or DevTools forcing is needed.

## Visual regression

`node __tests__/visual.mjs` screenshots each `[data-section]` (4 today), compares it pixel by pixel with `baselines/` (pixelmatch), and checks that every case in `cases.json` is rendered on its page. Transitions and the caret are disabled for stable shots. Any difference fails and writes a diff image to `dist/diffs/`. `--update` rewrites baselines after a reviewed change; a missing baseline is created and reported.

Mutation check: setting one `border-radius` to 0 in the preview CSS failed all 4 sections (1,131 to 2,356 pixels).

Limit: baselines depend on this machine's Chrome and fonts. In CI or on another machine they must be regenerated there first.

## Playwright MCP

`.mcp.json` at the project root registers `@playwright/mcp@0.0.86` as the project server `playwright`:

- System Chrome (`/usr/sbin/google-chrome-stable`), headless, isolated profile, 1280×900 viewport.
- `--allowed-origins http://localhost:4173;http://127.0.0.1:4173`: the browser can only open the gallery. Verified: a navigation to another site was blocked (`ERR_BLOCKED_BY_CLIENT`).
- Output files go to `.playwright-mcp/` (snapshots, screenshots). Safe to delete; ignore it in git later.

Verified end to end over stdio: navigate to the Ghost Button page, `browser_evaluate` read 48 cases and the computed colors of one case.

Claude Code asks to approve a project MCP server the first time, and tools appear in a new session.

## Claude setup

- `visual-review` skill: how to serve the gallery, which MCP tools to use, a review checklist (contrast, distinct states, focus ring, disabled, pending, sizes, alignment, brands), regression commands and how to grow the gallery.
- `component-recipes` skill and `recipe-designer` agent: the agent preloads both skills and has the `playwright` MCP server.
- `.claude/rules/gallery.md`: loads for gallery files and `.mcp.json`.

## How it grows

| Change                                          | What to do                                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------------------- |
| New spec                                        | Nothing. It appears on the index.                                             |
| New recipe                                      | Nothing. Its pages and cases appear. Run the visual test to create baselines. |
| New brand or mode                               | Nothing beyond the token build.                                               |
| New option or state                             | Appears as a row or column. Review, then `--update`.                          |
| Better gallery text or layout for one component | `fixtures/<c>.json`                                                           |
| A component the renderer cannot draw            | Extend `renderComponent` from spec data, not with per-component branches      |

## First review findings (Button)

- **Secondary and danger pressed look like default** (already noted in file 07): no `pressed` rule, no `bg-active` token.
- The label text sits slightly above the icon's center line in the screenshots. Not measured yet; check line height in the `button.text` typography token.
- `isFullWidth` cannot show in a table cell: the cell is only as wide as its content. A wide fixture row would be needed to show it.
- Pressed is shown alone. With a mouse, pressed also has hover. A combined `hover pressed` column may be closer to real use.

## Open questions

- Move baselines to CI with a pinned Chrome (for example a Playwright Docker image) once there is a repository.
- Add a React Native render (Expo web or a device screenshot) to compare native visually, not only by style values.
- Contrast checks could be automated from `cases.json` and computed colors instead of reviewed by hand.
