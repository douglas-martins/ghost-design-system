# 14. Visual identity, starting with geometry

Compiled 2026-12-23 for #108. Question: which shapes could make Ghost components recognizable without color, on web and React Native, and what does each cost? Today's Button and Badge work, but nothing in their shape says "Ghost". All new components wait for this.

**Status: decided on 2026-12-23** (section 9, and D7 in file 04). Sections 1 to 8 and the recommendation are the input as it stood before the choice.

## Short answer

- **A shape system is a rule that relates shapes, not a radius value.** That is what works in the Apple session, and it transfers without Apple's look.
- **The pill button is becoming the default.** Apple's large controls, Material 3's round buttons, Polaris 2 and Carbon's v12 code all use it. A bigger radius would make Ghost more generic, not less.
- **`corner-shape` reached Safari on 2026-12-14** (27.3). Only stable Firefox lacks it. The high cost of cut corners is now React Native, not the web.
- **Four directions to compare**, three without cuts: Anchored corner, Inset line, Soft shell, Keyed cut. I would try **Anchored corner** first (judgment, reasons at the end).

## 1. The references

Read on 2026-12-23. "Fact" is on the page or in its source; "reading" is my judgment.

### Liked

| Reference                                                                  | Fact                                                                                                                                                                                                                                    | Reading: recognizable by                                                  |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Apple, WWDC25 356](https://developer.apple.com/videos/play/wwdc2025/356/) | Three shape types tied by one rule, concentricity (below)                                                                                                                                                                               | Shapes that nest evenly; capsules                                         |
| [Fluent 2 shapes](https://fluent2.microsoft.design/shapes)                 | Four forms: rectangle, circle, pill, beak. 4px by default, 2px under 32px, 8 and 12px for large. Circles stand for people. No rounding where parts touch or at the screen edge                                                          | Quiet rectangles; the form says what a thing is                           |
| [Polaris border tokens](https://polaris.shopify.com/tokens/border)         | The page is gone (below). Archived values: radius 0, 2, 4, 6, 8, 12, 16, 20, 30px and full; width 0, 0.66, 1, 2, 4px. The [v1 button](https://github.com/Shopify/polaris/tree/main/polaris-react/src/components/Button) uses 8px radius | The scale alone says little. The v1 bevel, a line inside the button, does |
| [Atlassian radius](https://atlassian.design/foundations/radius)            | 2 to 16px by element size, `full` mainly for people. The focus ring's radius is the component's plus 2px                                                                                                                                | A visible ladder from badge to modal                                      |

They share a size ladder: small things get small corners, large things larger ones (firm; Apple derives it, the others list it). Fluent and Atlassian also keep the circle mainly for people (firm).

**Polaris has moved on.** The link redirects to [Shopify's new docs](https://shopify.dev/docs/api/polaris). I read the values in the [2025-01-24 archive](http://web.archive.org/web/20250124085228/https://polaris.shopify.com/tokens/border), and they match the [old source](https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/themes/base/border.ts). [Polaris 2.0](https://shopify.dev/docs/apps/build/app-home/polaris2) has pill-shaped buttons and larger radii in the updated admin. The requester likes today's pill buttons (section 8).

### Apple: what makes it a system

I read the full official transcript (shape part, 3:03 to 6:16), not the video itself.

- **One rule.** Radii and margins align around a shared center, "driven by concentricity".
- **Three types, each defined by where its radius comes from:** fixed (a constant), capsule (half the height), concentric (the parent's radius minus the padding).
- **Density picks the type.** On macOS, mini to medium controls stay rounded rectangles; large and extra-large ones become capsules.
- **A fault you can see.** Corners that look "pinched" or "flared" mean the shape should be concentric.
- **A case for standing alone.** Concentric with a fallback radius, for components used inside and outside a container.
- **One anatomy across devices.** Later in the talk (16:21), platform variation is "an expression of a shared framework", not an exception.
- **Optical correction.** Centered mathematically "when it makes sense" and offset when it doesn't.

| Transferable principle                             | Apple's own look (avoid)                           |
| -------------------------------------------------- | -------------------------------------------------- |
| Derive the inner corner from the outer one         | The device bezel as the source of the curve        |
| Few shape types, each with a job                   | Capsules for bars, buttons, sliders and switches   |
| Size and density choose the shape                  | Liquid Glass and floating glass bars               |
| A named fault that a reviewer can spot             | Continuous corners (`squircle`, iOS `borderCurve`) |
| Hierarchy from layout and grouping, not decoration | Its system colors and bold, left-aligned alerts    |

The split is my judgment. Apple doesn't make it.

### Disliked

| Reference                                                                                                  | Fact                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Codex border tokens](https://doc.wikimedia.org/codex/latest/design-tokens/border.html)                    | Radius: 2px, 0, pill, circle. Width: 1 and 2px, plus 6px for a checked radio. The published CSS gives buttons and cards the same 2px radius and 1px border                                                |
| [Wear OS design language](https://developer.android.com/design/ui/wear/guides/get-started/design-language) | Material 3 Expressive: corners that round and sharpen, morphing lists and button states, "edge-hugging" buttons as an "ownable and iconic" pattern for round watches, variable fonts that move with touch |

They sit at opposite ends: one nearly shapeless, the other changing shape all the time. What they share: **neither page shows shape as a calm ladder tied to size and role**, which the liked four do. Codex uses one value for a button and a card; Wear OS ties shape to expression, motion and one device.

**The requester's reason:** too square. That fits Codex's 2px corners. The Wear OS page describes mostly round shapes, so what looked square there isn't clear.

## 2. Systems recognizable by shape alone

| System                  | Trait                                                                     | Evidence                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Carbon (IBM), v11       | Square corners, label at the start, 16px before it and 64px after         | [Guidance](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines) and [code](https://unpkg.com/@carbon/styles@1.122.0/scss/components/button/_vars.scss) (firm)                                                                              |
| GOV.UK                  | Square button with a solid 2px bottom edge; pressing moves it down by 2px | [Source](https://github.com/alphagov/govuk-frontend/blob/main/packages/govuk-frontend/src/govuk/components/button/_mixin.scss) (firm). [NHS](https://github.com/nhsuk/nhsuk-frontend/tree/main/packages/nhsuk-frontend/src/nhsuk/components/button) uses the same mechanism |
| Duolingo                | Thick bottom edge that sinks when pressed                                 | Third-party teardowns only (likely)                                                                                                                                                                                                                                         |
| Material 3 (Expressive) | Buttons that change corner: full at rest, 8dp pressed, 12dp selected      | [AndroidX tokens](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ButtonSmallTokens.kt) (firm)                                                                                  |
| Shrine (Material 2)     | 45° cuts on most surfaces, echoing its logo. A demo brand, not a product  | [Case study](https://m2.material.io/design/material-studies/shrine.html), read through search excerpts (likely)                                                                                                                                                             |

- Each is known by **one trait on every component**, and the strongest ones are not a radius: an edge, an empty side, a cut, a change (judgment).
- **Carbon is leaving its shape.** Behind its v12 flag the button radius goes from 0 to the maximum ([code](https://unpkg.com/@carbon/styles@1.122.0/scss/components/button/_radius.scss)), and a [v12 issue](https://github.com/carbon-design-system/carbon/issues/23361) centers the content and removes the extra space (firm that it is in the code; not released).
- I found no public system whose signature is one different corner, nor a product system built on cut corners. Few searches, so weak.

## 3. Patterns from outside interfaces, at 24 to 48px high

| Source                           | Pattern                                                                                                                                                                                                                                        | Survives at 24 to 48px? (judgment)                                                 |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Road signs                       | A dark border is set in from the edge, a light one runs to it, and the sign's corners should be concentric with the border's ([MUTCD 2009](http://web.archive.org/web/2023/https://mutcd.fhwa.dot.gov/htm/2009/part2/part2a.htm), 2A.14, firm) | Yes from 32px. Cramped at 24px                                                     |
| Road signs                       | The outline carries meaning: the octagon is only for Stop (same source, 2A.09, firm)                                                                                                                                                           | Yes, with two or three outlines at most                                            |
| Punched cards                    | One diagonal corner cut shows whether a card is the right way round ([Wikipedia](https://en.wikipedia.org/wiki/Punched_card), likely)                                                                                                          | Yes, if the cut grows with height                                                  |
| Print                            | Oxford rule: a thick line next to a thin one ([Dictionary.com](https://www.dictionary.com/browse/oxford-rule), firm)                                                                                                                           | On dividers and cards. Around a 24px badge it fills in                             |
| Architecture                     | Shadow gap: a thin recess where a wall meets the ceiling (trade sites only, likely)                                                                                                                                                            | As a gap between touching parts, yes. Inside one control it reads as an inset line |
| Objects (tags, ledgers, plinths) | One reinforced end, or a heavier base                                                                                                                                                                                                          | A base edge survives best, but GOV.UK and Duolingo already have it                 |
| Typography                       | Ink traps, notches, serif details                                                                                                                                                                                                              | No: one or two pixels at these sizes                                               |

### Measurement (2026-12-23)

A throwaway page drew each trait in black on white, 96px wide, in Chromium 161 at 1× scale. The numbers are the area that differs from today's 8px corners, in square pixels. They show how much outline changes, not how people perceive it.

| Trait                                  | 24px | 32px | 40px | 48px |
| -------------------------------------- | ---- | ---- | ---- | ---- |
| Radius 4 instead of 8                  | 45   | 45   | 45   | 45   |
| Radius 12 instead of 8                 | 68   | 68   | 68   | 68   |
| Pill                                   | 68   | 168  | 289  | 446  |
| One 2px corner, the rest stay 8        | 13   | 13   | 13   | 13   |
| One 2px corner, the rest 40% of height | 35   | 78   | 140  | 211  |
| One 45° cut of 8px, the rest square    | 61   | 61   | 61   | 61   |
| One 45° cut of a quarter of the height | 48   | 61   | 79   | 101  |
| 8px `squircle`                         | 37   | 37   | 37   | 37   |

- **One odd corner next to 8px corners is almost invisible.** It needs the other three clearly round.
- **Traits must grow with height.** A fixed value fades on large buttons.
- `squircle` changes little and leans toward Apple.
- Seen by eye in the same mockup: a cut and an anchored corner read at every size; an inset line is the loudest and is tight at 24px.

## 4. What makes today's Button and Badge generic

Values from `packages/tokens/tokens` and `packages/recipes/recipes` on 2026-12-23. **"Yes" means generic.**

| #   | Question for a reviewer                                                         | Today                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Are all four corners the same?                                                  | Yes, both                                                                                                                                                             |
| 2   | Is the control's radius a common default (4, 6, 8, 12px or full)?               | Yes. Button 8px (ghost) or 12px (nova), Badge full                                                                                                                    |
| 3   | Does the radius stay the same when the size changes?                            | Button, yes: it is 25%, 20% and 17% of its height at `sm`, `md`, `lg` (ghost), so the corners look sharper as it grows. Badge, no: the pill is always half its height |
| 4   | Could the corners of two components have been chosen with no rule between them? | Yes. 8, 12 and full aren't related by padding, size or role                                                                                                           |
| 5   | Is the content centered, with equal space on both sides?                        | Yes, both                                                                                                                                                             |
| 6   | Is a single 1px line or flat fill the only thing that draws the container?      | Yes. Button has a 1px border, Badge a pale fill and no border                                                                                                         |
| 7   | Do variants differ only by color?                                               | Yes. The five Badge tones and three Button variants share one shape                                                                                                   |
| 8   | Do states change only color (plus the focus ring)?                              | Yes. Hover and pressed change fills; secondary and danger have no pressed look                                                                                        |
| 9   | Is the label the same size and weight at every size?                            | Button, yes: 14px, 600. Badge, no: 12 and 14px                                                                                                                        |
| 10  | Without color and text, could it belong to another library?                     | Yes (judgment)                                                                                                                                                        |

One "yes" is fine: equal states or centered text can be right. Question 10 is the one that matters, and 1 to 9 say where to look.

Badge also has no border, so in forced colors its outline disappears and only the text is left. No geometry shows there without one.

## 5. Cost of each trait

### `corner-shape` support

| Browser            | Status on 2026-12-23                                                                                                                                                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chrome, Edge       | Since 139 (August 2025)                                                                                                                                                                               |
| Safari, macOS, iOS | Since [27.3](https://webkit.org/blog/18661/webkit-features-for-safari-27-3/) (2026-12-14). Borders, outlines, shadows and backgrounds follow the shape; one corner at a time and logical corners work |
| Firefox            | Preview builds only. I found no release date                                                                                                                                                          |

Sources: [MDN compatibility data](https://github.com/mdn/browser-compat-data/blob/main/css/properties/corner-shape.json) 8.1.14, [Web Platform Status](https://webstatus.dev/features/corner-shape), [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/corner-shape) ("Limited availability") (firm). This updates the exploration on #108, which had not checked Safari.

**Fallback:** the corner is drawn as a normal rounded corner of the same radius. With the other three square, Firefox shows one round corner: usable, but another identity. `border-shape` (any outline) is Chrome 147+ only and experimental.

### React Native

From the [View style props](https://reactnative.dev/docs/view-style-props) (0.89.1 is the current npm release) and the [react-native-svg](https://github.com/software-mansion/react-native-svg) docs:

- **Radius per corner:** built in, physical (`borderTopLeftRadius`) and logical (`borderStartStartRadius`) (firm).
- **Cut corners:** no style prop. `borderCurve` (iOS only) offers `circular` and `continuous`. The shape must be a drawn path behind the content, resized with the layout (react-native-svg 15 or Skia 2). Ghost can't import either (file 11, I3), so it could only ship path data for apps to draw (firm on the facts).
- **Inset line:** inset `boxShadow` needs the New Architecture and Android 10+. Otherwise it is an extra absolutely placed view that the app renders (firm).

### Traits

| Trait                          | Web                                                                                       | React Native               | Ghost's format                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------- |
| Radius by size or role         | Low                                                                                       | Low                        | Fits. Splitting `button.radius` removes `--button-radius` (breaking) |
| Inner radius = outer − padding | Low as resolved tokens                                                                    | Low                        | Fits as values. A lint could check the subtraction                   |
| Radius per corner              | Low: logical radii everywhere (Safari 15+)                                                | Low                        | New properties; the equivalence test reads only the top-left corner  |
| Uneven padding, start-aligned  | Low                                                                                       | Low                        | Alignment fits; `paddingStart` and `paddingEnd` are new              |
| Inset line                     | Medium: a pseudo-element. As a shadow it disappears in forced colors (seen in the mockup) | Medium to high             | New properties or a new part; new contrast pairs                     |
| Heavier bottom edge            | Medium: also a shadow or a one-sided border                                               | Medium                     | New per-side properties                                              |
| Shape change with state        | Low without animation                                                                     | Low without animation      | Fits; animating it waits for #29                                     |
| One cut corner                 | Medium: Firefox fallback; `clip-path` ruled out                                           | High: a path drawn by apps | New shape property, path output, new equivalence check               |

## 6. Shortlist of traits

| Trait                                                | Keep? (judgment) | Why                                                                          |
| ---------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------- |
| One tight corner, the others round                   | Yes              | Visible at every size, native on both platforms, not found in a known system |
| A thin line inside the edge                          | Yes              | The strongest without color; comes from signage                              |
| Round controls inside rounder, concentric containers | Yes              | Cheapest, and closest to what the liked references do                        |
| One cut corner                                       | Yes              | Strong and has a real precedent; now realistic on web                        |
| Fixed role per outline (circle = people)             | Dropped          | Avatar follows the pattern (section 8)                                       |
| Heavier bottom edge                                  | Reserve          | Survives well, but reads as GOV.UK or Duolingo                               |
| Start-aligned label with an empty end                | Reserve          | Strong, but it is Carbon's, wastes width, and Carbon is leaving it           |
| Shape that morphs when pressed                       | No, as signature | It is Material 3's, and it waits for #29                                     |
| Pill everywhere, `squircle`                          | No               | The new default, and Apple's look                                            |
| Colored stripe on the start side                     | No               | Common in alerts and cards everywhere                                        |

## 7. Candidate directions

Not chosen. The numbers are examples to draw with, not proposed tokens. A to C have no cuts. In all four, the pattern lives in the recipes and shared tokens, and brand files only set the amount. The descriptions include the requester's answers (section 8).

### A. Anchored corner

One corner is always tight and the other three are round. The tight one is where the thing starts: top start, following reading direction.

| Aspect       | How                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Button       | Tight top-start corner, the rest about 40% of the height                                                                                                                                               |
| Badge        | The same corner at small scale; no longer a pill                                                                                                                                                       |
| Card         | The same corner, with larger rounding that is not tied to its height                                                                                                                                   |
| Avatar       | A circle with the tight corner                                                                                                                                                                         |
| Divider      | Nothing at 1px. It can only start with a short thicker segment                                                                                                                                         |
| Size         | The round corners grow with height, up to half of it; the tight one doesn't. They need a value per size, not the 9999px pill token: CSS scales all four down together, so the tight corner turns sharp |
| State        | The outline never changes. Focus follows it; pressed is color                                                                                                                                          |
| Brand amount | How round the three corners are, with a minimum gap from the tight one so the pattern can't vanish. Not which corner                                                                                   |
| Fits today?  | No: needs per-corner radius                                                                                                                                                                            |
| Cost         | Low to medium. Native on both platforms, no fallback. New properties, tokens per size, an equivalence test for four corners and right-to-left                                                          |
| Risks        | Can look like a chat bubble or a leaf. Joined buttons need a rule. Concentric nesting fails at the tight corner, so it needs a floor                                                                   |
| Beyond shape | Color: flat fills. Type: start-aligned headings. Icons: at most one hard corner. Depth: few shadows. Motion: menus and dialogs open from the tight corner                                              |

### B. Inset line

Every filled or outlined surface carries a thin line just inside its edge and concentric with it, like a road sign or an enamel plate.

| Aspect       | How                                                                                                                                                                                |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button       | Primary and danger: a line in the label's color on the fill. Secondary: a double outline                                                                                           |
| Badge        | The line only at `md`, or in place of the fill; both is too tight at 20 to 24px                                                                                                    |
| Card         | A double outline with a small gap                                                                                                                                                  |
| Avatar       | The line sits on the image, so it needs a contrast rule                                                                                                                            |
| Divider      | A double rule, thick and thin. The best divider of the four                                                                                                                        |
| Size         | The gap grows in steps; the line stays 1px, 2px at most                                                                                                                            |
| State        | Hover strengthens the line; pressed joins it to the edge. The width never changes, so nothing moves                                                                                |
| Brand amount | Gap size and corner radius. The line can't be removed                                                                                                                              |
| Fits today?  | No: needs an inner line as properties or a part                                                                                                                                    |
| Cost         | Medium to high. Web pseudo-element; on React Native an extra view the app renders. Button's touch area already uses `::after`                                                      |
| Risks        | With focus there are three outlines, so the ring must stay clearly stronger. Busy in dense screens, can look vintage, tight when text wraps or zooms                               |
| Beyond shape | Color: strong fills, since the line needs contrast. Type: compact and sturdy. Icons: same weight as the line. Depth: lines instead of shadows. Motion: the line moves, not the box |

### C. Soft shell

Things you act on are round and compact; things that hold them are rounder. The container's radius is always the control's radius plus the padding, so every nested corner lines up. The first draft had crisp, small-radius controls, which the requester finds too square.

| Aspect       | How                                                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button       | Round, up to a pill                                                                                                                                                                          |
| Badge        | Rounded like Button                                                                                                                                                                          |
| Card         | Very round, from the sum (the control's radius + the padding)                                                                                                                                |
| Avatar       | The control's rounding. With pill controls that is a plain circle, so what makes it Ghost is open                                                                                            |
| Divider      | Plain line, inset to the content so it never touches the round corner                                                                                                                        |
| Size         | Container corners follow padding; control corners change in two steps at most                                                                                                                |
| State        | No change of shape                                                                                                                                                                           |
| Brand amount | The control radius, within a range that stays round. Container values follow from it                                                                                                         |
| Fits today?  | Yes: token values, plus uneven padding only if wanted                                                                                                                                        |
| Cost         | Lowest. Can be compared in the real gallery                                                                                                                                                  |
| Risks        | **A Button alone stays generic**, more so as a pill. The identity shows only in composition, without the crisp and soft contrast of the first draft, and concentric rules are Apple's idea   |
| Beyond shape | Color: tinted containers, one strong action. Type: contrast between small labels and large headings. Icons: round joins. Depth: layers by fill. Motion: containers move, controls stay still |

### D. Keyed cut

One corner is cut at 45° and the others are square or nearly so, like a punched card's key corner. Always the same corner: top end.

| Aspect       | How                                                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button       | A cut of about a quarter of the height                                                                                                                                                       |
| Badge        | The same proportion, about 5 to 6px: the smallest that reads                                                                                                                                 |
| Card         | A larger cut with a maximum, kept clear of close buttons                                                                                                                                     |
| Avatar       | A square with the cut                                                                                                                                                                        |
| Divider      | One end cut at 45° if it is thick; nothing at 1px                                                                                                                                            |
| Size         | Grows with height, between a minimum and a maximum                                                                                                                                           |
| State        | No change of shape. Focus follows the cut where `corner-shape` works                                                                                                                         |
| Brand amount | Depth of the cut, within a range that never reaches zero                                                                                                                                     |
| Fits today?  | No: needs a corner shape property, and paths on React Native                                                                                                                                 |
| Cost         | Highest. Small on web now; on React Native every app draws and resizes a path                                                                                                                |
| Risks        | Looks like games, science fiction or a price tag. Firefox shows a round corner. Web and native can't be compared by the current test. Hard and technical, far from the four liked references |
| Beyond shape | Color: strong contrast, no gradients. Type: technical, tabular numbers. Icons: 45° angles, less round than Lucide. Depth: flat. Motion: short and straight                                   |

### Side by side

| Direction          | Button alone recognizable? | Fits today | Web    | React Native   | Main doubt                         |
| ------------------ | -------------------------- | ---------- | ------ | -------------- | ---------------------------------- |
| A. Anchored corner | Yes                        | No         | Low    | Low            | Chat bubble                        |
| B. Inset line      | Yes, most                  | No         | Medium | Medium to high | Noise, and the focus ring          |
| C. Soft shell      | No                         | Yes        | Low    | Low            | Close to the common pill           |
| D. Keyed cut       | Yes                        | No         | Medium | High           | Cost, and the science-fiction look |

## 8. Requester's answers (2026-12-23)

Given after reading the summary of this research. They narrow the comparison but don't choose a direction.

| Question                            | Answer                      |
| ----------------------------------- | --------------------------- |
| Which Polaris?                      | Today's, with pill buttons  |
| Why are Codex and Wear OS disliked? | Too square                  |
| Does Avatar take the pattern?       | Yes, it follows the pattern |

What this changes (judgment):

- **A gains.** It is the roundest of the four. Draw it with the three round corners up to a full pill too, not only at 40% of the height.
- **C needs rounder controls.** Its crisp, small-radius controls go against "too square". Compare it with round controls inside round containers, keeping the concentric rule.
- **D loses the most.** Its other corners are square. Keep it in the sheet only as the loud end, or draw it with round corners and one cut.
- **B is open.** The inset line works with any radius, so draw it on a pill.
- **A plain pill is still the common default** (section 2). The liking is for roundness; the pattern has to add what makes it Ghost.
- **Avatar follows the pattern** in every direction, so the "circle = people" role in section 6 is dropped. In C that can still give a circle (open question 6).

## Recommendation

A judgment for the comparison, not a choice:

- **Try A first.** It is the only one that is recognizable on a lone Button, looks the same on web, React Native and Firefox, and needs a small format change. It stays round, as Apple's capsules and today's Polaris buttons are, without using their shapes.
- **Compare it against C,** the cheapest. If C is enough once Card and Avatar exist, no format change is needed. Draw C with round controls. They can combine: C's sum for the round corners, A's tight corner on top.
- **Keep B and D in the sheet** as the loud ends. They show how much identity is too much. Draw B on a pill, and D with both square and round other corners.
- **Judge without color first,** with question 10 above, on Button and Badge alone and then in a card. Look at 24px, focus, forced colors and right-to-left before choosing.

## Open questions

The three about Polaris, the disliked references and Avatar are answered in section 8.

1. In A, is the tight corner at the top start or the bottom end? In the mockup, bottom end looked more like a chat bubble (judgment, one look).
2. May apps on React Native be asked to render an extra view (B) or draw a path (D)?
3. What are the limits per brand? They depend on the direction, and a token lint could enforce them.
4. Badge has no outline in forced colors. Should the chosen direction give it one?
5. Fluent's 4px default is liked, yet small radii are too square elsewhere. How round is enough?
6. In C, what makes an Avatar Ghost if it is a plain circle?

## Not checked

- The Apple video itself: transcript only, so nothing about what it shows on screen.
- [Material 3's shape page](https://m3.material.io/styles/shape/overview-principles) and the Shrine case study need JavaScript. I used AndroidX tokens for the first and search excerpts for the second.
- Duolingo's own guidance: the design site address I tried redirects to a blog index with nothing about buttons.
- The current MUTCD (11th edition, 2023) directly: the site refused the connection. The quotes are from the archived 2009 edition; search excerpts say the border rules remain.
- `corner-shape` in a real Safari or Firefox, and anything on a React Native device.
- The mockup used a system font and only approximates the real components. The gallery comparison replaces it.
- Whether people recognize any of these. No user test.

## 9. Decision (2026-12-23)

The requester compared the directions on one sheet and chose **A3: the anchored corner at the bottom end, the other three at 40% of the height**.

### What was compared

Mockups on the real Button and Badge markup and CSS, one override per direction, with sketches of Card, Avatar and Divider, in both brands, light and dark, without color and right to left. Chromium only; forced colors, Firefox, Safari and React Native were not checked. The images are not kept in the repository.

| Id         | Direction                                        |
| ---------- | ------------------------------------------------ |
| 0          | Today, as the control                            |
| A1, A2     | Tight corner at the top start: 40% and pill      |
| **A3**, A4 | Tight corner at the bottom end: **40%** and pill |
| B          | Inset line on a pill                             |
| C1, C2     | Soft shell: pill and 12px controls               |
| D1, D2     | One 45° cut: square and round                    |

### The shape

| Trait                     | Value                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Tight corner              | Bottom end (logical, so it mirrors), 2px                                               |
| Round corners of controls | 40% of the height: 13, 16 and 19px for Button; 8 and 10px for Badge                    |
| Containers                | One rounding not tied to height, 24px in ghost, plus the tight corner                  |
| Avatar                    | A circle with the tight corner                                                         |
| Divider                   | A plain line                                                                           |
| State and variant         | The outline never changes                                                              |
| Visibility                | A painted or bordered component must show its shape, also in forced colors             |
| Brands                    | Round corners of controls between 30% and 50% of the height; the tight corner is fixed |

### Reasons

- Recognizable on a lone Button and without color; soft shell is not.
- Round, which the requester likes, with a trait that a pill alone lacks.
- Native per-corner radius on web and React Native, with no fallback, unlike a cut.
- Quieter than the inset line, which stacks three rings on focus.

The researcher and the session both leaned to the top start, because the bottom end reads more like a chat bubble. The requester chose the bottom end knowing this.

### Short principles for the rest

Proposed with the decision; exact values belong to follow-up issues.

- **Color:** flat fills, no gradients. Color tells variants apart, never shape.
- **Type:** start-aligned headings and body text.
- **Icons:** soft joins, at most one hard corner.
- **Depth:** separate layers by fill and border before shadow.
- **Motion:** short and calm. Shapes don't morph; a surface may grow from its anchored corner.

### Order

Decided after the review of the guidance (2026-12-23):

- New components wait for per-corner radius in the recipe format. Order: format (#110), Button and Badge restyle (#111), new components.
- Apps adopt the shape once Ghost ships it. The public guide describes it and tells them to wait.

### Still open

- How a brand's 30 to 50% becomes tokens: a value per size, since a percentage is not a dimension.
- Per-corner radius in the recipe vocabulary, and an equivalence test for all four corners.
- Badge visibility: a border or a stronger fill.
- Joined controls, corners nested inside a container's tight corner, and container limits per brand.
