# 06. Component spec format

Step 2 from file 04. Done 2026-12-07.

Spike code: [`packages/specs/`](../../packages/specs/). Run `pnpm install && pnpm build` there.

## What a spec is

One JSON file per component, `components/<name>.spec.json`, validated by [`schema/component.schema.json`](../../packages/specs/schema/component.schema.json) (JSON Schema 2020-12) and by Ghost rules in [`scripts/validate.mjs`](../../packages/specs/scripts/validate.mjs).

A spec is the **contract**: what the component is, its options, parts, states, accessibility and behavior. It contains no styling and no code. How it looks goes in the component's **recipe** (step 3), which maps options and states to tokens.

## Where the format comes from

| Idea                                                                                           | Taken from                         | Why                                                                    |
| ---------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------- |
| Options as a map; variants are ordinary enum options with `values`; booleans named `is`/`has`  | Spectrum Design Data (1.0.0-draft) | One concept instead of separate props and variants                     |
| Anatomy parts with `presentWhen`, `contains` (one parent each) and `component`                 | Spectrum Design Data               | Describes structure without DOM terms                                  |
| State names, triggers (`interaction` or `prop`) and precedences hover 50, focus 60, pressed 70 | Spectrum Design Data state model   | Gives the recipe a defined rule for which state wins                   |
| Accessibility as role, keyboard list and ARIA attributes                                       | grimorio, extended                 | Simple to read; Ghost adds conditions, focus rules and WCAG references |
| Events separate from options                                                                   | grimorio                           | Matches how every framework separates props from callbacks             |
| Separate file for style bindings                                                               | Spectrum (relationship files)      | Keeps the contract stable while visuals change                         |

Not adopted: Spectrum's per-binding UUIDs and relationship objects (too heavy for one owner), grimorio's flat `part.property:state[variant=value]` string keys (needs a custom parser and gets ambiguous when conditions combine).

## Fields

| Field                                      | Required | Content                                                                                                 |
| ------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------- |
| `name`, `displayName`, `description`       | yes      | `name` is kebab-case and matches the file name                                                          |
| `category`                                 | yes      | actions, containers, feedback, inputs, navigation, overlays, status, typography                         |
| `tier`                                     | yes      | `full` or `spec-only` (the component test in file 04)                                                   |
| `specVersion`, `status`                    | yes      | `"0.2"`; draft, stable or deprecated                                                                    |
| `options`                                  | no       | camelCase name → `type` (enum, boolean, string, number), `values`, `default`, `required`, `description` |
| `slots`                                    | no       | Content the user provides: `accepts` text, icon, content or a named component                           |
| `anatomy`                                  | yes      | Parts: `required`, `slot`, `component`, `contains`, `presentWhen`                                       |
| `states`                                   | no       | `name`, `trigger`, `precedence`, `description`                                                          |
| `accessibility`                            | yes      | `role` (or a conditional list), `accessibleName`, `keyboard`, `attributes`, `focus`, `wcag`             |
| `behavior`                                 | no       | `events` (with typed payload) and numbered `rules` every implementation must follow                     |
| `guidelines`, `platformNotes`, `lifecycle` | no       | Do/don't, where web and native must differ (notes only), version history                                |

Each `wcag` entry has `criterion`, `level`, `title` and how it is verified: `checks` (`contrast`, `focus-ring`, `target-size`, `keyboard-model`, `keyboard-flow`, `axe`), `manual` (what a person must do), or both. Added in 0.2 (file 13).

A **condition** (`presentWhen`, `when`) is `{ "options": {…}, "states": […] }`, and all of it must hold.

## Ghost rules beyond the schema

