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
- [`references/guide/identity.md`](references/guide/identity.md): the visual identity (the anchored corner, not shipped yet) and the principles for the app's own UI.
- [`references/guide/architecture.md`](references/guide/architecture.md): how the layers fit.
- [`references/guide/icons.md`](references/guide/icons.md): installing and rendering icons.
- [`references/guide/accessibility.md`](references/guide/accessibility.md): the accessibility statement, the color pairs with a contrast guarantee, and what the app is responsible for.
- [`references/components/index.md`](references/components/index.md): every component with its tier, then one page per component: markup, React Native usage, options, slots, parts, states, accessibility, keyboard and behavior.
- [`references/token-variables.md`](references/token-variables.md): every CSS variable with its value per brand and mode.
- [`references/components/icons.md`](references/components/icons.md): every icon with its export name, aliases, keywords and whether it mirrors in right to left, plus how to render it.

Read the component's page before using it, instead of relying on memory: Ghost is recent and its contract is not in most models' training data.

## Packages

| Package               | Install when                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| `@ghost-ds/tokens`    | Always. CSS variables per brand, web and React Native token objects, JSON.                           |
| `@ghost-ds/recipes`   | You render Ghost components. CSS classes per component, React Native style resolvers.                |
| `@ghost-ds/icons`     | You show icons: the SVG string and data of each icon, and the CSS for their size.                    |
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

- Render the exact markup from the component's page: the root class `ghost-<component>`, one element per anatomy part with class `ghost-<component>__<part>`, and options as data attributes (`variant` → `data-variant="secondary"`, `iconPosition` → `data-icon-position="end"`, a boolean `isDisabled` → the bare attribute `data-disabled`). Use the element and role the page's accessibility section names (a real `<button type="button">` for Button). The role `generic` (Badge) is never written as an attribute, because `role="generic"` is invalid ARIA: render a plain `span` (or `div`) with the page's markup and no `role`.
- In a framework, write a thin component that outputs that markup and maps its props to the data attributes. Keep option names and values as the spec defines them.
- Style Ghost components only through their options. Never add classes, inline styles or CSS rules that target `ghost-*` classes or their parts, and never set colors on them: a brand restyles every component through tokens, and overrides break that.
- A static component (its page says "Behavior: none", for example Badge) is never focusable, never takes `data-disabled` or `aria-disabled`, has no touch-target area and needs no behavior: its page's markup is all there is. The next rules about disabled, touch and behavior are for interactive components.
- A disabled component takes `data-disabled` and `aria-disabled="true"`, never the native `disabled` attribute: it stays in the Tab order and shows the focus ring. The browser still fires `click` on it, so don't act on it: let the component's behavior decide, or ignore the click while `aria-disabled="true"` or `aria-busy="true"`. On a `type="submit"` button, call `preventDefault()` on that click in either case: the behavior doesn't stop the form from being sent.
- On touch screens (`pointer: coarse`) the CSS extends a component's clickable area to at least 44 by 44 pixels with a transparent `::after`. Don't use that pseudo-element or force `position: static` on the component. An ancestor with `overflow: hidden` clips the area, and components placed very close together have overlapping areas.
- If the app overrides Button color tokens (such as `--button-primary-bg`), it must override the matching `-disabled` ones too (`--button-primary-bg-disabled`, `--button-primary-fg-disabled`). The same applies if it relied on `--button-disabled-opacity`, which no longer has any effect.
- Long text labels wrap, and a component with text is never wider than its container. A button that is itself a child of a row still needs the app's layout to let it shrink. In forced colors, disabled components use the system `GrayText` color.
- Hover, focus-visible and pressed come from the CSS. Do not add them as attributes on the web (`data-preview` exists only for the gallery).
- Light and dark follow the operating system. To force one, set `data-mode="light"` or `data-mode="dark"` on an ancestor, usually `<html>`.
- For the app's own UI, use the semantic variables from [`references/token-variables.md`](references/token-variables.md) (`var(--color-bg-canvas)`, `var(--color-fg-default)`, `var(--space-4)`, `var(--radius-control)`…) instead of raw values. Component variables (`--button-*`) belong to that component; don't reuse them for other elements. Check the variable exists in the reference before using it.
- Ghost's visual identity, the anchored corner (one tight corner at the bottom end, three round ones), is decided but not shipped: don't apply it, neither to the app's own UI nor to Ghost components. Apps adopt it once Ghost ships it. The principles for color, type, icons, depth and motion in [`references/guide/identity.md`](references/guide/identity.md) can be followed today.
- Accessibility is part of the contract: give every component the accessible name, ARIA attributes and keyboard handling its page lists (for example `aria-busy="true"` while pending). See [Accessibility](#accessibility).

## React Native: rules

- Pick the token set for the current mode and pass it to the component's style resolver with the options and the interaction states:

  ```ts
  import { useColorScheme } from "react-native";
  import { ghost } from "@ghost-ds/tokens/native/ghost";
  import { buttonStyles } from "@ghost-ds/recipes/native/button";

  const tokens = ghost[useColorScheme() === "dark" ? "dark" : "light"];
  const styles = buttonStyles(tokens, { variant: "secondary", size: "md" }, interaction);
  // styles.container, styles.label, styles.icon…: one style object per anatomy part
  // styles.hitSlop: not a style; pass it to the pressable
  ```

- Pass `hitSlop` to the pressable (`<Pressable style={styles.container} hitSlop={styles.hitSlop}>`): it gives the component its minimum touch target without changing its size. It can't reach past the parent view, so leave room around the pressable.
- Text parts have `flexShrink: 1`, so long labels wrap. A button that is itself a child of a row still needs the app's layout to let it shrink.
- The styles contain no focus ring: draw one when the `focus-visible` state is on, for example with `tokens.color.focus.ring`. Set `accessibilityRole`, the accessible name and `accessibilityState` (disabled, busy) on the pressable.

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

## Icons

`@ghost-ds/icons` ships monochrome icons under Ghost's own names (`home`, `close`, `status-success`), one module each, so the app bundles only the ones it imports. Pick names from [`references/components/icons.md`](references/components/icons.md); a name that is not listed does not exist, and an alias is not an export. Each module `@ghost-ds/icons/icons/<name>` exports `icon<Name>` (PascalCase) with `svg` (an inline SVG string) and `data` (`{ viewBox, elements: [{ type, attrs }] }`). The package ships no component for any framework and no `react-native-svg` import. It needs `@ghost-ds/tokens` for the size and stroke variables.

**Web.** Import `@ghost-ds/icons/css/icons.css` after the brand's tokens, and put the SVG string in the DOM (`innerHTML`, `v-html`, or a thin component of the app's own):

