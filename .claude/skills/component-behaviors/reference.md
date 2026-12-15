# Behavior reference (format 0.1)

Source of truth is the code; update this file when it changes: `packages/behaviors/scripts/inputs.mjs`, `runtime.ts`, `validate.mjs`, `__tests__/model.mjs`.

## Fields

| Field             | Required | Meaning                                                                                                                  |
| ----------------- | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| `component`       | yes      | Spec name; file is `<component>.behavior.json`                                                                           |
| `behaviorVersion` | yes      | `"0.1"`                                                                                                                  |
| `description`     | no       | One or two sentences, shown in the docs page                                                                             |
| `regions`         | yes      | Parallel machines: `{ name: { initial, states: { name: { on: { INPUT: [transition…] } } } } }`                           |
| transition        |          | `{ when?, target?, emit? }`, at least one of `target` and `emit`. First transition whose `when` holds wins in its region |
| `when`            |          | `{ options?, payload?, in? }`. All must match. `in` is `{ region: state }`, read before the input                        |
| `emit`            |          | `{ name, payload? }`, `name` is a spec event                                                                             |
| `emits`           | yes      | Emit guards: `{ event: { when } }`. An event is emitted only when its guard holds                                        |
| `exposes`         | yes      | `{ specInteractionState: { region: state } }`, exactly the spec's interaction states                                     |
| `invariants`      | yes      | `{ covers, on?, when?, never \| always: { emit?, enter? } }`                                                             |
| `notModeled`      | no       | `{ covers, reason }` for spec items left to platform code                                                                |

All regions react to the same input from the same previous state; their results are combined.

## Inputs

| Input         | Payload                                   | Web                                         | React Native                          |
| ------------- | ----------------------------------------- | ------------------------------------------- | ------------------------------------- |
| POINTER_ENTER | pointer: mouse, pen                       | pointerenter (not touch)                    | Pressable onHoverIn                   |
| POINTER_LEAVE |                                           | pointerleave                                | onHoverOut                            |
| PRESS_START   | pointer: mouse, touch, pen; part?         | pointerdown, primary button                 | onPressIn                             |
| PRESS_END     | inside: true, false; part?                | pointerup anywhere; inside if over the part | onPressOut; inside if onPress follows |
| PRESS_CANCEL  |                                           | pointercancel                               | responder terminated                  |
| KEY_DOWN      | key: Enter, Space, Escape, Tab, Other     | keydown                                     | hardware keyboard (platform code)     |
| KEY_UP        | key: same                                 | keyup                                       | hardware keyboard (platform code)     |
| FOCUS         | modality: keyboard, pointer, programmatic | focus + last input type                     | onFocus                               |
| BLUR          |                                           | blur                                        | onBlur                                |

`part` values come from the spec anatomy; absent means the root.

## Invariant semantics

For every reachable state × option combination × input, an invariant applies when `on` matches the input type and `when` holds (options, payload, and `in` before the input).

- `never.emit`: the step must not emit that event.
- `always.emit`: the step must emit it.
- `enter`: the region moves into that state from a different one.
- `covers`: a spec rule id (`BTN-01`) or `keyboard:<key>` from the spec keyboard table.

## Runtime API (`dist/runtime.ts`)

- `initialState(behavior)` → `{ region: state }`
- `transition(behavior, state, input, options)` → `{ state, emits }`. Pure; options are merged over spec defaults.
- `interactionStates(behavior, state)` → spec interaction states to pass to the recipe (`buttonStyles(tokens, options, states)`).
- `createBehavior(behavior, onEmit)` → `{ state, send(input, options), interactionStates(), reset() }`.
- Per component (`dist/<c>.behavior.ts`): `<c>Behavior`, types `<C>Input`, `<C>Emit`, `<C>State`, and `create<C>Behavior(onEmit)`.

## Validator rules

| Id    | Kind            | Rule                                                                                                                                        |
| ----- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| BV-01 | error           | Existing spec; file named after it                                                                                                          |
| BV-02 | error           | Inputs in the vocabulary; payload keys and values allowed; `part` in the anatomy                                                            |
| BV-03 | error           | Initial states and targets exist in their region                                                                                            |
| BV-04 | error           | Conditions use spec options and values, and real region states                                                                              |
| BV-05 | error / warning | Emitted events and payload keys are spec events; warning if an emitted event has no guard                                                   |
| BV-06 | error           | `exposes` equals the spec's interaction states                                                                                              |
| BV-07 | error           | Every spec rule and keyboard key is covered or in `notModeled`; no unknown `covers`                                                         |
| BV-08 | error           | Invariants reference real inputs, events and states                                                                                         |
| BV-09 | warning         | Transition after an unconditional one is unreachable                                                                                        |
| BV-10 | error           | A spec citing the `keyboard-model` check has a behavior with a `keyboard:*` invariant                                                       |
| BV-11 | error           | A spec declaring an interaction state, keyboard key, behavior rule, event or `focusable: true` has a behavior file (a static spec has none) |

## Tests

- `__tests__/model.mjs`: also fails on unreachable region states, transitions that never run, a mutated input state, and any read of a DOM global.
- `__tests__/browser.mjs`: Button in Chrome; compares interaction states with `:hover`, `:active`, `:focus-visible` and press emits with `click` events, after every step. Scripted scenarios catch what random sequences miss.
- `__tests__/native-flow.mjs`: behavior → interaction states → recipe native styles → token values.

Chrome facts encoded in Button: a key press on a mouse-focused button turns on focus-visible; keyboard focus keeps the ring during a mouse press; Space shows pressed and clicks on release; Enter clicks on key down; a press dragged out and released does not click.
