# Spec reference

Full format description: `docs/research/06-component-spec-format.md`.

## Top-level fields

| Field                                      | Required | Notes                                                                           |
| ------------------------------------------ | -------- | ------------------------------------------------------------------------------- |
| `$schema`                                  | no       | `"../schema/component.schema.json"`                                             |
| `name`                                     | yes      | kebab-case, matches the file name                                               |
| `displayName`, `description`               | yes      | Description says what it is for, in one or two sentences                        |
| `category`                                 | yes      | actions, containers, feedback, inputs, navigation, overlays, status, typography |
| `tier`                                     | yes      | `full` or `spec-only`                                                           |
| `specVersion`                              | yes      | `"0.1"`                                                                         |
| `status`                                   | yes      | `draft` until reviewed, then `stable`; `deprecated` with `lifecycle.replacedBy` |
| `options`                                  | no       | map of camelCase name → option                                                  |
| `slots`                                    | no       | content the user provides                                                       |
| `anatomy`                                  | yes      | at least one part; `container` is the outermost                                 |
| `states`                                   | no       |                                                                                 |
| `accessibility`                            | yes      | `role`, `accessibleName`, `keyboard` required                                   |
| `behavior`                                 | no       | `events`, `rules`                                                               |
| `guidelines`, `platformNotes`, `lifecycle` | no       |                                                                                 |

## Conditions

Used by `presentWhen`, role `when`, keyboard `when`, attribute `when`. Everything listed must hold.

```json
{ "options": { "kind": "alert", "isDismissable": true }, "states": ["focus-visible"] }
```

## Standard states

| State           | Trigger     | Precedence | Matching option   |
| --------------- | ----------- | ---------- | ----------------- |
| `hover`         | interaction | 50         |                   |
| `focus-visible` | interaction | 60         |                   |
| `pressed`       | interaction | 70         |                   |
| `disabled`      | prop        |            | `isDisabled`      |
| `pending`       | prop        |            | `isPending`       |
| `selected`      | prop        |            | `isSelected`      |
| `invalid`       | prop        |            | `isInvalid`       |
| `read-only`     | prop        |            | `isReadOnly`      |
| `indeterminate` | prop        |            | `isIndeterminate` |
| `open`          | prop        |            | `isOpen`          |

Precedence follows Spectrum Design Data: when several interaction states apply, the higher number wins for a style property. `disabled` cancels all interaction states.

## Slot `accepts`

`text` (plain string), `icon` (one icon), `content` (anything), `component` (a named Ghost component; set `component`).

## Accessibility checklist

- [ ] `role` from WAI-ARIA. Use a conditional role list when an option changes it (`alertdialog` when `kind` is alert); exactly one entry has no `when`.
- [ ] `accessibleName`: required or not, and every source it can come from.
- [ ] `keyboard`: every key in the WAI-ARIA pattern, with `when` where an option limits it.
- [ ] `attributes`: ARIA states that change with options or states (`aria-disabled`, `aria-busy`, `aria-expanded`, `aria-checked`, `aria-invalid`, `aria-modal`).
- [ ] `focus`: focusable or not; for overlays `trap`, `initial` and `restoreTo`.
- [ ] `wcag`: criteria the component is most at risk of failing, such as 2.1.1 Keyboard (A), 2.4.7 Focus Visible (AA), 2.5.8 Target Size (Minimum) (AA), 4.1.2 Name, Role, Value (A), 1.4.11 Non-text Contrast (AA), 2.1.2 No Keyboard Trap (A), 2.4.3 Focus Order (A).

## Behavior rules

- Id: component prefix plus two digits (`BTN-01`, `DLG-01`). One prefix per spec.
- One testable statement each: what must or must never happen, and when.
- Events are camelCase, named for what happened (`press`, `openChange`, `valueChange`). Typed payload fields: boolean, string or number. Controlled values follow the `openChange` pattern: the component asks, the owner decides.

## Validator rules

| Rule  | Checks                                                                                              |
| ----- | --------------------------------------------------------------------------------------------------- |
| GS-01 | File name is `<name>.spec.json`                                                                     |
| GS-02 | Boolean options start with `is` or `has`                                                            |
| GS-03 | Optional options have a valid default                                                               |
| GS-04 | Conditions name real options, values and states                                                     |
| GS-05 | Parts: unique, real children, one parent, conditional parts not required                            |
| GS-06 | Every slot is rendered by a part                                                                    |
| GS-07 | Standard states keep trigger and precedence; custom states described; prop states have their option |
| GS-08 | Role list has one default; focus trap has `restoreTo`                                               |
| GS-09 | Rule ids unique with one prefix                                                                     |

## Examples

`packages/specs/components/button.spec.json` (full tier) and `dialog.spec.json` (spec-only tier).
