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
```

`css/<name>.preview.css` also matches `data-preview="hover"` and similar, for galleries; apps use `css/<name>.css`.

## Develop

```sh
vp run build   # rules RC-01 to RC-09, CSS and React Native sources into build/, vp pack into dist/
vp run test    # browser CSS = recipe = React Native for every option, state, brand and mode
```

The test needs Google Chrome (`CHROME_PATH`, default `/usr/sbin/google-chrome-stable`). Format: `docs/research/07-recipe-format.md`.
