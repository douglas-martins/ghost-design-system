# 09. Behavior format (step 4)

Recorded 2026-12-07. Spike: [`packages/behaviors/`](../../packages/behaviors/). Question from file 04: documented contracts only, or a shared machine package? And do Zag.js machine cores run in React Native?

## Zag.js without a DOM (tested)

`__tests__/zag-no-dom.mjs` runs Zag 1.49.0 machines (`@zag-js/vanilla`) in Node, which has no `document` or `window`. That is the closest check to React Native available here. A probe records every DOM global read.

| Machine  | State changes | Side effects                                                                      | `connect()` output          |
| -------- | ------------- | --------------------------------------------------------------------------------- | --------------------------- |
| Toggle   | work          | none needed                                                                       | web props                   |
| Checkbox | work          | throw on start and on every change (`getElementById` for the hidden input, async) | web props, hidden `<input>` |
| Dialog   | work          | throw on open (`requestAnimationFrame`, focus trap, scroll lock)                  | web props                   |

- Even `@zag-js/core` depends on `@zag-js/dom-query`. Machines reach the DOM through a `Scope` (`getRootNode`, `getDoc`, `getWin`) in actions and effects. Source: Zag docs via Context7 (`/chakra-ui/zag`).
- `connect()` returns DOM props: `aria-*`, `onClick`, `id` references, hidden inputs with CSS clip styles. React Native needs `accessibilityState`, `onPress` and no hidden inputs.
- **Conclusion:** Zag is a good web behavior layer, but not a cross-platform one. Using it would put web code in Ghost and still leave React Native without behavior. It stays an option for web adapters in apps, outside Ghost.

## Decision: behavior as data, plus a generated runtime (D5, accepted 2026-12-07)

Neither extreme fits:

- **Contracts in prose only** (what specs have today) cannot be tested, so every platform reimplements and drifts.
- **A shared machine package** like Zag is tied to the DOM.

Decided: behavior is **neutral data** (`<component>.behavior.json`), like recipes. A small pure-TypeScript runtime runs it on any platform. Platform code only binds its events to abstract inputs and does what needs element references (focus moves, inert background).

## Format 0.1

```json
{
  "component": "button",
  "behaviorVersion": "0.1",
  "regions": {
    "press": {
      "initial": "idle",
      "states": {
        "idle": { "on": { "PRESS_START": [{ "target": "pressed" }] } },
        "pressed": {
          "on": {
            "PRESS_END": [
              {
                "when": { "payload": { "inside": true } },
                "target": "idle",
                "emit": { "name": "press" }
              },
              { "target": "idle" }
            ]
          }
        }
      }
    }
  },
  "emits": { "press": { "when": { "options": { "isDisabled": false, "isPending": false } } } },
  "exposes": { "pressed": { "press": "pressed" } },
  "invariants": [
    {
      "covers": "BTN-01",
      "never": { "emit": "press" },
      "when": { "options": { "isDisabled": true } }
    }
  ],
  "notModeled": [{ "covers": "BTN-02", "reason": "…" }]
}
```

| Field        | Meaning                                                                                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `regions`    | Parallel state machines. Each has `initial` and `states`. Every region reacts to each input from the same previous state.                                                    |
| `on`         | Input → list of transitions. The first whose `when` holds runs. A transition sets `target`, `emit`, or both.                                                                 |
| `when`       | Same idea as recipe conditions: `options` (spec options), `payload` (input values), `in` (region states).                                                                    |
| `emits`      | Emit guards: a spec event is only emitted when its condition holds. This is where "never while disabled" lives.                                                              |
| `exposes`    | Spec interaction state → region state. This is what the recipe needs on platforms without CSS pseudo-classes.                                                                |
| `invariants` | Checkable statements: `never` or `always` emit an event or enter a state, optionally `on` an input and `when` a condition. Each `covers` a spec rule id or `keyboard:<key>`. |
| `notModeled` | Spec items left to platform code, with the reason.                                                                                                                           |

**Inputs** are a fixed vocabulary (`scripts/inputs.mjs`), like the style vocabulary: `POINTER_ENTER`, `POINTER_LEAVE`, `PRESS_START`, `PRESS_END`, `PRESS_CANCEL`, `KEY_DOWN`, `KEY_UP`, `FOCUS`, `BLUR`. Each has finite payload values (`pointer`, `inside`, `key`, `modality`, and `part` from the spec anatomy) plus its web and React Native binding. For example, `PRESS_END` is `pointerup` on web and `onPressOut`/`onPress` on React Native.

**Controlled components** (Dialog) never change their own open state. They emit `openChange`, and the owner updates `isOpen`. Their behavior is mostly guarded requests.

## Validator (BV rules)

