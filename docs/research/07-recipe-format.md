# 07. Recipe format

Step 3 from file 04. Done 2026-12-07.

Spike code: [`packages/recipes/`](../../packages/recipes/). Run `pnpm install && pnpm build` there. It reads the token package (`packages/tokens`, build it first) and the spec package (`packages/specs`).

## What a recipe is

One JSON file per component, `recipes/<name>.recipe.json`: how the component looks. It is a list of **rules**. Each rule has an optional `when` (options and states, same shape as spec conditions) and styles for one or more **parts** from the spec's anatomy. Every visual value is a token reference.

```json
{
  "when": { "options": { "variant": "primary" }, "states": ["hover"] },
  "parts": { "container": { "background": "{button.primary.bg-hover}" } }
}
```

Spec, recipe and tokens split the work: the spec says what exists, the recipe says which token each part uses in each situation, the tokens say what that token is for each brand and mode.

## Style vocabulary

A recipe may only use these properties ([`scripts/props.mjs`](../../packages/recipes/scripts/props.mjs)). Each has a fixed token type and a fixed mapping per platform.

| Property                                    | Token type       | CSS                                                        | React Native                                           |
| ------------------------------------------- | ---------------- | ---------------------------------------------------------- | ------------------------------------------------------ |
| `background`, `foreground`, `borderColor`   | color            | `background-color`, `color`, `border-color`                | `backgroundColor`, `color`, `borderColor`              |
| `borderWidth`, `radius`, `minHeight`, `gap` | dimension        | same names                                                 | same names                                             |
| `paddingX`                                  | dimension        | `padding-left` + `padding-right`                           | `paddingHorizontal`                                    |
| `size`                                      | dimension        | `width` + `height`                                         | `width` + `height`                                     |
| `opacity`                                   | number           | `opacity`                                                  | `opacity`                                              |
| `text`                                      | typography       | five `font-*` / `line-height` / `letter-spacing` variables | spread of the native text style (absolute line height) |
| `ringColor`, `ringWidth`, `ringOffset`      | color, dimension | outline                                                    | not mapped: native focus visuals are platform code     |
| `transitionDuration`                        | duration         | `transition-duration`                                      | not mapped: native animation is platform code          |
| `direction`, `alignItems`, `justifyContent` | keyword          | flex properties                                            | flex properties                                        |
| `width`                                     | `auto` or `fill` | `inline-flex` / `flex` + `width: 100%`                     | `alignSelf: auto / stretch`                            |

The vocabulary grows when a component needs a property, with a mapping for both platforms or an explicit "platform code" note.

## Which rule wins

When several rules set the same property on the same part ([`scripts/order.mjs`](../../packages/recipes/scripts/order.mjs)):

1. The rule with more conditions wins.
2. Then the rule whose interaction states have higher precedence (hover 50, focus-visible 60, pressed 70), compared highest first.
3. Then the later rule in the file. The validator warns when this tie-break is reached (RC-09).

`disabled` cancels all interaction states. This follows the Spectrum Design Data state model already used by the spec format.

## Generated outputs

**CSS** (`dist/css/<name>.css`), for any web framework or plain HTML:

- Classes: `.ghost-button` on the container, `.ghost-button__label` and so on for parts.
- Options and prop states are data attributes on the container: `data-variant="danger"`, `data-size="lg"`, `data-disabled`, `data-pending`, `data-full-width`, `data-icon-position="end"`. Omitted attributes mean the spec default.
- Interaction states use `:hover`, `:focus-visible` and `:active`, each guarded by `:not([data-disabled])`.
- Every container selector has the same specificity (0,1,0) and every part selector (0,2,0), using `:where()`. So the generated source order, which is the rule strength order above, decides. Apps can override with one class.
- Values are `var(--token-path)`. The brand is chosen by which token CSS file is loaded, the mode by `data-mode`.

