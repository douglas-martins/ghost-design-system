---
name: ghost-ds
description: Use when writing or changing an app that uses the Ghost design system (@ghost-ds/* packages) on the web (any framework or plain HTML) or React Native — installing and importing it, rendering its components with the right markup or styles, choosing options, brands, light and dark, using its token variables for the app's own UI, wiring behaviors, and upgrading between versions.
---

# Using the Ghost design system in an app

This skill ships with `@ghost-ds/skill`, at the same version as the other `@ghost-ds/*` packages, so it describes exactly the components, tokens and rules of that version. It only covers how to _use_ Ghost; the app's own conventions stay in the app's instructions.

Ghost is framework-agnostic: it ships tokens, CSS classes, React Native style resolvers and DOM-free behavior state machines, all generated from neutral data. **It ships no Vue, React, React Native or Svelte components.** The app renders its own elements (or writes thin components in its framework) using Ghost's markup contract on the web, or Ghost's style resolvers and behaviors on React Native.

References for this version, generated from the docs:

- [`references/guide/getting-started.md`](references/guide/getting-started.md): packages, install, web and React Native setup.
- [`references/guide/tokens.md`](references/guide/tokens.md): token tiers, brands, modes and outputs.
- [`references/guide/architecture.md`](references/guide/architecture.md): how the layers fit.
- [`references/components/index.md`](references/components/index.md): every component with its tier, then one page per component: markup, React Native usage, options, slots, parts, states, accessibility, keyboard and behavior.
- [`references/token-variables.md`](references/token-variables.md): every CSS variable with its value per brand and mode.

Read the component's page before using it, instead of relying on memory: Ghost is recent and its contract is not in most models' training data.

## Packages

| Package               | Install when                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| `@ghost-ds/tokens`    | Always. CSS variables per brand, web and React Native token objects, JSON.                           |
| `@ghost-ds/recipes`   | You render Ghost components. CSS classes per component, React Native style resolvers.                |
| `@ghost-ds/behaviors` | You implement interaction yourself (React Native, canvas, custom renderers): input → states, events. |
| `@ghost-ds/specs`     | You want the component contracts as data or TypeScript option types, for tooling.                    |
| `@ghost-ds/skill`     | As a dev dependency, for this skill. Keep it on the same version as the others.                      |

All `@ghost-ds/*` packages share one version: upgrade them together.

```bash
vp add @ghost-ds/tokens @ghost-ds/recipes
vp add -D @ghost-ds/skill
# or: npm i @ghost-ds/tokens @ghost-ds/recipes && npm i -D @ghost-ds/skill
```

## Web: rules

- Import one brand's tokens, then the CSS of each component you use:

  ```css
  @import "@ghost-ds/tokens/css/ghost.css";
  @import "@ghost-ds/recipes/css/button.css";
  ```

  A brand's CSS defines its variables on `:root`, so a page uses one brand at a time. The brands of this version are the columns of [`references/token-variables.md`](references/token-variables.md).

- Render the exact markup from the component's page: the root class `ghost-<component>`, one element per anatomy part with class `ghost-<component>__<part>`, and options as data attributes (`variant` → `data-variant="secondary"`, `iconPosition` → `data-icon-position="end"`, a boolean `isDisabled` → the bare attribute `data-disabled`). Use the element and role the page's accessibility section names (a real `<button type="button">` for Button).
- In a framework, write a thin component that outputs that markup and maps its props to the data attributes. Keep option names and values as the spec defines them.
- Style Ghost components only through their options. Never add classes, inline styles or CSS rules that target `ghost-*` classes or their parts, and never set colors on them: a brand restyles every component through tokens, and overrides break that.
- Hover, focus-visible and pressed come from the CSS. Do not add them as attributes on the web (`data-preview` exists only for the gallery).
- Light and dark follow the operating system. To force one, set `data-mode="light"` or `data-mode="dark"` on an ancestor, usually `<html>`.
- For the app's own UI, use the semantic variables from [`references/token-variables.md`](references/token-variables.md) (`var(--color-bg-canvas)`, `var(--color-fg-default)`, `var(--space-4)`, `var(--radius-control)`…) instead of raw values. Component variables (`--button-*`) belong to that component; don't reuse them for other elements. Check the variable exists in the reference before using it.
- Accessibility is part of the contract: give every component the accessible name, ARIA attributes and keyboard handling its page lists (for example `aria-disabled="true"` with `data-disabled`, `aria-busy="true"` while pending).

## React Native: rules

- Pick the token set for the current mode and pass it to the component's style resolver with the options and the interaction states:

  ```ts
  import { useColorScheme } from "react-native";
  import { ghost } from "@ghost-ds/tokens/native/ghost";
  import { buttonStyles } from "@ghost-ds/recipes/native/button";

  const tokens = ghost[useColorScheme() === "dark" ? "dark" : "light"];
  const styles = buttonStyles(tokens, { variant: "secondary", size: "md" }, interaction);
  // styles.container, styles.label, styles.icon…: one style object per anatomy part
  ```

- Drive the interaction states with the component's behavior, which also decides when events fire (for example, Button never emits `press` while disabled or pending). Translate the platform's events into the behavior's inputs, listed on the component's page, and pass the current options with each input so its guards apply:

  ```ts
  import { createButtonBehavior } from "@ghost-ds/behaviors/button";

  const behavior = createButtonBehavior((event) => {
    if (event.name === "press") onPress();
  });
  const options = { isDisabled, isPending };
  // onPressIn  → behavior.send({ type: "PRESS_START", pointer: "touch" }, options)
  // onPressOut → behavior.send({ type: "PRESS_END", inside: true }, options)
  // onFocus / onBlur → { type: "FOCUS", modality: "keyboard" } / { type: "BLUR" }
  const interaction = behavior.interactionStates();
  ```

  Re-render when `send` changes the states (keep them in component state). Create one behavior per mounted component.

- Never hard-code values that exist as tokens: read them from the same token set (`tokens.space…`, `tokens.color…`).

## Component tiers

The components index lists each component's tier.

- **full**: Ghost ships the look (CSS and React Native styles) and, where listed, the behavior. Use them as described above.
- **spec-only**: Ghost ships the contract (and sometimes a behavior) but no CSS or styles, because the component needs platform code: positioning, portals, focus trapping, inert background. Implement it with the platform (for example the native `<dialog>` element on the web, or a `Modal` on React Native), follow its page for options, parts, accessibility, keyboard and events, and style its surfaces with token variables.

A component that is not in the index does not exist in this version. Don't invent `ghost-*` classes or options for it.

## Color

Ghost has no green, teal or cyan anywhere, including status colors: success uses the brand's primary color. Don't add green to Ghost components or recreate a green success palette on top of them; use the primary variant, or the app's own tokens outside Ghost components if the app really needs one.

## Entry points

| Import                                             | Contents                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| `@ghost-ds/tokens/css/<brand>.css`                 | CSS variables for one brand, light and dark                        |
| `@ghost-ds/tokens/web/<brand>`                     | `{ light, dark }` token objects with CSS-ready strings             |
| `@ghost-ds/tokens/native/<brand>`                  | `{ light, dark }` token objects for React Native                   |
| `@ghost-ds/tokens/json/<brand>-<mode>.json`        | Resolved token values for tools                                    |
| `@ghost-ds/recipes/css/<component>.css`            | The component's CSS classes                                        |
| `@ghost-ds/recipes/native/<component>`             | `<component>Styles(tokens, options, interaction)` for React Native |
| `@ghost-ds/behaviors/<component>`                  | `create<Component>Behavior(onEmit)` and the input and event types  |
| `@ghost-ds/specs/components/<component>.spec.json` | The component contract as data                                     |
| `@ghost-ds/specs/types/<component>`                | TypeScript types for the component's options                       |

## Breaking changes

None yet: this is the first published version. Each breaking release adds a section here with what changed and how to update.
