# 11. Icons

Compiled 2026-12-09. File 04 lists "Icons and assets: SVG source, per-platform outputs" as a Ghost layer, but nothing was decided or built. This file compares the icon sets Ghost could adopt, the ways to deliver them to web and React Native, and how an icon package fits the existing layers. It ends with a recommendation and the decisions (2026-12-09).

## What already exists

- **Spec:** Button has an `icon` slot (`accepts: "icon"`), an `icon` part and an `iconPosition` option (`start`, `end`). Nothing says what an icon _is_: a name, an SVG, or anything the app passes.
- **Tokens:** foundation `icon-size.{sm,md,lg}` (16, 20, 24 px) and `button.icon-size.*` aliasing them. CSS variables `--icon-size-*`.
- **Recipe:** Button's `icon` part gets `size` and `foreground` per size and variant. File 07 says web SVG icons should use `currentColor`.
- **Color policy (D4):** success has no green and must carry an icon and text (file 05). So status icons (check, alert, info, error) are needed early.
- Apps today bring their own icons. Nothing in Ghost checks them.

## Requirements from Ghost's rules

| #   | Requirement                                                                                                                                                    | From                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| I1  | Source is SVG files (neutral). Every output is generated.                                                                                                      | D1, abstraction rule        |
| I2  | Works with no framework (plain HTML), any web framework, and React Native.                                                                                     | D1                          |
| I3  | What ships imports no framework or platform package (no `lucide-react`, no `react-native-svg`), not even as a peer.                                            | dependency-cruiser rules    |
| I4  | Monochrome, colored only by `currentColor`. No icon carries a fixed color, so none can be green. Multicolor sets (flags, brand logos, Fluent Color) are out.   | D4                          |
| I5  | Size, and stroke width where it applies, come from tokens, so brands can differ.                                                                               | file 05 (multi-brand)       |
| I6  | License allows redistributing the SVGs on public npm under `@ghost-ds/*`, with a notice.                                                                       | file 10 (public npm)        |
| I7  | Apps ship only the icons they use (per-icon modules for bundlers; an opt-in sprite or CSS for no-build pages).                                                 | common practice             |
| I8  | Accessibility is data: decorative (hidden) vs meaningful (labeled), and which icons mirror in right-to-left layouts.                                           | WCAG 1.1.1, 1.4.1           |
| I9  | The generator is data-driven: a manifest lists the icons, no per-icon code.                                                                                    | AGENTS.md conventions       |
| I10 | Checkable: a lint rejects SVGs with fixed colors, wrong `viewBox`, scripts, `style` or unknown elements, the way the token lint enforces tier and color rules. | how every other layer works |

## Candidate sets

Facts from the npm registry and jsDelivr on 2026-12-09 (firm for version, license and count; downloads are one week and only direction, since most sets have a more popular framework package next to the plain SVG one).

| Set                              | Plain SVG package                                                  | Version | License           | Icons (one style)           | Grid, style                                    | Weights or styles                                     | Weekly downloads (SVG pkg)           |
| -------------------------------- | ------------------------------------------------------------------ | ------- | ----------------- | --------------------------- | ---------------------------------------------- | ----------------------------------------------------- | ------------------------------------ |
| **Lucide**                       | `lucide-static`                                                    | 1.89.0  | ISC (+MIT)        | 2,506                       | 24, stroke 2, round caps, `currentColor`       | one; stroke width is a property                       | 2.5 M                                |
| **Tabler**                       | `@tabler/icons`                                                    | 3.56.0  | MIT               | 5,543 outline, 1,373 filled | 24, stroke 2, round caps, `currentColor`       | outline, filled; stroke width a property              | 6.8 M                                |
| **Phosphor**                     | `@phosphor-icons/core`                                             | 2.1.1   | MIT               | 1,512 × 6                   | 256, filled paths, `currentColor`              | thin, light, regular, bold, fill, duotone             | 3.7 M                                |
| **Material Symbols**             | `@material-symbols/svg-400`                                        | 0.50.0  | Apache-2.0        | 7,892 outlined              | 960 (`0 -960 960 960`), filled paths, no color | outlined, rounded, sharp; weights 100–700 as packages | 0.39 M                               |
| **Iconoir**                      | `iconoir`                                                          | 7.12.2  | MIT               | 1,383                       | 24, stroke 1.5, color on each path             | regular, solid                                        | 0.07 M                               |
| **Remix Icon**                   | `remixicon`                                                        | 4.9.1   | Apache-2.0        | 1,539 line                  | 24, filled paths, `currentColor`               | line, fill                                            | 0.22 M                               |
| **Heroicons**                    | `heroicons`                                                        | 2.2.0   | MIT               | 324                         | 24 outline (stroke 1.5), 24 solid, 20, 16      | outline, solid, mini, micro                           | 0.24 M                               |
| **Fluent System**                | `@fluentui/svg-icons`                                              | 1.1.347 | MIT               | 2,627 (24 regular)          | per-size drawings (16–48), filled paths        | regular, filled                                       | 0.11 M                               |
| Feather                          | `feather-icons`                                                    | 4.29.2  | MIT               | 287                         | 24, stroke 2                                   | one                                                   | (not maintained; Lucide is its fork) |
| Carbon, Octicons, MDI, Bootstrap | `@carbon/icons`, `@primer/octicons`, `@mdi/svg`, `bootstrap-icons` |         | Apache-2.0 or MIT | 2,644 / 367 / 7,447 / 2,078 | each tied to one product's visual language     |                                                       |                                      |

