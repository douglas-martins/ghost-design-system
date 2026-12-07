---
paths:
  - "**/gallery/**/*.mjs"
  - "**/gallery/fixtures/*.json"
  - "**/gallery/baselines/*"
  - ".mcp.json"
---

# Gallery and visual test rules

How to use it: the `visual-review` skill. Reasoning: `docs/research/08-visual-testing.md`.

- The gallery is derived from specs, recipes and tokens. Do not add per-component lists or branches; a new component must appear without touching the gallery code. Fixtures are hints only (slot text, row axis, hidden options).
- Case ids are stable and unique (`<component>.<brand>.<mode>[.<option>-<value>…][.<state>…]`). The build must keep them unique; tests and reviews refer to them.
- Pages show components with the recipe's preview CSS. Never style a component in `gallery.css`; only the page chrome.
- Never edit `dist/`. Update `baselines/` only with `vp run test:update`, after looking at the new screenshots, and say so in the report.
- The Playwright MCP is allowed on `localhost:4173` only. Keep it that way; do not add other origins.
