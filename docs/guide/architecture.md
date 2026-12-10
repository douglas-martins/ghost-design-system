# Architecture

Ghost keeps every source **platform-neutral** and generates platform outputs from it. Nothing in Ghost is written for one framework.

| Layer     | Source (neutral)                                        | Generated                                         | Checked by                                                             |
| --------- | ------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------- |
| Tokens    | DTCG 2025.10 JSON, brands × modes                       | CSS variables, web and React Native objects, JSON | Tier, naming and color-policy lint; contrast of color pairs            |
| Specs     | JSON contract per component                             | TypeScript types, docs                            | Schema plus rules GS-01 to GS-10                                       |
| Recipes   | Token rules per part, option and state                  | CSS classes, React Native style resolvers         | Rules RC-01 to RC-14; browser CSS = React Native for every combination |
| Behaviors | State regions, abstract inputs, emit guards, invariants | DOM-free runtime and typed modules                | Rules BV-01 to BV-10; exhaustive invariants; real Chrome comparison    |

Rules RC-10 to RC-14 are the accessibility checks: contrast, focus ring and target size for every option and state. Browser tests add axe and keyboard use of the rendered components. See [Accessibility](/guide/accessibility).

## Tiers

- **Full:** Ghost owns the look (recipe) and behavior on every platform. Example: Button.
- **Spec-only:** Ghost owns the contract and behavior rules; positioning, portals and focus trapping are platform code. Example: Dialog.
- Out of scope: components that depend on one platform or library (data grids, date pickers, rich text, charts).

## Color policy

Ghost never uses green or any variant of it (hue 70°–195°, teal and cyan included). Success uses each brand's primary color. The token lint enforces it.