Maintenance of the plain SVG packages (npm publish history, 2026-12-09, firm):

| Package                | Last release | Releases in last 12 months | Major versions                              |
| ---------------------- | ------------ | -------------------------- | ------------------------------------------- |
| `lucide-static`        | 2026-12-08   | 114                        | 1.0 on 2026-03-23 (0.x before)              |
| `@tabler/icons`        | 2026-12-07   | 24                         | 2.0 (2023-01), 3.0 (2024-03)                |
| `@iconify/json`        | 2026-12-07   | 151                        | 2.0 (2021-11)                               |
| `iconoir`              | 2026-11-04   | 4                          | 5.0 (2022-06), 6.0 (2023-01), 7.0 (2023-10) |
| `@phosphor-icons/core` | 2024-03-29   | 0                          | 2.0 (2023-03)                               |

Phosphor's SVG package has had no release in over two years; the React and web packages were not checked. Lucide releases almost every few days (new icons), which means frequent but mostly additive updates; a curated manifest only notices the icons it lists.

Notes from reading one icon (`home`) of each:

- **Stroke sets (Lucide, Tabler, Iconoir, Heroicons outline)** draw with `stroke`. Their weight is one number, so a brand can set it with a token (`stroke-width: var(--icon-stroke-width)`). This fits I5 best. Tabler adds an invisible `<path stroke="none" d="M0 0h24v24H0z"/>` to each icon; a build step should drop it. Iconoir puts `stroke="currentColor"` on each path instead of the root, which still works.
- **Fill sets (Phosphor, Material, Remix, Fluent)** bake the weight into the path. Changing weight means choosing another file at build time (Phosphor ships six), not a token at run time. A brand could still pick a weight, but per brand build, not per CSS variable.
- **Material Symbols** files have no `fill` at all (default black on web, black in React Native too unless the generator adds `fill="currentColor"`), an unusual `viewBox` and 48 px intrinsic size. Usable, but needs normalizing.
- **Lucide** marks 108 icons as derived from Feather under MIT; the rest is ISC. Both notices must ship (I6).
- **Fluent** draws a separate icon per size (better at 16 px, more files and a size-to-file rule).

## Sourcing options

| Option                                  | How                                                                                                                                          | For                                                                                    | Against                                                                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **A. One upstream set**                 | The set's plain SVG package is a `devDependency`. A manifest names the icons Ghost exposes; the build copies, cleans and generates them.     | One consistent look. Upstream does the drawing. Updates are a version bump.            | Ghost's look follows another project's choices. Renames upstream are breaking changes for apps.                              |
| **B. Iconify as aggregator**            | `@iconify/json` (2.2.567, MIT, ~800 MB unpacked, 200+ sets in one JSON format) plus `@iconify/utils`. Apps or Ghost pick icons from any set. | Any set, one data format (`IconifyJSON`: prefix, `icons{name: {body}}`, width/height). | Mixed looks unless restricted. Huge dev install. Licenses differ per set. Mostly solves choice, which Ghost wants to narrow. |
| **C. Own set**                          | Ghost draws its icons (24 grid, stroke rules), SVGs committed in the repo.                                                                   | Full control, a recognizable look per company.                                         | Drawing and maintaining hundreds of icons. Not realistic for one owner now.                                                  |
| **D. Upstream base plus own additions** | A, with a `custom/` folder for icons the base lacks, drawn on the same grid and stroke, run through the same lint.                           | Starts from A, grows where needed, apps see one namespace.                             | Own icons must match the base style; the lint can check grid and stroke, not taste.                                          |

