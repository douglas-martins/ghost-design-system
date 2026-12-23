# Visual identity

Ghost's identity is the **anchored corner**: a surface has one tight corner at the **bottom end** and three round ones. This page is for people and AI agents who build apps with Ghost. It describes the shape, and gives the short principles for color, type, icons, depth and motion.

## Don't use the shape yet

**The identity is decided, but Ghost doesn't ship it.** Apps adopt the shape once Ghost does. Until then:

- Don't apply it, neither to your app's own surfaces nor to Ghost components (no `ghost-*` rules, no overrides of component variables such as `--button-radius`).
- Button and Badge still have four equal corners (Badge is a pill), and the radius variables (`--radius-control`, `--radius-container`, `--radius-pill`) don't describe the new shape. That isn't a bug: changing them is follow-up work.

The [principles](#color) for color, type, icons, depth and motion can be followed today.

## The shape

| Trait             | Rule                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| Tight corner      | At the bottom end, 2px at every size, in every brand                                                 |
| Round corners     | On controls, 40% of the height, in whole pixels                                                      |
| Containers        | One larger rounding that doesn't depend on height (24px in the `ghost` brand), plus the tight corner |
| Avatar            | A circle with the tight corner                                                                       |
| Divider and lines | A plain line: the shape applies only to things with corners                                          |
| State and variant | The outline never changes; the focus ring follows it                                                 |
| Visibility        | A painted or bordered surface shows its shape, also in forced colors                                 |
| Brand range       | A brand may set the round corners of controls between 30% and 50% of the height                      |

### Round corners of controls

The radius follows the height, so controls of different sizes look related. These are the values at 40%:

| Height | Round corners |
| ------ | ------------- |
| 20px   | 8px           |
| 24px   | 10px          |
| 32px   | 13px          |
| 40px   | 16px          |
| 48px   | 19px          |

A brand can't move or resize the tight corner. Color and font stay free, within the [color rules](#color). For containers, Ghost hasn't set the value or the limits for brands other than `ghost` yet, and `--radius-container` still holds the old values.

### How it is drawn

This explains the shape; it isn't something to add to your app yet. A container in the `ghost` brand:

```css
.container {
  border: var(--border-width-thin) solid var(--color-border-default);
  border-radius: 24px;
  border-end-end-radius: 2px;
}
```

- The tight corner uses the logical property (`border-end-end-radius`, or `borderEndEndRadius` on React Native), so it moves to the other side in right-to-left layouts. It comes after the `border-radius` shorthand, which would otherwise replace it.
- A pill radius such as `9999px` makes the browser scale all four radii down together, so the tight corner turns sharp. A percentage draws elliptical corners on a wide box.
- Forced colors (Windows contrast themes) replace background colors, so a filled surface also needs a border (a transparent one is enough).
- There are no cut corners, inset lines or shapes that morph.

## When Ghost ships it

- The shape will apply to the surfaces your app draws itself: its cards, panels, avatars and own controls.
- Spec-only components, such as [Dialog](/components/dialog), have no Ghost styles: the surface you draw for one is a container.
- There is no rule yet for joined controls (groups, split buttons) or for corners nested inside a container's tight corner. Don't derive one and present it as Ghost's.

The principles below apply today. Each example shows only the properties its principle is about, and none sets the shape.

## Color

Flat fills, no gradients. Color tells variants apart; shape never does. Ghost uses no green, teal or cyan: success uses the brand's primary color, with an icon or text so that color isn't the only signal.

**Do**

```css
.app-notice-success {
  border: var(--border-width-thin) solid transparent; /* Visible in forced colors. */
  background: var(--color-status-success-bg);
  color: var(--color-status-success-fg);
}
```

**Avoid**

```css
/* A gradient. */
.app-hero {
  background: linear-gradient(var(--color-accent-default), var(--color-accent-active));
}
```

## Type

Start-align headings and body text. Use the logical value, so the text follows the writing direction.

**Do**

```css
.app-section {
  text-align: start;
}
```

**Avoid**

```css
/* Centered headings and paragraphs. */
.app-section {
  text-align: center;
}
```

## Icons

Icons have soft joins and at most one hard corner.

- **Do** use [Ghost's icons](/guide/icons), and draw your own with round line joins and caps.
- **Avoid** icons with several sharp corners, or mixing in a set with a different drawing style.

## Depth

Separate layers with fill and border before reaching for a shadow.

**Do**

```css
.app-menu {
  border: var(--border-width-thin) solid var(--color-border-strong);
  background: var(--color-bg-surface);
}
```

**Avoid**

```css
/* A heavy shadow as the only separation. */
.app-menu {
  box-shadow: 0 12px 40px rgb(0 0 0 / 30%);
}
```

## Motion

Motion is short and calm, and shapes don't morph.

Once Ghost ships the shape, a surface may grow from its anchored corner. `transform-origin` has no logical keyword, so your app has to flip it in right to left (`bottom right` becomes `bottom left`). Skip the growth under `prefers-reduced-motion: reduce`.

**Do**

```css
.app-control {
  transition: background-color var(--duration-fast) var(--easing-standard);
}
```

**Avoid**

```css
/* Long, and it animates the shape. */
.app-control {
  transition: border-radius 800ms;
}
```
