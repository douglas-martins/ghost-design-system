---
paths:
  - "**/*.recipe.json"
  - "**/recipe.schema.json"
  - "**/recipes/scripts/*"
  - "**/recipes/__tests__/*"
---

# Component recipe rules

Format and reasoning: `docs/research/07-recipe-format.md`. Schema: `packages/recipes/schema/recipe.schema.json`.

- A recipe only says **which token each part uses in each situation**. Every visual value is a `{token}` reference; only layout keywords (`direction`, `alignItems`, `justifyContent`, `width`) are literal.
- A recipe uses **its own component tokens only** (`button.*`). Missing a value? Add a component token in the token package first (it may alias a semantic token), then reference it.
- Parts, options, values and states must come from the component's spec. Change the spec first if the recipe needs something new.
- Use only properties in the style vocabulary (`scripts/props.mjs`). Adding one means adding its CSS mapping, its React Native mapping (or `native: null` with the reason) and its entry in the test's `NATIVE_KEYS`.
- Rule strength: more conditions wins, then higher interaction precedence, then later in the file. Avoid relying on the last step (validator warning RC-09).
- Never combine `disabled` with `hover` or `pressed`; `disabled` cancels them. `focus-visible` stays on, and its ring must be 3:1 when disabled too, so disabled looks come from color tokens, not container `opacity`.
- The build enforces WCAG 2.2 AA (`scripts/accessibility.mjs`, RC-10 to RC-14): contrast in every combination, brand and mode, and for focusable components a focus ring, a 24px minimum size and a 44px `minTouchTarget`. Fix the recipe, token or spec, never the check.
- Never edit `dist/`. After any change run `vp run test` in `packages/recipes/` (it builds first: it validates, checks accessibility, generates, then runs the browser equivalence test) and report the check count, then `vp run test` in `tools/gallery/` (it builds the packages and the gallery first). A failing check is fixed in the recipe, tokens or generator, never by loosening the test.
