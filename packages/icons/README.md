# @ghost-ds/icons

Ghost icons: a curated subset of [Lucide](https://lucide.dev) plus icons Ghost draws itself, under Ghost's own names (`status-success`, `close`, `home`), so a Lucide rename never breaks an app. Monochrome, drawn on a 24 grid with a stroke, colored by `currentColor`.

## Use

```ts
import { iconHome } from "@ghost-ds/icons"; // or "@ghost-ds/icons/icons/home"

iconHome.svg; // "<svg viewBox=…>…</svg>", inline SVG for the web
iconHome.data; // { viewBox, elements: [{ type, attrs }] }, for React Native and other renderers
```

Each icon is its own module (`iconStatusSuccess` for `status-success`), so apps ship only the icons they import. No framework or `react-native-svg` import is shipped. The SVG strings omit `xmlns`: use them inline in HTML only, not in `<img src>`, data URIs or standalone `.svg` files.

**Web.** Put the string in the DOM (`innerHTML`, `v-html`, a wrapper of your own) with the class `ghost-icon` on the `<svg>`, and load the stylesheet after the brand's tokens:

```ts
el.innerHTML = iconHome.svg.replace("<svg", '<svg class="ghost-icon" aria-hidden="true"');
```

```html
<link rel="stylesheet" href="…/@ghost-ds/icons/css/icons.css" />
```

`.ghost-icon` sets the size from `--icon-size-md` (`data-size="sm"` or `"lg"` for the others) and the stroke width from `--icon-stroke-width`. The color is the text color. The package needs `@ghost-ds/tokens` for those variables. The SVG has no `width`, `height` or `stroke-width`: without the stylesheet it draws at the browser's default size and a stroke width of 1.

**React Native.** Map `data` to `react-native-svg`: `<Svg viewBox={data.viewBox} fill="none" color={color} stroke={color} strokeWidth={…} strokeLinecap="round" strokeLinejoin="round">` and one element per entry of `data.elements`, mapping `path`, `circle`, `rect`, `line`, `ellipse`, `polyline` and `polygon` to the `react-native-svg` component of the same name (`Path`, `Circle`, `Rect`, `Line`, `Ellipse`, `Polyline`, `Polygon`). Pass the `attrs` with their names in camelCase (`stroke-linecap` becomes `strokeLinecap`), because `react-native-svg` reads those. The app passes `strokeWidth` (the generated data has none; the token `icon.stroke-width` is 2).

**Right to left.** `icons.json` marks the icons that point in a reading direction with `mirrorInRtl: true`. Flip those horizontally (`transform: scaleX(-1)`) under `dir="rtl"`; Ghost's CSS does not do it.

**Accessibility.** Decorative icons need `aria-hidden="true"`; an icon that is the only content of a control needs a text label on the control.

## Names

Ghost owns the names; `source` and the Lucide version can change without breaking an app. An alias finds an icon but is not an export.

## What is in it

`dist/icons.json` lists every icon with its source, aliases, keywords, SVG string and data, and the Lucide version it was built from. `icons.json` at the package root is the manifest.

## Adding an icon

Add an entry to `icons.json` (name in kebab-case, `lucide:<name>` of a canonical Lucide name or `custom:<file>` for `custom/<file>.svg`). The build lints every icon: colors only `currentColor` or `none` (a root `fill`, `stroke`, `stroke-linecap` or `stroke-linejoin` must equal the generated one: `none`, `currentColor`, `round`, `round`; set other values on the elements), `viewBox="0 0 24 24"`, only `path`, `circle`, `rect`, `line`, `ellipse`, `polyline` and `polygon`, no `style`, `script`, `use`, `image` or `data:` URIs. If the icon derives from Feather, the build asks for the line to put in `LICENSE`.

Docs: the Icons guide and reference on the Ghost docs site.

## License

MIT for Ghost. Lucide is ISC, and the icons Lucide derived from Feather are MIT; both notices are in `LICENSE`.
