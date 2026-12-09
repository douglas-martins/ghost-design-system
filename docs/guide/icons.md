# Icons

`@ghost-ds/icons` ships monochrome icons: a curated subset of [Lucide](https://lucide.dev) plus icons Ghost draws itself, all under Ghost's own names (`home`, `close`, `status-success`). They are drawn on a 24 grid with a stroke and colored by `currentColor`. The full list, with aliases and the right-to-left flag, is the generated [icons reference](/components/icons).

```bash
vp add @ghost-ds/icons @ghost-ds/tokens
# or: npm i @ghost-ds/icons @ghost-ds/tokens
```

`@ghost-ds/tokens` is a peer dependency: the size and stroke width come from its variables (`--icon-size-sm`, `--icon-size-md`, `--icon-size-lg`, `--icon-stroke-width`).

## Entry points

| Import                          | Contents                                                       |
| ------------------------------- | -------------------------------------------------------------- |
| `@ghost-ds/icons/icons/<name>`  | `icon<Name>` (`home` gives `iconHome`) with `svg` and `data`   |
| `@ghost-ds/icons`               | Every icon, for tools; apps should import per icon             |
| `@ghost-ds/icons/icons.json`    | Every icon with aliases, keywords, `mirrorInRtl`, SVG and data |
| `@ghost-ds/icons/css/icons.css` | `.ghost-icon` and its `data-size` sizes                        |

Each icon is its own module, so an app ships only the icons it imports. The package has no component for any framework and imports no `react-native-svg`. The SVG strings omit `xmlns`: use them inline in HTML only, not in `<img src>`, data URIs or standalone `.svg` files.

## Web

Load the brand's tokens, then the icon stylesheet:

```css
@import "@ghost-ds/tokens/css/ghost.css";
@import "@ghost-ds/icons/css/icons.css";
```

Put the SVG string in the DOM (`innerHTML`, `v-html`, or a thin component of your own) with the class `ghost-icon`:

```ts
import { iconHome } from "@ghost-ds/icons/icons/home";

el.innerHTML = iconHome.svg.replace(
  "<svg",
  '<svg class="ghost-icon" data-size="lg" aria-hidden="true"',
);
```

- `.ghost-icon` sets the size from `--icon-size-md`; `data-size="sm"` and `data-size="lg"` use `--icon-size-sm` and `--icon-size-lg`. It sets the stroke width from `--icon-stroke-width`. The SVG has no `width`, `height` or `stroke-width`: without the stylesheet it draws at the browser's default size.
- The color is the text color (`currentColor`). Set `color` on the icon or an ancestor, never `stroke` or `fill`.

## React Native

`data` is `{ viewBox, elements: [{ type, attrs }] }`. Map it to the app's own `react-native-svg`. The data has no stroke width: the app passes the token `icon.stroke-width` from `@ghost-ds/tokens/native/ghost`, and the size from `icon-size`.

```tsx
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import type { ComponentType } from "react";
import type { Icon as GhostIcon } from "@ghost-ds/icons";
import { iconHome } from "@ghost-ds/icons/icons/home";
import { ghost } from "@ghost-ds/tokens/native/ghost";

const shapes: Record<string, ComponentType<Record<string, string>>> = {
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

## Accessibility

- A decorative icon (next to text that says the same) takes `aria-hidden="true"`.
- An icon that carries meaning on its own takes `role="img"` and an `aria-label`.
- An icon that is the only content of a button or link needs a text label on that control (`aria-label` on the control), and the icon stays `aria-hidden`.
- On React Native, hide decorative icons (`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`) and label meaningful ones (`accessibilityRole="image"`, `accessibilityLabel`).

## Right to left

Icons that point in a reading direction (arrows, chevrons, `log-out`) are marked `mirrorInRtl: true` in `icons.json` and "yes" in the reference's "Mirror in RTL" column. When the page direction is `dir="rtl"`, flip those horizontally and leave the others alone:

```css
[dir="rtl"] .app-icon-mirror {
  transform: scaleX(-1);
}
```

`.app-icon-mirror` is a class of your own (Ghost's CSS does not flip icons): add it to the icons the manifest marks. On React Native, use `transform: [{ scaleX: -1 }]` under `I18nManager.isRTL`.

## Names and aliases

Ghost owns the names. `status-success` is today drawn from Lucide's `circle-check`, but an app imports `status-success`, so a Lucide rename or a redrawn icon is not a breaking change. An alias (`success`, `check-circle`) is another name that finds the icon in search and in `icons.json`; it is not an export. A name that is not in the reference does not exist.

## The curated set

The set is a manifest, `icons.json` at the package root, not all of Lucide. Each entry has a Ghost name, a `source` (`lucide:<name>` or `custom:<file>`), aliases and keywords. An icon is added by adding an entry. The build then checks every icon, whatever its source:

- viewBox `0 0 24 24`;
- colors only `currentColor` or `none`, and a root `fill`, `stroke`, `stroke-linecap` or `stroke-linejoin` equal to the generated one (`none`, `currentColor`, `round`, `round`): put any other value on the elements;
- only `path`, `circle`, `rect`, `line`, `ellipse`, `polyline` and `polygon`;
- no `style`, `script`, `use`, `image`, event handlers or `data:` URIs;
- every name and alias is unique, and every export name is unique.

### Custom icons

An icon Ghost draws itself is an SVG file in `packages/icons/custom/`, named in the manifest as `custom:<file>` (`custom/<file>.svg`). It follows the same rules, and the build fails when a file in `custom/` is the source of no icon. Only its `viewBox` and shapes are kept: size, stroke width and color come from the CSS and tokens.

## Licensing

Ghost's own code and icons are MIT. Lucide is ISC, and some Lucide icons derive from [Feather](https://feathericons.com) (MIT). Both notices ship in the package's `LICENSE`. When a new icon derives from Feather, the build says which line to add to `LICENSE` and fails until it is there.
