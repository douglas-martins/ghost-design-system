# Gallery (private)

Every Ghost component in every brand, mode, option and state, generated from specs, recipes and tokens. Used for visual review (people and the Playwright MCP) and visual regression tests. Not published.

```sh
vp run build         # builds the packages it needs, then dist/
vp run serve         # http://localhost:4173, the only origin the Playwright MCP may open
vp run test          # screenshots vs baselines/, and every case in cases.json rendered
vp run test:update   # accept a reviewed visual change
```

- `scripts/render.mjs`: renders a component as plain HTML from its spec (shared with the docs site)
- `scripts/build.mjs`: pages, index and `cases.json`; new specs and recipes appear on their own
- `fixtures/<name>.json`: optional hints (`slots`, `matrix.rows`, `hide`)
- `baselines/`: accepted screenshots; tied to this machine's Chrome and fonts

How to use it: the `visual-review` skill. Findings: `docs/research/08-visual-testing.md`.
