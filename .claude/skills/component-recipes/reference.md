# Recipe reference (format 0.1)

Source of truth is the code; update this file when it changes: `packages/recipes/scripts/props.mjs`, `order.mjs`, `validate.mjs`, `accessibility.mjs`, `generate.mjs`, `runtime.ts`.

## Recipe shape

```json
{
  "$schema": "../schema/recipe.schema.json",
  "component": "button",
  "recipeVersion": "0.1",
  "rules": [
    {
      "description": "optional",
      "when": { "options": { "variant": "primary" }, "states": ["hover"] },
      "parts": { "container": { "background": "{button.primary.bg-hover}" } }
    }
  ]
}
```

`when` is optional (no `when` = always applies). `options` match spec option values; `states` are spec state names; all listed conditions must hold.

## Style vocabulary

| Property           | Takes                       | CSS                                                              | React Native             |
| ------------------ | --------------------------- | ---------------------------------------------------------------- | ------------------------ |
| background         | color token                 | background-color                                                 | backgroundColor          |
| foreground         | color token                 | color                                                            | color                    |
| borderColor        | color token                 | border-color                                                     | borderColor              |
| borderWidth        | dimension token             | border-width                                                     | borderWidth              |
| radius             | dimension token             | border-radius                                                    | borderRadius             |
| paddingX           | dimension token             | padding-left, padding-right                                      | paddingHorizontal        |
| minHeight          | dimension token             | min-height                                                       | minHeight                |
| gap                | dimension token             | gap                                                              | gap                      |
| size               | dimension token             | width, height                                                    | width, height            |
| opacity            | number token                | opacity                                                          | opacity                  |
| text               | typography token            | font-family, font-size, font-weight, letter-spacing, line-height | same keys                |
| minTouchTarget     | dimension, container only   | bigger clickable area on touch screens (below)                   | `hitSlop` (below)        |
| ringColor          | color token                 | outline-color                                                    | none (platform code)     |
| ringWidth          | dimension token             | outline-width + outline-style: solid                             | none (platform code)     |
| ringOffset         | dimension token             | outline-offset                                                   | none (platform code)     |
| transitionDuration | duration token              | transition-duration                                              | none (platform code)     |
| direction          | row, row-reverse, column    | flex-direction                                                   | flexDirection            |
| alignItems         | start, center, end, stretch | align-items                                                      | alignItems               |
| justifyContent     | start, center, end, between | justify-content                                                  | justifyContent           |
| width              | auto, fill                  | inline-flex + auto / flex + 100%                                 | alignSelf auto / stretch |

## Rule strength

Stronger rules override weaker ones per property:

1. More conditions (options + states) wins.
2. Then higher interaction precedence, compared highest first (hover 50, focus-visible 60, pressed 70).
3. Then the later rule in the file (RC-09 warns when this decides).

Disabled cancels interaction states except focus-visible: with `isDisabled`, hover and pressed rules do not apply, and focus-visible rules do, because a disabled component can still be focused (`cancelledByDisabled` in `runtime.ts`).

## CSS contract

