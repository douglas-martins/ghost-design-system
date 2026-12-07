// The Ghost input vocabulary: the only inputs a behavior may react to.
// Inputs are abstract. Each platform binds its own events to them (`web`, `native`).
// Payload values are finite lists so the model test can try every input.
// `part` (optional on press inputs) is filled from the spec anatomy; absent means the root.

export const INPUTS = {
  POINTER_ENTER: {
    payload: { pointer: ["mouse", "pen"] },
    web: "pointerenter (mouse or pen; touch does not hover)",
    native: "Pressable onHoverIn (pointer devices only)",
  },
  POINTER_LEAVE: { payload: {}, web: "pointerleave", native: "Pressable onHoverOut" },
  PRESS_START: {
    payload: { pointer: ["mouse", "touch", "pen"], part: "anatomy" },
    web: "pointerdown with the primary button",
    native: "Pressable onPressIn",
  },
  PRESS_END: {
    payload: { inside: [true, false], part: "anatomy" },
    web: "pointerup anywhere; inside is true when released over the part where the press started",
    native: "Pressable onPressOut; inside is true when onPress follows",
  },
  PRESS_CANCEL: {
    payload: {},
    web: "pointercancel",
    native: "responder terminated (scroll took over)",
  },
  KEY_DOWN: {
    payload: { key: ["Enter", "Space", "Escape", "Tab", "Other"] },
    web: 'keydown (Space is " ")',
    native: "hardware keyboard key down (platform code; not available everywhere)",
  },
  KEY_UP: {
    payload: { key: ["Enter", "Space", "Escape", "Tab", "Other"] },
    web: "keyup",
    native: "hardware keyboard key up (platform code)",
  },
  FOCUS: {
    payload: { modality: ["keyboard", "pointer", "programmatic"] },
    web: "focus; modality is the last input type seen before it",
    native: "onFocus (keyboard and TV focus); modality keyboard",
  },
  BLUR: { payload: {}, web: "blur", native: "onBlur" },
};

/** Every concrete input (type plus payload) a component can receive, for exhaustive tests. */
export function allInputs(anatomyParts = []) {
  const out = [];
  for (const [type, def] of Object.entries(INPUTS)) {
    let combos = [{}];
    for (const [key, values] of Object.entries(def.payload)) {
      const list = values === "anatomy" ? [undefined, ...anatomyParts] : values;
      combos = combos.flatMap((c) => list.map((v) => (v === undefined ? c : { ...c, [key]: v })));
    }
    out.push(...combos.map((c) => ({ type, ...c })));
  }
  return out;
}
