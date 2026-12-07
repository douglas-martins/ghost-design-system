// End-to-end without a DOM, as a React Native app would run it: Pressable callbacks → behavior inputs →
// interaction states → recipe native styles from tokens. Checks that the pieces from steps 1, 3 and 4 fit.
import { createButtonBehavior } from "@ghost-ds/behaviors/button";
import { buttonStyles } from "@ghost-ds/recipes/native/button";
const { ghost } = await import("@ghost-ds/tokens/native/ghost");

const tokens = ghost.light;
const pressed = [];
const b = createButtonBehavior((e) => pressed.push(e.name));
const bg = (options = {}) =>
  buttonStyles(tokens, options, b.interactionStates()).container.backgroundColor;

const checks = [];
const expect = (label, got, want) => checks.push([label, got === want, got, want]);

const idle = bg();
b.send({ type: "PRESS_START", pointer: "touch" }); // onPressIn
expect("onPressIn shows pressed", b.interactionStates().join(), "pressed");
expect("pressed background is the bg-active token", bg(), tokens.button.primary["bg-active"]);
b.send({ type: "PRESS_END", inside: true }); // onPressOut followed by onPress
expect("release inside emits press", pressed.join(), "press");
expect("back to idle background", bg(), idle);
b.send({ type: "PRESS_START", pointer: "touch" });
expect("still pressed in the machine", b.interactionStates().join(), "pressed");
expect(
  "disabled cancels the pressed look (plain bg token)",
  bg({ isDisabled: true }),
  tokens.button.primary.bg,
);
b.send({ type: "PRESS_END", inside: true }, { isDisabled: true });
expect("no press while disabled", pressed.length, 1);

let failed = 0;
for (const [label, ok, got, want] of checks) {
  if (!ok) failed++;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : ` (got ${JSON.stringify(got)}, want ${JSON.stringify(want)})`}`,
  );
}
process.exit(failed ? 1 : 0);
