---
paths:
  - "**/*.spec.json"
  - "**/component.schema.json"
  - "**/specs/scripts/*.mjs"
---

# Component spec rules

Format and reasoning: `docs/research/06-component-spec-format.md`. Schema: `packages/specs/schema/component.schema.json`.

- A spec is the **contract only**: options, slots, anatomy, states, accessibility, behavior, guidelines. **No styling, no token references, no code.** Visuals go in the component recipe.
- Platform differences go in `platformNotes` as prose, never as code.
- Variants are enum options (`variant`, `size`). Booleans are `isX` / `hasX`. Every prop-triggered state has its boolean option (`pending` → `isPending`).
- Use the standard state names before inventing one: `hover` (50), `focus-visible` (60), `pressed` (70), and prop states `disabled`, `pending`, `selected`, `invalid`, `read-only`, `indeterminate`, `open`.
- Part names describe what is seen (`label`, `icon`, `surface`), not platform words (`root`, `wrapper`, `view`, `div`). `container` is the outermost part.
- The focus ring is not a part. It is drawn by the recipe on the focused part (`ringColor`, `ringWidth`, `ringOffset` under `focus-visible`).
- Behavior rules are numbered with one prefix per component (`BTN-01`). Write them so a tester could check them.
- Accessibility is required: role, accessible name, keyboard. Cite WCAG criteria that apply.
- Never edit `dist/`. After any change run `vp run build` in `packages/specs/` and report the result. A failing rule is fixed in the spec, not by loosening the validator, unless the user asks to change the rule.
