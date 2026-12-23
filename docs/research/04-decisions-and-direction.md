# 04. Decisions and direction

Recorded 2026-12-07, after research rounds 1 and 2. Supersedes the spikes proposed in file 03.

## Decisions (from the user)

- **D1. Reach.** Ghost must work with any frontend framework, or none, on web and mobile. Push abstraction as far as it goes so everything can be reused in any project.
- **D2. Audience.** The user's own apps first. Possibly the user's own companies later. No public consumers.
- **D3. Component rule.** Components can be created in this project, but a component that breaks the abstract approach is not built here.
- **D4. No green (2026-12-07).** Ghost never uses green or any variant (hue 70°–195°, teal and cyan included). Success uses each brand's primary color. Details and enforcement: file 05, "Color policy".
- **D5. Behavior as data (2026-12-07).** Behavior lives in neutral `<component>.behavior.json` files with a generated DOM-free TypeScript runtime for web and React Native (option C in file 09). Zag.js is not a Ghost dependency; apps may still use it on the web, outside Ghost. Behavior is optional for a component with no interaction: it has no behavior file (file 09).
- **D6. Icons (2026-12-09).** Icons come from a curated subset of Lucide plus Ghost-drawn icons in `custom/`, in a new `@ghost-ds/icons` package that uses only `tokens`. Stroke width is a foundation token, overridable per brand (both brands use the same value for now). Outputs start with per-icon ESM modules (SVG string and path data for React Native) and JSON; no framework wrappers. Details: file 11.
- **D7. Visual identity (2026-12-23).** Every surface has one tight corner at the bottom end and three round ones (40% of the height on controls); a brand may set 30% to 50%. Details, reasons and open points: file 14, section 9. Not yet applied: new components wait for the format change, and apps adopt it once Ghost ships it.

## What D1 and D3 imply

Research file 02 showed that no rendered-component technology reaches every target: web components fail on native React Native and are awkward under SSR, framework components are tied to one framework, and universal kits assume React. So under D3:

> **Rule of thumb:** a piece belongs in Ghost when its _source_ is platform-neutral data or logic. Generated outputs for a specific platform (CSS, TypeScript, React Native style objects) are fine, because they come from that neutral source.

Framework components (Vue, React, React Native, web components) are out of scope. If needed later, they live in the consuming app or in separate adapter projects that read Ghost's outputs.

## What Ghost contains

| Layer              | Source (neutral)                                                                                               | Generated outputs                                                                                       | Precedent                                                                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tokens             | DTCG JSON                                                                                                      | CSS custom properties, TS/JS objects, JSON, RN-ready objects; later Android/iOS                         | DTCG 2025.10, Style Dictionary v4, Terrazzo                                                                                                                  |
| Component specs    | JSON validated by a schema: anatomy, options, variants, states, slots, accessibility contract, token mapping   | Docs pages, types, input for code generation and AI agents                                              | Adobe Spectrum Design Data (component, anatomy, state formats; anatomy and state are v1.0.0-draft), grimorio spec schema, Nathan Curtis "components as data" |
| Style recipes      | Data mapping each variant and state to tokens                                                                  | CSS classes (any web framework or none), RN style objects                                               | Panda CSS recipes; daisyUI shows CSS-class components with no JS work in any framework or plain HTML (it depends on Tailwind)                                |
| Behavior contracts | Behavior JSON: parallel state regions, abstract inputs, emit guards, invariants for the spec's rules (file 09) | Pure TypeScript runtime and typed module per component (web and React Native), docs with state diagrams | Zag.js tested: machines need the DOM for effects and `connect()` returns web props (file 09)                                                                 |
| Icons and assets   | SVG source                                                                                                     | Per-platform outputs                                                                                    | Common practice                                                                                                                                              |
| Docs and AI access | The data above                                                                                                 | Docs site, `llms.txt`, later an MCP endpoint                                                            | shadcn/ui MCP; few systems do this                                                                                                                           |

## Proposed component test (my proposal, not a decision)

A component is built in Ghost when all three hold:

1. Its look can be fully described with tokens plus recipe data.
2. Its behavior, if it has any, can be described as a contract or state machine without DOM or framework APIs (a component with no interaction needs none).
3. Outputs for web (CSS) and native (style objects) can both be generated from the same source.

Likely tiers:

- **Full (spec, recipe, outputs):** Button, Badge, Tag, Avatar, Surface or Card, Divider, Spinner, Progress, Alert or Banner, text styles, Checkbox, Radio, Switch, text field visuals.
- **Spec only (spec, recipe for the visual surface, behavior contract; no positioning or focus code):** Dialog, Popover, Tooltip, Menu, Select, Combobox, Toast. Positioning, portals and focus trapping are platform-specific.
- **Out:** data grid, date picker, rich text editor, charts. Too tied to a platform or a library.

## Revised next steps

1. **Token architecture and pipeline.** Tiers (base, semantic, component), naming, themes and modes. Spike DTCG → Style Dictionary vs Terrazzo → CSS, TS and RN objects, then pick one tool. _Done 2026-12-07, multi-brand from the start: see file 05._
2. **Spec schema.** Adopt or adapt the Spectrum Design Data component format. Write the Button spec as the first sample. _Done 2026-12-07: see file 06._
3. **Recipe spike.** Button recipe → CSS classes and RN styles. Render both and compare them visually. _Done 2026-12-07: see file 07. Visual review gallery and tests: file 08._
4. **Behavior.** Decide between documented contracts only and a shared machine package. Test whether Zag.js machine cores run in React Native (unverified). _Done 2026-12-07: see file 09. Decided (D5): behavior as data plus a generated DOM-free runtime; Zag is web-only._
5. **Repository setup** after steps 1 to 4 fix the package list. _Done 2026-12-07: see file 10. Public npm (`@ghost-ds`), Vite+, VitePress docs._

Dropped from file 03: the Lit SSR spike and the Zag React/Vue skins spike. Both target framework or web-component code, which D3 excludes.

## Open questions

- ~~Multi-brand theming for future companies: plan the token tiers for it now, or later?~~ Decided: from the start (file 05).
- RN output shape: plain style objects only, or also NativeWind or Unistyles themes?
- Optional outputs such as a Tailwind v4 `@theme` file.
- ~~Distribution: private npm registry, git packages, or a monorepo shared with the apps.~~ Decided: public npm under `@ghost-ds` (file 10).

## New sources (round 3, 3 searches)

- https://raw.githubusercontent.com/chakra-ui/zag/main/README.md
- https://raw.githubusercontent.com/chakra-ui/zag/main/CHANGELOG.md
- https://www.greptile.com/grepository/chakra-ui/zag/docs/framework-integrations
- https://daisyui.com/docs/intro/
- https://daisyui.com/pages/css-library-for-html/
- https://opensource.adobe.com/spectrum-design-data/spec/component-format/
- https://opensource.adobe.com/spectrum-design-data/spec/anatomy-format/
- https://opensource.adobe.com/spectrum-design-data/spec/state-model/
- https://sergioazoc.github.io/grimorio/reference/spec-schema
- https://directededges.github.io/specs/schema
- https://medium.com/@nathanacurtis/components-as-data-2be178777f21
- https://github.com/openui/open-ui/issues/845
