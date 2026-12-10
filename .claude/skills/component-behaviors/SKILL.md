---
name: component-behaviors
description: Create, change or review Ghost component behaviors (state regions, abstract inputs, emit guards, invariants as JSON) and generate the DOM-free TypeScript runtime, typed modules and docs, checked by an exhaustive model test and a real-Chrome comparison.
when_to_use: Use when the user wants to define how a component reacts to pointer, touch, keyboard or focus input, add or change a state, transition, emitted event or invariant, cover a spec behavior rule or keyboard key, fix a behavior validator or test failure, review a behavior, add an input to the vocabulary, or change the behavior schema, runtime or tests.
---

# Ghost component behaviors

A behavior says **how a component reacts**, as data. A tiny generated runtime runs it on web and React Native. Platform code only translates its own events into Ghost inputs and does what needs real elements (moving focus, trapping focus, inert background).

## Where things live

Behavior package: `packages/behaviors/`.

- Behaviors: `behaviors/<component>.behavior.json` (named after the spec)
- Schema: `schema/behavior.schema.json` (format version 0.1)
- Input vocabulary and platform bindings: `scripts/inputs.mjs`
- Validator (schema plus BV-01 to BV-10): `scripts/validate.mjs`
- Generator: `scripts/generate.mjs` → `dist/runtime.ts`, `dist/<c>.behavior.ts`, `dist/docs/<c>.behavior.md`
- Runtime source: `scripts/runtime.ts`
- Tests: `__tests__/model.mjs` (exhaustive invariants, no DOM globals), `__tests__/browser.mjs` (Button vs real Chrome), `__tests__/native-flow.mjs` (behavior → recipe → tokens)

Inputs from other packages: specs in `packages/specs/components/`; for the native flow test, the built token and recipe packages.

Reference (format fields, inputs, runtime API, BV rules, invariant semantics): [reference.md](reference.md).

## Workflow

1. Read the spec: options, anatomy parts, events (`behavior.events`), rules (`behavior.rules`), keyboard table and interaction states. Anything missing goes into the spec first (`component-specs` skill or the `spec-author` agent).
2. Decide what is modeled. Logic over inputs, options and states is modeled. Anything that needs element references or platform APIs goes in `notModeled` with the reason.
3. Write or edit the behavior.
4. In `packages/behaviors/`: `vp run test` (it builds first). Report the invariant check count and the browser step count.
5. Read the generated `dist/docs/<c>.behavior.md` and check that the state diagram says what you meant.

## Recipes for common tasks

### Add a behavior for a component

1. Create `behaviors/<c>.behavior.json` with `"$schema": "../schema/behavior.schema.json"`, `"component"`, `"behaviorVersion": "0.1"`.
2. One region per independent concern. Pressable components reuse Button's `hover`, `press`, `focus` regions.
3. Put "never emit while …" conditions in `emits`.
4. Map each spec interaction state in `exposes`.
5. Add an invariant for each spec rule and keyboard key, or a `notModeled` entry. The validator lists what is missing (BV-07).
6. Controlled components (value or open state owned by the app): emit a request event, never change the option.
7. If the component is pressable on the web, add scripted scenarios to `__tests__/browser.mjs` (it covers Button today; generalize the harness when a second component needs it).

### Cover a new spec rule

Write it as an invariant when it is a statement about emits or states:

- "Never X while Y": `{ "covers": "ID", "never": { "emit": "x" }, "when": { "options": { … } } }`
- "Key K does X": `{ "covers": "keyboard:K", "always": { "emit": "x" }, "on": "KEY_DOWN", "when": { "payload": { "key": "K" }, … } }`
- "Never enter S on input I": `{ "never": { "enter": { "region": "s" } }, "on": "I" }` (enter means moving into S from another state)

Otherwise add it to `notModeled` with a reason a reviewer can check.

### Add an input to the vocabulary

Only when no existing input fits.

1. Add it to `INPUTS` in `scripts/inputs.mjs` with finite payload values (or `'anatomy'` for a part), `web` and `native` bindings.
2. Allow it in nothing else: the schema accepts any upper-case name, the validator checks the vocabulary.
3. Map the DOM event in the harness of `__tests__/browser.mjs` and add scripted scenarios.
4. Update the input table in `reference.md` and file 09.

### Time-based behavior (long press, delays, auto-dismiss)

Not supported in format 0.1 (no timers). Stop and report; the planned addition is `after: { ms }` transitions, which needs a format change, a runtime change and tests.

### Review a behavior

Check: every spec rule and key is covered or justified; emit guards match the spec's "never" rules; `exposes` matches the recipe's interaction states; no transition is dead (the model test reports it); scripted browser scenarios exist for each known browser rule. Random browser sequences alone missed planted bugs in the spike.

## Done means

- `vp run test` in `packages/behaviors/` (it builds first) passes, with the invariant check count and browser step count reported.
- Spec rules not modeled are listed with reasons.
- No hand edits in `dist/`, no behavior library added as a dependency.