| Rule  | Checks                                                                                                                                                                       |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GS-01 | File name is `<name>.spec.json`                                                                                                                                              |
| GS-02 | Boolean options start with `is` or `has`                                                                                                                                     |
| GS-03 | Every optional option has a default, and the default is valid                                                                                                                |
| GS-04 | Conditions name real options, valid values and declared states                                                                                                               |
| GS-05 | Part names are unique, `contains` names real parts, one parent per part, no part inside itself, a conditional part is not required                                           |
| GS-06 | Every slot is rendered by a part                                                                                                                                             |
| GS-07 | Standard state names keep their standard trigger and precedence; custom states have a description; each prop state has a matching boolean option (`disabled` → `isDisabled`) |
| GS-08 | A role list has exactly one default; a focus trap says where focus returns                                                                                                   |
| GS-09 | Behavior rule ids are unique and share one prefix                                                                                                                            |
| GS-10 | Every `wcag` entry says how it is verified (`checks`, `manual` or both), and each check can verify that criterion                                                            |

Tested: both sample specs pass. A broken copy with 9 planted errors (one or more per rule, plus a schema error) reported all 9 and no false errors after one fix to the validator.

## Components without behavior

A full-tier component with no interaction (a badge, a divider) has no `<name>.behavior.json`. Its spec sets `accessibility.keyboard` to `[]`, declares no interaction-triggered state, behavior rule or behavior event, and does not say `focusable: true`. The schema and GS-01 to GS-10 are unchanged: a static spec is an ordinary spec that leaves those parts empty. Rule BV-11 (file 09) fails the behaviors build when a spec declares any of them without a behavior file.

### Badge, the first static component (#5)

[`badge.spec.json`](../../packages/specs/components/badge.spec.json) is the first static full-tier component, with no behavior file.

- **`tone`** is the name of the color-intent option, to be reused by Tag, Avatar and Alert. Values: `neutral` (default), `primary`, `danger`, `warning`, `info`. `primary` doubles as success; there is no `success` tone (color policy: no green). Sizes are `sm` and `md`.
- **Role** is `generic`. That role takes no accessible name: the label text is the element's content, read as text, and the spec says so. It is never focusable and has no live region: the app puts the meaning in nearby text or in the host's accessible name (file 13). Count overflow ("99+") belongs to the app.
- **Look** is soft only: tinted background, strong text, no border. A strong or solid emphasis can be added later as a new option value without breaking anything.
- **Open points.** In `ghost`, `accent` and `status.info` are nearly the same blue, so the tones `primary` and `info` look alike (GitHub issue #79). The specs package's generated docs print empty `States` and `Behavior` headings and an empty keyboard table for a static component (not yet filed).

## Samples

- [`button.spec.json`](../../packages/specs/components/button.spec.json): tier `full`. Options variant (primary, secondary, danger, the same names as the Button tokens), size, iconPosition, isDisabled, isPending, isFullWidth. Five parts, five states, rules BTN-01 to 03.
- [`dialog.spec.json`](../../packages/specs/components/dialog.spec.json): tier `spec-only`. Conditional role (`alertdialog` when kind is alert), focus trap and return, Escape only when dismissable, rules DLG-01 to 04. Proves the format handles a component whose focus and positioning code stays per platform.

## Generated outputs

`pnpm build` validates, then writes per component:

- `dist/types/<name>.ts`: option types, events, slot and state names. They pass `tsc --strict`. Any framework adapter or app can import them.
- `dist/docs/<name>.md`: a docs page with options, slots, anatomy, states, accessibility, keyboard and WCAG tables, manual checks, behavior rules and guidelines.

## Gaps found

- **Option constraints.** Dialog needs "an alert is never dismissable". Today that is behavior rule DLG-04 in prose. Spectrum has an option `constraints` list (when/require). Add it to the schema when a second component needs one.
- **Spec and tokens are not cross-checked yet.** Button's variant values match the `button.*` token groups by convention only. The recipe (step 3) is where that link becomes checked.
- **Native accessibility mapping** (ARIA role to React Native role) is assumed to be direct and is not verified.
- **The format is still 0.x** and will change. Bump `specVersion` with any breaking change.

## Suggested next step

Step 3 from file 04: the recipe format. Button recipe maps options and states to tokens, generates CSS classes and React Native styles, and both are compared visually.
