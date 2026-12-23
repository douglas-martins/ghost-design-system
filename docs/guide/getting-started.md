# Getting started

Ghost ships six packages. Use what your platform needs; none of them depends on a framework.

| Package               | What it gives you                                                                                                                             |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `@ghost-ds/tokens`    | CSS variables per brand (`css/<brand>.css`), web and React Native token objects (`web/<brand>`, `native/<brand>`), JSON, and the DTCG sources |
| `@ghost-ds/specs`     | Component contracts (`components/<name>.spec.json`), TypeScript types (`types/<name>`) and docs                                               |
| `@ghost-ds/recipes`   | CSS classes per component (`css/<name>.css`) and React Native style resolvers (`native/<name>`)                                               |
| `@ghost-ds/behaviors` | A DOM-free runtime per component (`<name>`) that turns input into states and events                                                           |
| `@ghost-ds/icons`     | Monochrome SVG icons as one module each (`icons/<name>`) and JSON; see [Icons](/guide/icons)                                                  |
| `@ghost-ds/skill`     | A usage skill for your app's AI coding agents; see [AI coding agents](#ai-coding-agents)                                                      |

## Install

::: code-group

```sh [vp]
vp add @ghost-ds/tokens @ghost-ds/recipes
```

```sh [pnpm]
pnpm add @ghost-ds/tokens @ghost-ds/recipes
```

```sh [npm]
npm i @ghost-ds/tokens @ghost-ds/recipes
```

:::

Add `@ghost-ds/behaviors` where you implement interaction yourself (React Native, canvas, custom renderers), and `@ghost-ds/specs` for types and tooling.

## Web (any framework or none)

```css
@import "@ghost-ds/tokens/css/ghost.css";
@import "@ghost-ds/recipes/css/button.css";
```

```html
<button class="ghost-button" type="button" data-variant="secondary">
  <span class="ghost-button__label">Save</span>
</button>
```

Options are data attributes (`data-variant`, `data-size`, `data-disabled`). A disabled button takes `data-disabled` and `aria-disabled="true"`, not the native `disabled` attribute, and your code [ignores its clicks](/guide/accessibility#disabled-buttons) (on a submit button, with `preventDefault()`, or the form is still sent). Hover, focus and pressed come from CSS. Light and dark follow the operating system; set `data-mode="light"` or `data-mode="dark"` on an ancestor to force one.

## React Native

```ts
import { ghost } from "@ghost-ds/tokens/native/ghost";
import { buttonStyles } from "@ghost-ds/recipes/native/button";
import { createButtonBehavior } from "@ghost-ds/behaviors/button";

const behavior = createButtonBehavior((event) => {
  if (event.name === "press") save();
});
// In a Pressable: onPressIn → behavior.send({ type: "PRESS_START", pointer: "touch" }),
// onPressOut → behavior.send({ type: "PRESS_END", inside: true }) when onPress follows.
const styles = buttonStyles(ghost.light, { variant: "primary" }, behavior.interactionStates());
// <Pressable style={styles.container} hitSlop={styles.hitSlop}>: the minimum touch target.
```

Each component page lists its inputs, states and events. [Accessibility](/guide/accessibility) says what Ghost guarantees and what your app has to do.

## AI coding agents

`@ghost-ds/skill` ships an agent skill with the same version as the other packages: setup, usage rules, and references generated from these docs (every component page and token variable). Install it as a dev dependency and link it into the app's Claude Code skills:

```sh
vp add -D @ghost-ds/skill
mkdir -p .claude/skills && ln -s ../../node_modules/@ghost-ds/skill/skills/ghost-ds .claude/skills/ghost-ds
```