Which ones apps receive:

- **Curated subset** (a manifest of, say, 100–300 names): small package, stable names that Ghost owns (aliases like `status-success` → `circle-check`), every icon visible in the gallery. Apps that need more request it or bring their own.
- **Whole set** (2,500+): no requests needed, but the package, docs and gallery grow by an order of magnitude, and every upstream rename is Ghost's breaking change.
- A middle path: the whole set behind Ghost's names is not needed on day one; a curated manifest can grow, and the format below does not change if it later lists everything.

## Delivery to each platform

Ghost generates from the cleaned SVGs. Each format is opt-in for the app.

| Output                                                              | Platform                       | How the app uses it                                                                                                                 | Size, color, stroke from tokens                                                                      | Notes                                                                                                                           |
| ------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Per-icon ESM module** (SVG string)                                | web, any framework             | `import { iconHome } from "@ghost-ds/icons"`; the app puts the string in the DOM (`innerHTML`, `v-html`, a tiny wrapper of its own) | yes: inline SVG inherits `color`, CSS sets `width`, `height`, `stroke-width`                         | Tree-shakable. Framework wrappers stay in the app (I3).                                                                         |
| **Per-icon data module** (`{ viewBox, paths: [{ d, … }], stroke }`) | React Native, canvas, anything | The app maps it to `react-native-svg` (`<Svg color={…}><Path …/></Svg>`) or to its own renderer                                     | yes: `react-native-svg` resolves `currentColor` from the `color` prop of `Svg` (checked in its docs) | Same module can hold both string and data. Ghost ships no `react-native-svg` import (I3).                                       |
| **SVG sprite** (`icons.svg` with `<symbol>`)                        | web, no build                  | `<svg><use href="…/icons.svg#home"/></svg>`                                                                                         | yes, through inheritance into the `<use>` tree                                                       | One HTTP request for all; cross-origin sprites need CORS or same origin.                                                        |
| **CSS classes** (`mask-image` per icon)                             | web, no build, no JS           | `<span class="ghost-icon ghost-icon-home"></span>`                                                                                  | size and color yes (`background-color: currentColor`); stroke no (baked in)                          | Plain HTML friendly, fits the CSS-class approach of recipes. Big file if not subset.                                            |
| JSON (manifest plus data)                                           | tools, docs, agents            | Read by docs, gallery, the usage skill, future Figma or native builds                                                               | n/a                                                                                                  | Same idea as the tokens' JSON output.                                                                                           |
| Icon font                                                           | —                              | —                                                                                                                                   | —                                                                                                    | Rejected: poor accessibility (screen readers, text substitution), no stroke control, blurry hinting. Common consensus (likely). |
| Android vector drawables, iOS assets                                | native, later                  | —                                                                                                                                   | —                                                                                                    | Out of scope until a non-React-Native native target exists (as for tokens in file 04).                                          |

