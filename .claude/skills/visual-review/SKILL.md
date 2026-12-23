---
name: visual-review
description: Look at Ghost components in a real browser through the gallery and the Playwright MCP, review them against a checklist, and run or update the visual regression baselines.
when_to_use: Use when the user wants to see a component, check how a variant, state, brand or mode looks, review a recipe or token change visually, investigate a visual test failure, update baselines, or add gallery coverage for a new component.
---

# Ghost visual review

## Where things live

Gallery package: `tools/gallery/`.

- `scripts/build.mjs`: builds `dist/` from specs, recipe preview CSS and token CSS. No component list: every spec appears.
- `fixtures/<component>.json`: optional hints (slot text, matrix row axis, hidden options).
- `scripts/serve.mjs`: static server on `http://localhost:4173` (127.0.0.1 only).
- `__tests__/visual.mjs`: screenshots each light/dark section, compares with `baselines/`, checks that every case in `cases.json` is rendered.
- `dist/cases.json`: every case with its id, page, brand, mode, options and states. Read it to find a case instead of guessing.
- `.mcp.json` (project root): the `playwright` MCP server, headless Chrome, allowed only on localhost:4173.

`vp run build` (or `test`, `serve`) in `tools/gallery/` builds tokens, specs and recipes first, from the Vite+ task graph, and reuses cached steps.

## Page layout

- `/index.html`: coverage table. Each spec with its tier, spec status, recipe or "no recipe yet", case count and pages.
- `/<brand>/<component>.html`: one page per brand and component. Two sections, `[data-section="light"]` and `[data-section="dark"]`.
- Each rendered component sits in `<div class="case" data-case="<id>">`.
- Case id: `<component>.<brand>.<mode>[.<option>-<value>…][.<state>…]`, e.g. `button.ghost.dark.variant-danger.hover`, `button.nova.light.size-lg`.
- Interaction states are shown statically with `data-preview="hover"` (preview CSS), so no pointer is needed.

## Review with the Playwright MCP

1. Start the server in the background: `vp run serve` from `tools/gallery/` (run it with `run_in_background`). Rebuild with `vp run build` after changes; the server reads files on every request.
2. `browser_navigate` to `http://localhost:4173/` for coverage, or `http://localhost:4173/<brand>/<component>.html`.
3. `browser_take_screenshot` of the page, or of one element. For one case, pass the element ref of `[data-case="…"]` from `browser_snapshot`, or use a full-page screenshot and crop by section.
4. Measure instead of eyeballing with `browser_evaluate`, for example:
   ```js
   () => {
     const c = document.querySelector('[data-case="button.ghost.light.variant-primary"]');
     const root = c.querySelector(".ghost-button"),
       label = c.querySelector(".ghost-button__label");
     return {
       bg: getComputedStyle(root).backgroundColor,
       fg: getComputedStyle(label).color,
       h: root.getBoundingClientRect().height,
     };
   };
   ```
   Read each property from the part the recipe styles: the fill is on the root, text color on the label part.
5. `browser_resize` to check a narrow width when layout matters.

If the MCP tools are missing, the project server was not approved or the session started before `.mcp.json` existed. Fall back to `vp run test` and read the PNGs in `tools/gallery/dist/screens/`.

## Checklist

For each brand, mode and variant:

- **Contrast:** label and icon against background, at least 4.5:1 for text (3:1 for large text and icons). Compute it from `browser_evaluate` colors, do not guess.
- **States are distinct:** hover, pressed and focus-visible each look different from default and from each other. A state that looks like default usually means a missing recipe rule.
- **Focus ring:** visible on every variant in light and dark, not clipped, clear of the fill.
- **Disabled:** clearly inactive but still readable; no hover look.
- **Pending:** spinner visible, size matches the icon.
- **Sizes:** heights grow sm < md < lg; icon and label stay centered.
- **Alignment:** icon and label share a center line; `iconPosition=end` mirrors start.
- **Brands:** every brand renders every case; nothing falls back to another brand's color.
- **Identity** (`.claude/rules/visual-identity.md`, once the component has the shape): one tight corner at the bottom end, mirrored in right to left; the other three as the size requires; the outline is the same in every variant and state; the shape shows without color. Then ask: with the text and color removed, could this belong to any library?

Report findings as: case id, what is wrong, measured values, and the likely source (spec, token or recipe).

## Visual regression

From `tools/gallery/`:

- `vp run test`: build first with `vp run build`. Fails on any pixel difference, a size change, or a case missing from a page. Diffs go to `dist/diffs/`.
- `vp run test:update`: rewrite baselines. Only after you reviewed `dist/screens/` and the change is intended; say so in the report.
- A new component or brand creates its baselines on first run and reports them as new.

Baselines are tied to this machine's Chrome and fonts. On another machine, regenerate them before comparing.

## Growing the gallery

- **New component:** nothing to register. The spec appears on the index; once a recipe exists, its pages and cases appear. Add `fixtures/<c>.json` for slot text (`"slots"`), the matrix row axis (`"matrix": { "rows": "<option>" }`) or options to leave out (`"hide"`).
- **New brand or mode:** comes from the token build; pages and sections appear automatically.
- **New option or state in a spec:** appears as a new row or column; rerun with `--update` after review.
- **A component the renderer cannot draw** (for example parts that need real content): extend `renderComponent` in `scripts/build.mjs` from spec data (anatomy, slots), never with per-component branches if data can say it.
