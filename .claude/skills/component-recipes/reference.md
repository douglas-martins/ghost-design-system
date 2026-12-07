# Recipe reference (format 0.1)

Source of truth is the code; update this file when it changes: `packages/recipes/scripts/props.mjs`, `order.mjs`, `validate.mjs`, `generate.mjs`.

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

Disabled cancels interaction states: with `isDisabled`, hover, focus-visible and pressed rules do not apply.

## CSS contract

- Class `.ghost-<component>` on the root, `.ghost-<component>__<part>` on each part.
- Options are data attributes: `variant` → `data-variant="primary"`, booleans drop `is`/`has` (`isDisabled` → `data-disabled`, `isFullWidth` → `data-full-width`). A missing enum attribute means the default value.
- Interaction states use `:hover`, `:focus-visible`, `:active`; prop states use `data-<state>`.
- Every selector is `.ghost-x:where(…)`, so specificity is constant and source order (= rule strength) decides.
- `<c>.preview.css` also matches `data-preview="hover focus-visible pressed"` so galleries can show states statically. Apps use `<c>.css`.
- Token values are CSS variables from the token package (`--button-primary-bg`), switched by brand and mode on an ancestor.

## Native API

`dist/native/<c>.ts` exports:

- `<c>Recipe`: compiled rules, weakest first.
- `<c>Styles(tokens, options, interaction)`: style objects per part, for one brand/mode token object. `interaction` is a list such as `['pressed']`.
- `runtime.ts`: `resolveRecipe(recipe, options, interaction)` (token paths per part) and `toNativeStyles(neutral, tokens, map)`.

## Validator rules

| Id    | Kind    | Rule                                                                                  |
| ----- | ------- | ------------------------------------------------------------------------------------- |
| RC-01 | error   | Recipe styles an existing spec; file named `<component>.recipe.json`                  |
| RC-02 | error   | Conditions use the spec's options, values and states                                  |
| RC-03 | error   | `disabled` with an interaction state can never apply                                  |
| RC-04 | error   | Parts exist in the spec anatomy; parts that are other components use their own recipe |
| RC-05 | error   | Tokens exist and have the type the property needs                                     |
| RC-06 | error   | Only the component's own tokens (`button.*`)                                          |
| RC-07 | error   | A spec with focus-visible needs a focus-visible rule setting ringColor and ringWidth  |
| RC-08 | warning | A part with no styles                                                                 |
| RC-09 | warning | Two equal-strength rules that can both apply set the same property                    |

## Equivalence test

`__tests__/equivalence.mjs` renders every option × state combination for every brand and mode in Chrome (states forced with CDP `CSS.forcePseudoState`), reads computed styles, and compares them with the recipe resolved by the native runtime. It checks that every vocabulary property maps to the expected native keys (hand-written `NATIVE_KEYS`).