```ts
import { iconHome } from "@ghost-ds/icons/icons/home";

el.innerHTML = iconHome.svg.replace(
  "<svg",
  '<svg class="ghost-icon" data-size="lg" aria-hidden="true"',
);
```

- Add the class `ghost-icon` to the `<svg>`. It sets the size from `--icon-size-md`; `data-size="sm"` or `data-size="lg"` use `--icon-size-sm` and `--icon-size-lg`. It sets the stroke width from `--icon-stroke-width`. Without the stylesheet the icon draws at the browser's default size.
- The color is the text color (`currentColor`): set `color` on the icon or an ancestor, never `stroke` or `fill`.
- A decorative icon (next to text that says the same) takes `aria-hidden="true"`. An icon that carries meaning alone takes `role="img"` and an `aria-label`; one that is the only content of a button or link needs a text label on that control instead (`aria-label` on the control).
- When the page direction is right to left (`dir="rtl"`) and the icon is marked `yes` in the reference's "Mirror in RTL" column (arrows, chevrons, `log-out`…), flip it horizontally (`transform: scaleX(-1)`). Do not mirror the others.

**React Native.** Map `data` to the app's own `react-native-svg` (the app installs it; Ghost does not import it). Pass the color, and the stroke width from the token set, because the data has none:

```tsx
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import type { ComponentType } from "react";
import type { Icon as GhostIcon } from "@ghost-ds/icons";
import { iconHome } from "@ghost-ds/icons/icons/home";
import { ghost } from "@ghost-ds/tokens/native/ghost";

const shapes: Record<string, ComponentType<object>> = {
  path: Path,
  circle: Circle,
  rect: Rect,
  line: Line,
  ellipse: Ellipse,
  polyline: Polyline,
  polygon: Polygon,
};
const strokeWidth = ghost.light.icon["stroke-width"];

// react-native-svg reads camelCase props; the data keeps SVG names (`stroke-linecap`, `fill-rule`).
const toProps = (attrs: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(attrs).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v]),
  );

const Icon = ({ icon, size, color }: { icon: GhostIcon; size: number; color: string }) => (
  <Svg
    width={size}
    height={size}
    viewBox={icon.data.viewBox}
    fill="none"
    color={color}
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {icon.data.elements.map(({ type, attrs }, i) => {
      const Shape = shapes[type];
      return Shape ? <Shape key={i} {...toProps(attrs)} /> : null;
    })}
  </Svg>
);
```