- Class `.ghost-<component>` on the root, `.ghost-<component>__<part>` on each part.
- Options are data attributes: `variant` → `data-variant="primary"`, booleans drop `is`/`has` (`isDisabled` → `data-disabled`, `isFullWidth` → `data-full-width`). A missing enum attribute means the default value.
- Interaction states use `:hover`, `:focus-visible`, `:active`; prop states use `data-<state>`.
- Every selector is `.ghost-x:where(…)`, so specificity is constant and source order (= rule strength) decides.
- `<c>.preview.css` also matches `data-preview="hover focus-visible pressed"` so galleries can show states statically. Apps use `<c>.css`.
- Token values are CSS variables from the token package (`--button-primary-bg`), switched by brand and mode on an ancestor.
- `minTouchTarget`: under `@media (pointer: coarse)`, a transparent `.ghost-<c>::after`, centered on the container, is at least that wide and high, and the container gets `position: relative` (with `:where()`, so any class of the app's wins). Nothing looks or lays out differently. The container's `::after` is Ghost's: apps must not style it. An ancestor with `overflow: hidden` clips it.
- Text wraps, so it reflows at 320 px (WCAG 1.4.10). A part whose slot accepts `text` or `content` can shrink (`min-width: 0`, `overflow-wrap: break-word`), and a component with such a part is never wider than its container (`max-width: 100%`); `minHeight` lets it grow. Other parts, such as icons, keep their size (`flex-shrink: 0`).
- Forced colors: for a spec with a `disabled` state, under `@media (forced-colors: active)` the disabled container (text and border) and each of its parts are `GrayText`. The browser replaces the recipe's colors there, and `aria-disabled` alone grays nothing.

## Native API

`dist/native/<c>.ts` exports:

- `<c>Recipe`: compiled rules, weakest first.
- `<c>Styles(tokens, options, interaction)`: style objects per part, for one brand/mode token object. `interaction` is a list such as `['pressed']`.
- With `minTouchTarget`, it also returns `hitSlop: { top, bottom, left, right }` next to the parts, each `max(0, (minTouchTarget - minHeight) / 2)` (Button: sm 6, md 2, lg 0). The app passes it to the pressable; it can't reach past the parent view.
- Text and content parts also get `flexShrink: 1`: React Native shrinks nothing by default, so long text wouldn't wrap.
- `runtime.ts`: `resolveRecipe(recipe, options, interaction)` (token paths per part), `toNativeStyles(neutral, tokens, map)`, `toHitSlop(neutral, tokens)` and `letShrink(styles, parts)`.

## Validator rules

| Id    | Kind    | Rule                                                                                  |
| ----- | ------- | ------------------------------------------------------------------------------------- |
| RC-01 | error   | Recipe styles an existing spec; file named `<component>.recipe.json`                  |
| RC-02 | error   | Conditions use the spec's options, values and states                                  |
| RC-03 | error   | `disabled` with `hover` or `pressed` can never apply                                  |
| RC-04 | error   | Parts exist in the spec anatomy; parts that are other components use their own recipe |
| RC-05 | error   | Tokens exist and have the type the property needs                                     |
| RC-06 | error   | Only the component's own tokens (`button.*`)                                          |
| RC-07 | error   | A spec with focus-visible needs a focus-visible rule setting ringColor and ringWidth  |
| RC-08 | warning | A part with no styles                                                                 |
| RC-09 | warning | Two equal-strength rules that can both apply set the same property                    |

## Accessibility rules

`accessibility.mjs` runs after the validator, for every option combination, set of interaction states, brand and mode. All are errors.

| Id    | Applies to      | Rule                                                                                                                                                                                                                          |
| ----- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RC-10 | every recipe    | Text is 4.5:1 against its background, icons and spinners 3:1. Not when disabled                                                                                                                                               |
| RC-11 | focusable specs | The spec has `focus-visible`; the container has a `ringColor` and `ringWidth` above 0, 3:1 against every surface, and against its own background without offset. Disabled too, with the container's `opacity` fading the ring |
| RC-12 | focusable specs | Container `minHeight` is 24px or more, and so is twice its `paddingX` (the width it always has)                                                                                                                               |
| RC-13 | focusable specs | Container sets `minTouchTarget` to 44px or more, and a `minHeight`                                                                                                                                                            |
| RC-14 | every spec      | A cited check can run: `contrast`, `axe` need a recipe; `focus-ring`, `target-size`, `keyboard-flow` need a recipe and a focusable component                                                                                  |

Focusable means `accessibility.focus.focusable: true` in the spec.

How RC-10 reads a component:

- A part's `foreground` and `background` are its own, else those of the nearest part around it (anatomy `contains`). With no background anywhere it is compared with every surface in the tokens' `contrast.json`.
- 3:1 for a part whose slot accepts `icon`, or that has a `size`, no `text`, no slot and no parts inside (a spinner). Everything else needs 4.5:1.
- A text or icon part with no foreground fails if the component paints a background behind it; with neither, both colors are the app's. Other parts are checked only if they set a `foreground`.
- Parts that are other components are skipped. Parts with `presentWhen` count only when it holds.
- Outside disabled, `opacity` below 1 fails, because the contrast can't be computed. Color alpha is not seen: the built token values drop it.

## Equivalence test

`__tests__/equivalence.mjs` renders every option × state combination for every brand and mode in Chrome (states forced with CDP `CSS.forcePseudoState`), reads computed styles, and compares them with the recipe resolved by the native runtime. It also checks that a disabled component looks the same on hover and press and still draws its focus ring, that in forced colors it is `GrayText` (parts and icons too) while enabled ones aren't and the ring still shows, and that long labels wrap inside a 320 px screen in block, flex and grid containers. It checks that every vocabulary property maps to the expected native keys (hand-written `NATIVE_KEYS`). For recipes with `minTouchTarget` it also checks that `minHeight` plus `hitSlop` reaches 44, and, in Chrome with a touch screen, that the target square around each button responds to hit tests, clicks and taps, with the same pixels and layout as with a mouse.