| Id    | Rule                                                                                                                                                                                |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BV-01 | The behavior belongs to an existing spec and is named after it                                                                                                                      |
| BV-02 | Inputs exist in the vocabulary; payload keys and values are allowed; `part` is in the anatomy                                                                                       |
| BV-03 | Initial states and targets exist in their region                                                                                                                                    |
| BV-04 | Conditions use spec options and values and real region states                                                                                                                       |
| BV-05 | Emitted events and payload keys are spec events (warning when an emitted event has no guard)                                                                                        |
| BV-06 | `exposes` lists exactly the spec's interaction states                                                                                                                               |
| BV-07 | Every spec behavior rule and keyboard key is covered by an invariant or listed in `notModeled`                                                                                      |
| BV-08 | Invariants are well formed                                                                                                                                                          |
| BV-09 | Warning: a transition after an unconditional one can never run                                                                                                                      |
| BV-10 | A spec that cites the `keyboard-model` check has a behavior with a `keyboard:*` invariant                                                                                           |
| BV-11 | A spec that declares an interaction-triggered state, keyboard key, behavior rule, behavior event or `accessibility.focus.focusable: true` has a `<name>.behavior.json` (every tier) |

### Decision: no file for static components

A component with no interaction has no behavior file. The toolchain already copes with a missing file: the runtime, the typed module and the docs page are generated per behavior file, and the component page shows "Behavior: none" (the behaviors build writes `dist/docs/static.json`, `{"static": [names]}`; "not yet" is kept for a required behavior that is missing). BV-11 stops a spec that does declare interaction from going without one.

Rejected: a minimal static behavior file. It would need a schema change (a behavior with no regions), and it would generate a useless runtime and a useless page. Two ways to say "this component has no behavior" (no file, or an empty file) were also rejected: one way is easier to check.

## Outputs

- `dist/runtime.ts`: `transition(behavior, state, input, options)` → next state and emits (pure); `interactionStates()`; `createBehavior()` (small stateful wrapper). No DOM, no timers, no framework.
- `dist/<c>.behavior.ts`: compiled behavior, typed inputs (`ButtonInput`), typed emits, typed state, `createButtonBehavior()`.
- `dist/docs/<c>.behavior.md`: Mermaid state diagram and transition table per region, emit guards, exposed states, spec coverage, input bindings.

## Test results

`pnpm build` in `packages/behaviors/` runs everything below.

- **Model test** (`__tests__/model.mjs`): every reachable state × every option combination × every possible input. Button: 12 states × 144 option sets × 43 inputs. Dialog: 1 state × 24 option sets × 58 inputs. **105,117 invariant checks passed.** The test also checks that every region state is reachable and every transition runs at least once, that `transition` does not mutate its input, and that **the runtime reads no DOM global**.
- **Browser test** (`__tests__/browser.mjs`): Playwright drives a native `<button>` in Chrome with a real mouse and keyboard. A test-only harness turns DOM events into Ghost inputs. After every step, the machine's states are compared with `:hover`, `:active` and `:focus-visible`, and press emits with `click` events. 7 scripted and 50 random sequences (10 of them disabled). **1,029 steps match Chrome.**
- **Native flow** (`__tests__/native-flow.mjs`): React Native-style callbacks go to behavior inputs, then interaction states, then `buttonStyles()` from the recipe, then native token values. 7 checks pass: pressed shows `bg-active`, release emits press, disabled cancels the pressed look, and nothing is emitted while disabled.
- **Mutation check:** I planted 5 bugs, and each was caught.
  - Space emitting on key down, and pointer focus showing the ring: caught by both the model test and Chrome.
  - No focus-visible after a key press following a mouse focus, and press emitted on a release outside: caught only by Chrome. These are browser semantics, not spec rules.
  - An alert dialog closing on Escape: caught by the model test (DLG-04).
  - Only the scripted browser sequences caught the Chrome-only bugs. The random ones did not, so keep adding scripted cases for each known browser rule.

Chrome facts the model encodes, confirmed by the browser test:

- A key press on a mouse-focused button turns on `:focus-visible`.
- Keyboard focus keeps the ring during a mouse press.
- Space shows `:active` and clicks on release.
- Enter clicks on key down.
- A press dragged out and released does not click.

## What stays platform code

Focus moves and trapping (DLG-02, DLG-03, Tab in Dialog), making the background inert, and accessible labels while pending (BTN-02) need element references or platform APIs. Specs keep them as prose rules, and behaviors list them in `notModeled` with the reason, so the gap is explicit.

## Gaps and open questions

- **Not run on Hermes or in a real React Native app.** Node with no DOM globals is the proxy. The runtime uses only plain objects and arrays, so the risk is low, but this is unverified.
- **Touch is not browser-tested.** Playwright's mouse was used. Touch hover and `pointercancel` from scrolling are untested.
- **No time.** The format has no delays or timers, which long press, tooltips (open delay) and toasts (auto-dismiss) need. Add `after: { ms }` transitions when the first such component is specced.
- **Accessibility attributes** are still prose in specs (`aria-disabled`, `aria-busy`). A next step could generate web ARIA attributes and React Native `accessibilityState` from the same data.
- **Modality on web** (keyboard vs pointer before focus) is computed by the platform binding, not by Ghost. Programmatic focus follows Chrome's heuristics, which the model only approximates (it treats programmatic focus as not visible).
- Spec event payloads have no types beyond names (`isOpen: boolean` as a string). Fine for now.

## Suggested next step

Step 5 from file 04: repository setup. Steps 1 to 4 now fix the package list: tokens, specs, recipes, behaviors, gallery. The Claude setup for behaviors (rule, skill, agent) is done, as for earlier steps.
