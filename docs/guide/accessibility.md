# Accessibility

## Conformance

**Ghost conforms to WCAG 2.2 level AA.**

Not yet verified by hand: TalkBack on Android, and React Native accessibility on devices.

The claim covers what Ghost ships: the color tokens of its brands in light and dark mode, the CSS and React Native styles generated from its recipes, and the accessibility contract in its component specs, for a component rendered as its spec says. Meeting it takes both the automated checks in [What Ghost guarantees](#what-ghost-guarantees), which Ghost's build and tests run, and the [manual checks](#manual-checks), which only a person can do.

It does not cover:

- **Apps built with Ghost.** Using Ghost does not make an app conform. See [What your app is responsible for](#what-your-app-is-responsible-for).
- **Implementations of spec-only components**, such as [Dialog](/components/dialog). Ghost ships their contract but no styles or markup, so whoever implements one has to verify it.
- **The theme of this documentation site**: its own navigation, search and page layout.

## What Ghost guarantees

Ghost's build or its tests fail when one of these stops being true.

| Guarantee                                                                                                                                  | How it is verified                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| The [color pairs](#colors-you-can-rely-on) reach 4.5:1 for text and 3:1 for the focus ring, in every brand and mode                        | The tokens build computes each pair. Every semantic color must be in a pair or be listed as exempt, with a reason              |
| In every enabled component, text reaches 4.5:1 and icons and spinners 3:1 against their background, in every option, state, brand and mode | The recipes build resolves every combination. A part with no background of its own is checked against every page background    |
| On web, focusable components draw a focus ring that reaches 3:1 against the page backgrounds, including when disabled                      | The recipes build checks its color; browser tests reach each component with Tab and check that an outline appears              |
| Focusable components are at least 24 by 24 CSS pixels                                                                                      | The recipes build, from each component's minimum height and horizontal padding                                                 |
| Focusable components have a touch target of at least 44 by 44 pixels on web, and at least 44 points high on React Native                   | The recipes build requires it. The web CSS applies it on touch screens, and the React Native styles return it as `hitSlop`     |
| A component's behavior responds to its keys as the spec says. Keys left to platform code, such as focus trapping, are marked on its page   | Every state the behavior can reach is tested against the component's keyboard rules                                            |
| Focusable components can be reached and left with Tab and Shift+Tab, in order, and the activation keys their behavior defines work         | Browser tests on every demo and gallery page that renders them                                                                 |
| Rendered components have no violation that [axe](https://github.com/dequelabs/axe-core) detects, at rest, hovered, focused or pressed      | Browser tests with the WCAG 2.0 to 2.2 A and AA rules, in light and dark; hover, focus and press use a real mouse and keyboard |

The page backgrounds are `--color-bg-canvas`, `--color-bg-surface` and `--color-bg-subtle`.

The browser tests run in Chrome, on Ghost's own demos. They do not run on a phone or with a screen reader.

### Disabled components

WCAG exempts inactive components from contrast requirements, so disabled colors are deliberately faint and are not checked.

A disabled Ghost button still takes keyboard focus, so people using a keyboard or a screen reader can find it, and it shows the same focus ring as an enabled one. It does not react to hover or press. In forced colors (Windows contrast themes) on web, it is drawn in the system's `GrayText` color, so it still looks disabled.

## Check names on component pages

Each component page has a table of the WCAG criteria that apply to it, with how each is verified. **Manual only** means no automated check covers it, and the "Manual step" column says what to do instead.

| Check            | What it verifies                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contrast`       | Text, icon and spinner contrast in every option, state, brand and mode                                                                                        |
| `focus-ring`     | The focus ring exists and reaches 3:1, including when disabled                                                                                                |
| `target-size`    | The component is at least 24 by 24 CSS pixels                                                                                                                 |
| `keyboard-model` | The component's behavior responds to its keys as the spec says                                                                                                |
| `keyboard-flow`  | In a real browser, Tab and Shift+Tab reach and leave the focusable component and it shows focus; the activation keys its behavior defines, if any, operate it |
| `axe`            | axe finds no violation in the rendered component                                                                                                              |

## Colors you can rely on

When you use Ghost's color variables in your own UI, these pairs are checked in every brand and mode. Any other combination has no guarantee.

| Foreground                                         | On these backgrounds                                                                                            | Minimum |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------- |
| `--color-fg-default`                               | The page backgrounds, `--color-accent-subtle` and each status background (`--color-status-danger-bg` and so on) | 4.5:1   |
| `--color-fg-muted`                                 | The page backgrounds                                                                                            | 4.5:1   |
| `--color-accent-fg`                                | The page backgrounds and `--color-accent-subtle`                                                                | 4.5:1   |
| `--color-fg-on-accent`                             | `--color-accent-default`, `--color-accent-hover`, `--color-accent-active`                                       | 4.5:1   |
| `--color-fg-on-accent`                             | `--color-status-danger-solid`, `--color-status-danger-solid-hover`                                              | 4.5:1   |
| `--color-status-danger-fg`                         | `--color-status-danger-bg` and the page backgrounds                                                             | 4.5:1   |
| `--color-status-success-fg`                        | `--color-status-success-bg` and the page backgrounds                                                            | 4.5:1   |
| `--color-status-warning-fg`                        | `--color-status-warning-bg` and the page backgrounds                                                            | 4.5:1   |
| `--color-status-info-fg`                           | `--color-status-info-bg` and the page backgrounds                                                               | 4.5:1   |
| `--color-focus-ring` (a focus indicator, not text) | The page backgrounds                                                                                            | 3:1     |

### Colors with no contrast guarantee

- **Disabled colors** (`--color-fg-disabled`, `--color-fg-on-accent-disabled`, `--color-accent-disabled`, `--color-status-danger-solid-disabled`): only for disabled controls.
- **Borders** (`--color-border-default`, `--color-border-strong`): decorative, and below 3:1. Don't make one of them the only thing that shows where a control is, such as the edge of a text input you build.
- **Solid status fills for success, warning and info** (`--color-status-success-solid`, `--color-status-warning-solid`, `--color-status-info-solid`): not covered yet, because no Ghost component uses them. `--color-fg-on-accent` on the warning fill fails 4.5:1 in light mode, and on the success fill in `nova` dark mode.

## What your app is responsible for

- **Accessible names.** Give every control the name its component page asks for: a text label, or `aria-label` when there is no visible text.
- **Markup, ARIA and keyboard.** Use the element and role the page names, set its ARIA attributes (such as `aria-disabled` and `aria-busy`), and handle its keys. A native `<button>` handles Enter and Space itself; a custom renderer sends them to the component's behavior.
- **Not acting on a disabled or pending button.** See [Disabled buttons](#disabled-buttons).
- **Touch targets.** On web, don't clip or reuse what the CSS adds. On React Native, pass `hitSlop`. See [Touch targets](#touch-targets).
- **Focus visuals on React Native.** The generated styles contain no focus ring. Draw one when the `focus-visible` state is on, for example with the color `tokens.color.focus.ring`.
- **Accessibility on React Native.** Set the role, the name and the disabled and busy state on your pressable (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`).
- **Spec-only components.** Implement everything their page lists, including focus trapping and focus return, and run their manual steps.
- **Your own colors and overrides.** The guarantees hold for Ghost's token values and CSS. If you change a token, add a brand or override a style, check the contrast, focus ring and size again.
- **Your layouts.** Ghost's text labels wrap, and a component with text is never wider than its container, but a button that is itself a child of a row still needs your layout to let it shrink. Text must survive 200% zoom and reflow on narrow screens, sticky or floating content must not hide the focused element, and focus order must follow the reading order.
- **Meaning beyond color.** Success uses the brand's primary color, so say it with an icon or text too. The same goes for any other state.

### Disabled buttons

Mark a disabled button with `aria-disabled="true"` and `data-disabled`, not the native `disabled` attribute, which would remove it from the Tab order:

```html
<button class="ghost-button" type="button" data-disabled aria-disabled="true">
  <span class="ghost-button__label">Save</span>
</button>
```

The browser still fires `click` on it, including from Enter and Space, so your code must not act on it. Either let the component's [behavior](/components/button#behavior) decide, which never emits `press` while disabled or pending, or ignore the click. The behavior does not stop the browser's own action, so a `type="submit"` button still needs `preventDefault()` on the click, or it submits its form:

```ts
button.addEventListener("click", (event) => {
  if (button.matches('[aria-disabled="true"], [aria-busy="true"]')) {
    event.preventDefault(); // Also stops a submit button from sending its form.
    return;
  }
  save();
});
```

### Touch targets

Components keep their visual size and still take a finger in a larger area.

**Web.** Nothing to add. On touch screens (`pointer: coarse`), Ghost's CSS puts a transparent `::after` on the component that extends its clickable area to at least 44 by 44 pixels. So:

- don't use that pseudo-element for anything else, or force `position: static` on the component;
- an ancestor with `overflow: hidden` clips the extra area;
- components placed very close together have overlapping areas, so leave space between them.

**React Native.** The styles include `hitSlop`, which extends the height to at least 44 points and adds the same amount on the left and right. Pass it to the pressable, and leave room around it, because a hit slop can't reach past the parent view:

```tsx
<Pressable style={styles.container} hitSlop={styles.hitSlop}>
  {/* icon and label */}
</Pressable>
```

## Manual checks

Automated tools find only part of the problems. Every component page ends its accessibility section with the checks to do by hand, on every implementation:

- **Keyboard**: without a mouse, reach and use every control. The focused one is always visible, and you can always move on or close what you opened.
- **200% zoom** (web): all text and controls stay visible and usable, with nothing cut off or overlapping.
- **Forced colors** (web): with a Windows contrast theme, or forced colors emulated in the browser's developer tools, text, icons, control boundaries and the focus indicator stay visible.
- **Screen reader**, on web (NVDA or VoiceOver) and on mobile (VoiceOver and TalkBack): each part is announced with its name, role and state.
- The steps specific to the component, from its criteria table.

Run them on your app too: they depend on your markup, your layout and the platform.
