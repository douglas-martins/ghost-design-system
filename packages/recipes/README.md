# @ghost-ds/recipes

Ghost style recipes: which token each part of a component uses for each option and state. Generated as CSS classes for any web stack and as React Native style resolvers, tested to agree.

```css
@import "@ghost-ds/tokens/css/ghost.css";
@import "@ghost-ds/recipes/css/button.css";
```

```html
<button class="ghost-button" type="button" data-variant="secondary">
  <span class="ghost-button__label">Save</span>
</button>
```

```ts
import { ghost } from "@ghost-ds/tokens/native/ghost";
import { buttonStyles } from "@ghost-ds/recipes/native/button";
const styles = buttonStyles(ghost.light, { variant: "primary" }, ["pressed"]);
// styles.container, styles.label, … and styles.hitSlop for the Pressable
```

## Touch targets

Components keep their visual size, and still respond to a finger in a larger area: at least 44 × 44 on web; on React Native, at least 44 high, and as wide as that for any button with an icon or a few characters.

- **Web:** nothing to do. On touch screens (`pointer: coarse`) the CSS adds a transparent `::after` to the component that takes the taps around it. Don't use that pseudo-element for anything else or force `position: static` on the component, and note that an ancestor with `overflow: hidden` clips it and that components placed very close together have overlapping areas.
- **React Native:** pass `hitSlop` to the pressable: `<Pressable style={styles.container} hitSlop={styles.hitSlop}>`. It is computed from the height, the same on all four sides, and can't reach past the parent view.

## Accessibility

The build fails unless every recipe meets these in every option, state, brand and mode: text contrast 4.5:1, icons and spinners 3:1 (disabled components are exempt), a focus ring with 3:1 on focusable components (disabled ones too), a size of at least 24 × 24 px and a 44 px touch target.

Text labels wrap when there is no room: on web a component with text is never wider than its container, and React Native text parts have `flexShrink: 1`. A button that is itself a child of a row still needs the app's layout to let it shrink. In forced colors, disabled components use the system `GrayText` color.

A disabled component is marked with `data-disabled` and `aria-disabled="true"`, not the native `disabled` attribute, so it keeps keyboard focus and shows the ring. The browser still fires its `click`, so the app must not act on it. React Native styles contain no focus ring: the app draws it.

[Accessibility statement](https://douglas-martins.github.io/ghost-design-system/guide/accessibility): what Ghost guarantees and what the app is responsible for.

`css/<name>.preview.css` also matches `data-preview="hover"` and similar, for galleries; apps use `css/<name>.css`.

## Develop

```sh
vp run build   # rules RC-01 to RC-09, accessibility RC-10 to RC-14, CSS and React Native sources into build/, vp pack into dist/
vp run test    # browser CSS = recipe = React Native for every option, state, brand and mode; touch targets
```

The test needs Google Chrome (`CHROME_PATH`, default `/usr/sbin/google-chrome-stable`). Format: `docs/research/07-recipe-format.md`.
