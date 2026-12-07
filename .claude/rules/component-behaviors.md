---
paths:
  - "**/*.behavior.json"
  - "**/behavior.schema.json"
  - "**/behaviors/scripts/*"
  - "**/behaviors/__tests__/*"
---

# Component behavior rules

Format and reasoning: `docs/research/09-behavior-format.md` (decision D5 in file 04). Schema: `packages/behaviors/schema/behavior.schema.json`.

- A behavior says **how a component reacts to abstract inputs**: regions of states, transitions, emitted events, the interaction states it shows, and invariants. No DOM, no framework, no timers, no element references.
- React only to inputs in the vocabulary (`scripts/inputs.mjs`). Adding an input means adding its finite payload values, its web binding and its React Native binding, then extending the browser test's harness.
- Options, parts, events and interaction states come from the component's spec. Change the spec first if the behavior needs something new.
- Guard emitted events in `emits` (for example "never press while disabled or pending"), not by repeating conditions on every transition.
- Every spec behavior rule and keyboard key is covered by an invariant, or listed in `notModeled` with the reason it needs platform code (focus moves, focus trap, inert background, labels). Never drop a rule silently (BV-07).
- `exposes` lists exactly the spec's interaction states; the recipe reads them on platforms without CSS pseudo-classes.
- Controlled components never change their own value or open state; they emit a request (`openChange`) and the owner decides.
- Do not add Zag.js or any other behavior library as a Ghost dependency. `__tests__/zag-no-dom.mjs` is a recorded experiment only.
- Never edit `dist/`. After any change run `vp run test` in `packages/behaviors/` (it builds first) (validate, generate, model test, native flow, Chrome comparison) and report the check and step counts. A failing check is fixed in the behavior, spec or runtime, never by loosening an invariant or a test.