**React Native** (`dist/native/<name>.ts`): `buttonStyles(tokens, options, interactionStates)` returns a style object per part. `tokens` is one brand and mode from the token package's native output. It uses a small runtime with no React dependency. Options and state names are typed from the spec.

## Validator rules

| Rule  | Checks                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------ |
| RC-01 | A spec exists for the component; file is `<name>.recipe.json`                                          |
| RC-02 | Conditions use the spec's options, values and states                                                   |
| RC-03 | No rule combines `disabled` with an interaction state (it could never apply)                           |
| RC-04 | Parts exist in the spec; parts that are other components are styled in their own recipe                |
| RC-05 | Tokens exist and have the type the property needs                                                      |
| RC-06 | A recipe only uses its own component tokens (`button.*`), so brands can override every visual decision |
| RC-07 | A spec with `focus-visible` gets a focus ring (web removes the default outline)                        |
| RC-08 | Warning: spec part with no styles                                                                      |
| RC-09 | Warning: equal-strength rules set the same property; the later wins                                    |

## Test results

[`__tests__/equivalence.mjs`](../../packages/recipes/__tests__/equivalence.mjs) renders every combination in headless Chrome: 144 option combinations × 8 interaction-state sets = 1,152 buttons, for each of 2 brands × 2 modes. Hover, focus-visible and pressed are forced through Chrome DevTools. Half the cases omit default attributes, and dark mode is set on an inner element, not the page root.

- **A. Browser CSS = recipe resolution**, for every property including web-only ones (focus ring, transition, no outline when not focused, opacity 1 when not disabled).
- **B. React Native styles = browser CSS**, for every shared property, and native produces every key it must (checked against a list written independently of the generator).
- **Result: 328,320 checks passed, 0 failed.**
- **Mutation check:** three planted bugs were each caught: hover applying while disabled, rules emitted in the wrong order, and a wrong native key for padding. The third was missed on the first try because the test read its expected keys from the generated map; it now uses its own list.

Screenshots and visual review moved to the gallery package (file 08). For it, the generator also writes `dist/css/<c>.preview.css`: the same rules, where each interaction state also matches `data-preview~="<state>"`, so hover, focus-visible and pressed can be shown without a pointer. Apps use the plain `<c>.css`.

## Changes made to earlier steps

- **Tokens:** Button gained per-size tokens (`min-height`, `padding-x`, `icon-size` with sm, md, lg), `gap`, `disabled-opacity`, `focus-ring.*`, `primary.bg-active` and `danger.bg-hover`. Foundation gained `icon-size.*`. Mode files gained `color.status.danger.solid-hover`. Lint and both builds pass (160 tokens).
- **Specs:** the focus ring is no longer a part. Button's `focus-indicator` part was removed, the spec template updated, and the spec rules say the ring is drawn by the recipe with `ring*` properties.

## Gaps found

- **Secondary and danger have no pressed style.** They show hover while pressed with a mouse, and the default look on touch (the gallery's "pressed" column shows this). Add `bg-active` tokens if a distinct pressed look is wanted.
- **Not run in a real React Native app.** The native style objects are checked against the browser, not rendered by React Native. `gap` needs a React Native version with gap support (not verified which).
- **Native focus rings and transitions** are deliberately not generated. They need platform code.
- **Pending** only adds the spinner part. Hiding the icon and keeping the label readable (BTN-02) is implementation work.
- **Icons** take `foreground` as their color. Web SVG icons should use `currentColor`.
- **`pnpm test` fails here** because pnpm's test shortcut starts Corepack, which tries to download another pnpm version. `pnpm build` and `node __tests__/equivalence.mjs` work.

## Suggested next step

Done first (2026-12-07): the recipe skill and agent, and the gallery with visual tests and the Playwright MCP (file 08).

Step 4 from file 04: behavior. Decide between documented contracts only (the spec's rules today) and a shared state-machine package, and test whether Zag.js machine cores run in React Native.
