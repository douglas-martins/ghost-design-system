# @ghost-ds/behaviors

Ghost component behaviors as data, run by a tiny TypeScript runtime with no DOM and no framework, on web and React Native.

```ts
import { createButtonBehavior } from "@ghost-ds/behaviors/button";

const behavior = createButtonBehavior((event) => {
  if (event.name === "press") save();
});
behavior.send({ type: "PRESS_START", pointer: "touch" }, { isDisabled: false });
behavior.interactionStates(); // ["pressed"], for the recipe's style resolver
```

Each component's inputs, states and events are documented in `docs/<name>.behavior.md`. A component with no interaction has no behavior file. `docs/static.json` lists those components; it is read by Ghost's own docs build, not a contract for apps. Sources: `behaviors/<name>.behavior.json`, `schema/behavior.schema.json`.

## Develop

```sh
vp run build   # rules BV-01 to BV-11, TypeScript and docs into build/, vp pack into dist/
vp run test    # exhaustive invariants (no DOM globals), behavior → recipe → tokens, Button vs real Chrome
vp run zag     # the recorded Zag.js no-DOM experiment (not part of the build)
```

Decision and format: `docs/research/09-behavior-format.md`.