Take the size from the token set too (`ghost.light["icon-size"].md`; the sizes are `--icon-size-sm`, `--icon-size-md` and `--icon-size-lg` in [`references/token-variables.md`](references/token-variables.md)). Mirror with `transform: [{ scaleX: -1 }]` under `I18nManager.isRTL` for the icons marked in the reference. Hide decorative icons from screen readers (`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`) and label meaningful ones (`accessibilityRole="image"`, `accessibilityLabel`).

## Accessibility

Ghost conforms to WCAG 2.2 level AA. That covers what Ghost ships (its tokens, recipe styles and component contracts, for a component rendered as its spec says), **not the app**, not implementations of spec-only components, and not the theme of Ghost's docs site. Not yet verified by hand: React Native accessibility on devices.

Ghost's build and tests guarantee, in every brand and mode: contrast of the color pairs listed in [`references/guide/accessibility.md`](references/guide/accessibility.md) and of component text (4.5:1) and icons (3:1); on web, a 3:1 focus ring on focusable components, disabled ones included; targets of at least 24 by 24 pixels, with 44 by 44 for touch on web and at least 44 high on React Native; and the specified keyboard behavior. Disabled colors are exempt from contrast. Decorative borders and the solid success, warning and info fills have no guarantee.

The app is responsible for:

- accessible names, and the markup, ARIA attributes and keyboard handling on each component page;
- not acting on a disabled or pending button;
- on React Native, `hitSlop`, focus visuals and accessibility props;
- everything in a spec-only component, including focus trapping and focus return;
- its own colors, brands and style overrides, which Ghost's checks never see;
- its layouts: 200% zoom, reflow, focus order, focus not hidden behind other content, and color never being the only signal.

Automated checks don't cover everything. Do the "Manual checks" of each component page: keyboard, 200% zoom, forced colors, a screen reader on web and mobile, and the component's own steps. Don't tell a user the app conforms because it uses Ghost.

## Component tiers

The components index lists each component's tier.

- **full**: Ghost ships the look (CSS and React Native styles) and, where listed, the behavior. Use them as described above.
- **spec-only**: Ghost ships the contract (and sometimes a behavior) but no CSS or styles, because the component needs platform code: positioning, portals, focus trapping, inert background. Implement it with the platform (for example the native `<dialog>` element on the web, or a `Modal` on React Native), follow its page for options, parts, accessibility, keyboard and events, and style its surfaces with token variables.

A component that is not in the index does not exist in this version. Don't invent `ghost-*` classes or options for it.

## Color

Ghost has no green, teal or cyan anywhere, including status colors: success uses the brand's primary color. Don't add green to Ghost components or recreate a green success palette on top of them; use the `primary` value of the component's color option (`variant` on Button, `tone` on Badge; there is no green or success value), or the app's own tokens outside Ghost components if the app really needs one.

## Entry points

| Import                                             | Contents                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| `@ghost-ds/tokens/css/<brand>.css`                 | CSS variables for one brand, light and dark                        |
| `@ghost-ds/tokens/web/<brand>`                     | `{ light, dark }` token objects with CSS-ready strings             |
| `@ghost-ds/tokens/native/<brand>`                  | `{ light, dark }` token objects for React Native                   |
| `@ghost-ds/tokens/json/<brand>-<mode>.json`        | Resolved token values for tools                                    |
| `@ghost-ds/icons/icons/<name>`                     | `icon<Name>` with `svg` and `data` for one icon                    |
| `@ghost-ds/icons/icons.json`                       | Every icon with aliases, keywords, `mirrorInRtl`, SVG and data     |
| `@ghost-ds/icons/css/icons.css`                    | `.ghost-icon` and its `data-size` sizes                            |
| `@ghost-ds/recipes/css/<component>.css`            | The component's CSS classes                                        |
| `@ghost-ds/recipes/native/<component>`             | `<component>Styles(tokens, options, interaction)` for React Native |
| `@ghost-ds/behaviors/<component>`                  | `create<Component>Behavior(onEmit)` and the input and event types  |
| `@ghost-ds/specs/components/<component>.spec.json` | The component contract as data                                     |
| `@ghost-ds/specs/types/<component>`                | TypeScript types for the component's options                       |

## Breaking changes

None yet: this is the first published version. Each breaking release adds a section here with what changed and how to update.
