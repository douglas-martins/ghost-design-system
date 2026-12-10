// A recipe as the native runtime reads it: rules sorted weakest first, with token paths. Shared by
// the generator and the accessibility checks, so what is checked is what apps get.
import { isTokenRef, refPath } from "./props.mjs";
import { sortRules } from "./order.mjs";

export function compileRecipe(recipe, spec) {
  const states = new Map(spec.states?.map((s) => [s.name, s]));
  // Options without a default are undefined here, which JSON leaves out.
  const defaults = Object.fromEntries(
    Object.entries(spec.options ?? {}).map(([k, o]) => [k, o.default]),
  );
  const propStates = Object.fromEntries(
    [...states.values()]
      .filter((s) => s.trigger === "prop")
      .map((s) => [s.name, "is" + s.name.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase())]),
  );
  return {
    defaults,
    propStates,
    interactionStates: [...states.values()]
      .filter((s) => s.trigger === "interaction")
      .map((s) => s.name),
    rules: sortRules(recipe.rules, states).map((r) => ({
      ...(r.when ? { when: r.when } : {}),
      parts: Object.fromEntries(
        Object.entries(r.parts).map(([part, style]) => [
          part,
          Object.fromEntries(
            Object.entries(style).map(([p, v]) => [p, isTokenRef(v) ? refPath(v) : v]),
          ),
        ]),
      ),
    })),
  };
}
