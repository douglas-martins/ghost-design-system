# 13. Accessibility (WCAG) as a quality gate

Compiled 2026-12-09. Question: how should Ghost make sure it meets WCAG? The reference for the pattern is a private product template of the owner's (a single web app). Builds on file 12 (e2e tests, #56). The work is tracked in #58; decisions are at the end.

## Short answer

- **Target WCAG 2.2, level AA.**
- Check at **three levels**: the data (tokens, recipes, specs) at build time, the rendered pages with axe (#56), and by hand for what no tool sees.
- The first level is where a design system differs from an app: a contrast problem in a token reaches every app, in themes no page may ever show.

## The standard

- WCAG 2.2 is the current W3C Recommendation (since October 2023). WCAG 3 is still a draft, so don't target it (likely; secondary sources).
- Level AA is what the template tests and what the specs already cite.
- Criteria that matter most for a component library:

| Criterion                     | Level | Asks for                                                                |
| ----------------------------- | ----- | ----------------------------------------------------------------------- |
| 1.4.1 Use of Color            | A     | Color is never the only signal                                          |
| 1.4.3 Contrast (Minimum)      | AA    | Text 4.5:1, large text 3:1                                              |
| 1.4.11 Non-text Contrast      | AA    | 3:1 for focus indicators and for what identifies a control or its state |
| 2.1.1 Keyboard, 2.1.2 No Trap | A     | Everything works with the keyboard                                      |
| 2.4.7 Focus Visible           | AA    | The focused element can be seen                                         |
| 2.4.11 Focus Not Obscured     | AA    | Sticky content doesn't hide it                                          |
| 2.5.7 Dragging Movements      | AA    | A drag has a single-pointer alternative                                 |
| 2.5.8 Target Size (Minimum)   | AA    | Targets at least 24 by 24 CSS pixels, with exceptions                   |
| 4.1.2 Name, Role, Value       | A     | Assistive technology can identify and operate it                        |

## What the template does

| Practice                                                       | Fits Ghost?                                                           |
| -------------------------------------------------------------- | --------------------------------------------------------------------- |
| axe in the e2e flows, all WCAG A/AA tags plus best-practice    | Yes, already in #56                                                   |
| No axe rule disabled without approval and a comment saying why | Yes, already in #56                                                   |
| ARIA snapshots of each screen a flow ends on                   | Yes, already in #56                                                   |
| Lighthouse in CI, accessibility score must be 100              | Later, with the rest of Lighthouse (file 12). It runs a subset of axe |
| Lint requires generated ids for `id` and `aria-*` references   | No: Ghost ships no markup code. It can be a guideline for apps        |

The template relies on its UI library for component accessibility. Ghost _is_ that library, so it needs the checks below, which the template doesn't have.

## What Ghost has today

| Area                  | State                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Specs                 | Each has role, name, keyboard, ARIA attributes, focus and a `wcag` list                   |
| The `wcag` list       | Printed in the docs. Nothing checks it. Button doesn't list 1.4.3 or 1.4.11               |
| Keyboard              | Button's behavior is compared with a real `<button>` in Chrome                            |
| Contrast              | Reviewed by eye (`visual-review` skill). No automated check                               |
| No color-only meaning | Success uses the primary color, so it must carry an icon and text (file 05). Not enforced |
| Reduced motion        | No animation yet; planned in #29                                                          |

## Measurements (2026-12-09)

### Token contrast

A throwaway script computed 27 pairs (text on backgrounds, status colors, button labels in each state, focus ring, borders) in each brand and mode.

| Result                                          | Ratio        | All four themes |
| ----------------------------------------------- | ------------ | --------------- |
| Text, status text and button labels (4.5:1)     | pass         | yes             |
| Focus ring on canvas, surface and subtle (3:1)  | pass         | yes             |
| `color.border.default` on canvas and surface    | 1.30 to 1.56 | below 3:1       |
| `button.secondary.border` on canvas and surface | 1.74 to 2.28 | below 3:1       |

23 of 27 pass in every theme. The four others are the two borders.

_Correction (2026-12-10): the "pass" rows hold only for the 27 pairs measured here. The full list of pairs, written during the implementation, found three more failures; see Outcomes._

Whether the borders are failures depends on their job. WCAG doesn't require a boundary around a button that its text already identifies, and decorative lines need no contrast. But where a border is the only thing that shows a control exists, as on a text input, it needs 3:1. So today's Button passes, and Text field (#16), Checkbox (#13) and Radio (#14) need a border token that reaches 3:1.

### Rendered pages

From file 12: axe found no contrast failure in an enabled Ghost component. The real failures were in the gallery's captions and the docs theme (fixed in #56).

### Target size

Button heights are 32, 40 and 48 px, all above the 24 px of 2.5.8. The Button spec's native note asks for a 44 by 44 point touch target, which `sm` and `md` don't reach by themselves: apps would need to extend the touch area, and nothing says how.

### Terrazzo's contrast rule

Terrazzo has an `a11y/min-contrast` lint rule that takes foreground and background token pairs. Tried on a copy of the tokens with `@terrazzo/cli` 2.11: a pair that fails only in dark mode **passed**. It checked only the default theme, so it isn't enough for Ghost's brands and modes.

## What automated tools can't do

axe checks what is on the page. It doesn't test focus order or whether a keyboard user can finish a task, whether a label makes sense, or what a screen reader says. It checks text contrast, not focus rings or control borders. Vendors disagree widely on how much automation finds (about 20% to 60% of issues, weak), so a green run is not conformance.

## Proposed design

| Level           | Check                                                                                                                       | Where                |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Tokens (build)  | Semantic pairs listed as data, checked in every brand and mode                                                              | `packages/tokens`    |
| Recipes (build) | For every option and state, each text and icon color against its background, derived from the recipe: no per-component list | `packages/recipes`   |
| Recipes (build) | Every focusable component has a focus-visible ring with 3:1; minimum height at least 24 px                                  | `packages/recipes`   |
| Specs (build)   | Every criterion in `wcag` names how it is verified: a check, or "manual"                                                    | `packages/specs`     |
| Pages (e2e)     | axe, ARIA snapshots (#56); plus hover, focus and pressed with real input, and keyboard flows                                | `docs`               |
| Manual          | A short checklist per component: keyboard, 200% zoom, forced colors, a screen reader (web and mobile)                       | guide page and skill |

- Disabled states are exempt from contrast, so the checks skip them.
- The data-level checks run in milliseconds and cover themes and states no page shows.

## Decisions (2026-12-09)

| #   | Question                                                    | Decision                                                                                  |
| --- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | AA everywhere, or AAA for body text?                        | **AA everywhere.**                                                                        |
| 2   | Native 44 pt touch target: in the data, or a note for apps? | **In the data:** the React Native output carries it. Visual sizes don't change.           |
| 3   | Darken the borders now, or add a form-control border later? | **Add a form-control border token with Text field** (#16). Decorative borders stay light. |
| 4   | Publish an accessibility statement?                         | **Yes, once the checks pass.**                                                            |

## Outcomes (2026-12-10)

Implemented in #58. The user-facing result is the guide page `docs/guide/accessibility.md`, which claims conformance with WCAG 2.2 AA for what Ghost ships. It also depends on the manual checklist, screen readers on web and mobile included, which passed (see Manual check record). #58 merged before the TalkBack row was run; the statement said so until it passed.

### What was built

| Level   | Outcome                                                                                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tokens  | `packages/tokens/contrast.json` lists the pairs; the build checks them in every brand and mode, and every semantic color must be in a pair or exempt with a reason |
| Recipes | RC-10 to RC-14: contrast, focus ring, 24 px size, 44 px touch target, and no spec citing a check that never runs for it (file 07)                                  |
| Specs   | Format 0.2: each `wcag` entry names `checks`, a `manual` step, or both (GS-10, file 06). BV-10 does the same for `keyboard-model` (file 09)                        |
| Pages   | `states.spec.mjs` (axe on hover, focus and pressed with real input) and `keyboard.spec.mjs` (every focusable component, and the three site flows by keyboard)      |
| Manual  | A generated "Manual checks" section on every component page                                                                                                        |

### Contrast failures found

| Pair                                                            | Ratio                          | What was done                                                                        |
| --------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------ |
| `color.status.warning.fg` on `color.bg.subtle`, light           | 4.27 and 4.30 (the two brands) | Fixed: darker (`amber.900`)                                                          |
| `color.fg.on-accent` on `color.status.warning.solid`, light     | 2.15                           | Exempt for now: no component uses the fill. Decided by the first that does (#5, #12) |
| `color.fg.on-accent` on `color.status.success.solid`, nova dark | 4.37                           | Same                                                                                 |

### Disabled focus ring

Disabled buttons stay focusable (`aria-disabled`, not the native `disabled` attribute), but showed no ring: `disabled` cancelled every interaction state, `focus-visible` included. And the 40% opacity of the disabled look would have faded a ring to between 1.5:1 and 2.2:1. Both were fixed: `disabled` cancels only hover and pressed, and the disabled look comes from color tokens per variant instead of opacity (file 07). `button.disabled-opacity` is kept but unused.

### Touch target

The gap in "Target size" above is closed in the data (decision 2): the recipe sets `minTouchTarget`, React Native styles return `hitSlop`, and web CSS extends the clickable area on coarse pointers. Nothing more needs adding for `hitSlop`: the app passes it to its pressable. It can't reach past the parent view.

### Static components (Badge, #5)

A spec role `generic` is never written as a `role` attribute: a bare element already has it, and axe's `aria-roles` rejects it. The gallery and docs renderer follow that. For assistive technology, a badge with a bare count needs context in nearby text or in the host's accessible name, and the exact number belongs in that name even when the display is capped ("99+").

## Manual check record

**Status: complete for Button, pending for Badge.** Every row below passed on 2026-12-13, on Button. The conformance claim in the accessibility statement depends on these checks, so run them again when a change could affect them.

The Button spec's screen reader step expects "busy" to be announced for `aria-busy`. NVDA, VoiceOver and TalkBack all passed it.

| Check                                     | Date       | Browser / device   | Screen reader             | Result  |
| ----------------------------------------- | ---------- | ------------------ | ------------------------- | ------- |
| Keyboard                                  | 2026-12-13 | Chrome, Windows 11 | —                         | Pass    |
| 200% zoom (web)                           | 2026-12-13 | Chrome, Windows 11 | —                         | Pass    |
| Forced colors (web)                       | 2026-12-13 | Chrome, Windows 11 | —                         | Pass    |
| Screen reader, web (NVDA or VoiceOver)    | 2026-12-13 | Chrome, Windows 11 | NVDA                      | Pass    |
| Screen reader, iOS (VoiceOver)            | 2026-12-13 | iPhone 15, Comet   | VoiceOver                 | Pass    |
| Screen reader, Android (TalkBack)         | 2026-12-13 | Galaxy S26 Ultra   | TalkBack                  | Pass    |
| Button, 4.1.2: name, role, disabled, busy | 2026-12-13 | Chrome, Windows 11 | NVDA                      | Pass    |
| Badge, keyboard (Tab skips it)            | —          | —                  | —                         | Pending |
| Badge, 200% zoom (web)                    | —          | —                  | —                         | Pending |
| Badge, forced colors (web)                | —          | —                  | —                         | Pending |
| Badge, screen reader (web, iOS, Android)  | —          | —                  | NVDA, VoiceOver, TalkBack | Pending |

## Not checked

- React Native accessibility on devices: the phone check used the web demo in a browser.
- Reflow on narrow screens by hand.
- Legal requirements in any country.
- Whether a later Terrazzo version lints every permutation.

## Sources

- [W3C: Understanding 1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Terrazzo linting docs (through Context7), plus the trial above.
- [axe-core](https://github.com/dequelabs/axe-core) and [an analysis of its coverage](https://www.accessibility.works/blog/automated-wcag-testing-tools-accessibility-compliance/) (secondary).
