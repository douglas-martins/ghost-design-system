// Exhaustive model test. For every behavior: every reachable state × every option combination × every
// possible input (all payload values, every anatomy part). Each step is checked against the behavior's
// invariants, which cover the spec's rules. Options may change at any moment, so reachability is
// computed across all option combinations. Also proves the runtime touches no DOM global.
import { join } from "node:path";
import { allInputs } from "../scripts/inputs.mjs";
import {
  BEHAVIORS,
  behaviorFiles,
  readJson,
  specFor,
  optionCombos,
  defaultsOf,
} from "../scripts/spec.mjs";

// Probe: any read of a DOM global during the test is a failure (React Native has none).
const touched = new Set();
for (const g of [
  "document",
  "window",
  "HTMLElement",
  "Element",
  "Node",
  "getComputedStyle",
  "requestAnimationFrame",
  "MutationObserver",
]) {
  if (!(g in globalThis))
    Object.defineProperty(globalThis, g, {
      configurable: true,
      get: () => (touched.add(g), undefined),
    });
}
const { transition, initialState, conditionHolds } = await import("../scripts/runtime.ts");

const key = (s) => JSON.stringify(s);
let failures = 0;
let total = 0;

for (const file of behaviorFiles()) {
  const src = readJson(join(BEHAVIORS, file));
  const spec = specFor(src.component);
  const b = {
    component: src.component,
    defaults: defaultsOf(spec),
    regions: src.regions,
    emits: src.emits,
    exposes: src.exposes,
  };
  const combos = optionCombos(spec);
  const inputs = allInputs((spec.anatomy ?? []).map((p) => p.name));

  // Reachable states across all inputs and option combinations.
  const start = initialState(b);
  const seen = new Map([[key(start), start]]);
  const queue = [start];
  while (queue.length) {
    const s = queue.shift();
    for (const o of combos)
      for (const i of inputs) {
        const n = transition(b, s, i, o).state;
        if (!seen.has(key(n))) {
          seen.set(key(n), n);
          queue.push(n);
        }
      }
  }

  // Every region state must be reachable; every transition must be taken at least once.
  const errs = [];
  for (const [r, reg] of Object.entries(b.regions))
    for (const st of Object.keys(reg.states))
      if (![...seen.values()].some((s) => s[r] === st)) errs.push(`unreachable state ${r}.${st}`);
  const taken = new Set();

  let checks = 0;
  for (const s of seen.values())
    for (const o of combos)
      for (const i of inputs) {
        const opts = { ...b.defaults, ...o };
        const frozen = JSON.stringify(s);
        const { state: n, emits } = transition(b, s, i, o);
        if (JSON.stringify(s) !== frozen) errs.push("transition mutated its input state");
        for (const [r, reg] of Object.entries(b.regions)) {
          const list = reg.states[s[r]]?.on?.[i.type] ?? [];
          const idx = list.findIndex((t) => conditionHolds(t.when, s, opts, i));
          if (idx >= 0) taken.add(`${r}.${s[r]}.${i.type}[${idx}]`);
        }
        for (const inv of src.invariants) {
          if (inv.on && inv.on !== i.type) continue;
          if (!conditionHolds(inv.when, s, opts, i)) continue;
          checks++;
          const out = inv.never ?? inv.always;
          let hit = true;
          if (out.emit) hit &&= emits.some((e) => e.name === out.emit);
          // enter = moves into the state from a different one
          if (out.enter)
            hit &&= Object.entries(out.enter).every(([r, st]) => n[r] === st && s[r] !== st);
          if (inv.never ? hit : !hit) {
            if (errs.length < 15)
              errs.push(
                `${inv.covers}: ${inv.never ? "never" : "always"} ${JSON.stringify(out)} broken: state ${frozen} input ${JSON.stringify(i)} options ${JSON.stringify(o)} -> ${JSON.stringify(n)} emits ${JSON.stringify(emits)}`,
              );
            else if (errs.length === 15) errs.push("…more");
          }
        }
      }
  for (const [r, reg] of Object.entries(b.regions))
    for (const [st, def] of Object.entries(reg.states))
      for (const [t, list] of Object.entries(def.on ?? {}))
        list.forEach((_, idx) => {
          if (!taken.has(`${r}.${st}.${t}[${idx}]`))
            errs.push(`transition ${r}.${st} on ${t}[${idx}] never runs`);
        });

  total += checks;
  failures += errs.length;
  console.log(
    `${errs.length ? "FAIL" : "ok  "} ${src.component}: ${seen.size} states × ${combos.length} option sets × ${inputs.length} inputs, ${checks} invariant checks`,
  );
  errs.forEach((e) => console.log("     " + e));
}

if (touched.size) {
  failures++;
  console.log(`FAIL runtime read DOM globals: ${[...touched].join(", ")}`);
}
console.log(
  failures
    ? `\n${failures} failure(s)`
    : `\nAll ${total} invariant checks passed, no DOM globals read`,
);
process.exit(failures ? 1 : 0);