`vector-effect: non-scaling-stroke` (Lucide's "absolute stroke width") keeps a 2 px line at any size on the web. Support in `react-native-svg` was not checked (weak); if needed, the generator can instead scale `stroke-width` by `24 / size`.

## How it fits the layers

- **New package `@ghost-ds/icons`** (`packages/icons`): source SVGs only through the upstream `devDependency` and `custom/`, a manifest (`icons.json`: Ghost name, source, aliases, `mirrorInRtl`, keywords), a lint, a generator writing `build/`, then `vp pack`.
- **Graph:** `icons` would use `tokens` (CSS outputs use `--icon-size-*` and a new `--icon-stroke-width`). Whether `specs` may use `icons` (so a slot can say "a Ghost icon name" and types list the names) is a choice: it puts `icons` before `specs` in the one-way graph. Alternative: the slot keeps `accepts: "icon"` and apps pass whatever they render.
- **Tokens:** add `icon.stroke-width` (foundation token, overridable per brand; both brands use the same value for now) and keep `icon-size.*`. The color stays the part's `foreground` from recipes.
- **Recipes:** none needed. The Button recipe already styles its `icon` part. A generic "icon" recipe (size option `sm`/`md`/`lg`) could make standalone icons consistent; it is small, and then CSS classes and React Native resolvers come from the existing generator.
- **Behaviors:** none. Icons have no state.
- **Gallery and docs:** a generated icon grid (every icon at each size, each brand and mode), generated docs page with search, names and aliases. Visual baselines catch upstream drawing changes on a version bump.
- **Usage skill:** a generated reference listing names and how to render on web and React Native, so apps' agents stop inventing icon names.
- **Spinner:** Button's `spinner` part is not an icon (it animates). Keep it out of the icon set; its look stays in recipes.

## Licensing

- Lucide: ISC for most icons, MIT (Feather, Cole Bemis) for 108 listed ones. Ship both notices in the package (`LICENSE` or `NOTICE`), keep the `@license` comment out of every icon but put attribution in the package.
- Tabler, Phosphor, Iconoir, Heroicons: MIT, one notice.
- Material Symbols, Remix: Apache-2.0, notice plus a statement of changes if the SVGs are modified (the cleaning step modifies them).
- Mixing sets mixes notices; option B makes this per icon.

## Recommendation (before the decisions)

1. **Option D with Lucide as the base.** Reasons: stroke-based on a 24 grid with `currentColor` on the root, so stroke width and size are tokens (I4, I5) with no file per weight; ISC/MIT; the largest actively maintained stroke set besides Tabler, with a consistent, neutral look that brands can tune by stroke. Tabler is the runner-up (twice the icons, filled variants, MIT), at the cost of a busier style and the extra path to clean. Phosphor is the pick only if several weights (thin to bold, duotone) matter more than run-time stroke tokens.
2. **Curated manifest with Ghost-owned names**, starting from what the specs need (status icons for D4, chevrons, close, menu, search, plus common actions), growing by request. Aliases decouple apps from upstream renames.
3. **Outputs:** per-icon ESM modules carrying both the SVG string and path data (web and React Native), a sprite, CSS mask classes, JSON. No framework wrappers. (Decided: ESM modules and JSON first.)
4. **A lint** like the token lint: only `currentColor` or `none` colors, `viewBox="0 0 24 24"`, allowed elements and attributes, no `style`, `script`, `id` clashes or raster data.
5. **Tokens first:** `icon.stroke-width` next to `icon-size`.

## Decisions (2026-12-09)

| #   | Question        | Decision                                                                                                                                            |
| --- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Base set        | **Lucide** (`lucide-static` as a `devDependency`). Tabler and Phosphor were weighed; Phosphor's SVG package has had no release since 2024-03.       |
| 2   | Scope           | **Curated subset** with Ghost-owned names and aliases, grown by request.                                                                            |
| 3   | Own icons       | **Yes:** a `custom/` folder on the same 24 grid and stroke, through the same lint (option D). Filled "selected" icons, if needed, are drawn there.  |
| 4   | Filled variant  | Not from upstream (Lucide has none). Covered by decision 3 when a component needs it.                                                               |
| 5   | Stroke width    | **Foundation token, overridable per brand:** `icon.stroke-width` (both brands use the same value for now).                                          |
| 6   | Spec slots      | **Open:** slots keep `accepts: "icon"`; specs don't list icon names. `icons` uses only `tokens` in the graph.                                       |
| 7   | Day-one outputs | **Per-icon ESM modules** (SVG string plus path data for React Native) and **JSON**. Sprite and CSS mask classes are left for later, if an app asks. |

Recorded as D6 in file 04.

## Sources

- npm registry (`registry.npmjs.org/<pkg>/latest`) and downloads API, 2026-12-09: versions, licenses, sizes, weekly downloads.
- jsDelivr package listings and files, 2026-12-09: icon counts and sample `home` SVGs of each set; Lucide `LICENSE` (ISC plus Feather MIT list).
- `react-native-svg` usage docs (through Context7): `color` on `Svg` sets `currentColor` for children.
- Not checked: `react-native-svg` support for `vector-effect`; each set's contribution and release policy (how often names change); Iconify license metadata per set.
