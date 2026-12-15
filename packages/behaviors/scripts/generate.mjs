// Generates, per behavior: a TypeScript module (compiled machine, types, a create function) and a docs page.
// The runtime is plain TypeScript with no DOM or framework, shared by web and React Native.
// Run validate.mjs first.
import { writeFileSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { INPUTS } from "./inputs.mjs";
import {
  BEHAVIORS,
  behaviorFiles,
  readJson,
  specFor,
  defaultsOf,
  specNames,
  isStatic,
} from "./spec.mjs";

const OUT = "build"; // vp pack compiles build/ into dist/
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/docs`, { recursive: true });
copyFileSync(new URL("./runtime.ts", import.meta.url), `${OUT}/runtime.ts`);

const pascal = (s) => s.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());
const lit = (v) => (typeof v === "string" ? `'${v}'` : String(v));
const cond = (c = {}) =>
  [
    ...Object.entries(c.payload ?? {}).map(([k, v]) => `${k}=${v}`),
    ...Object.entries(c.options ?? {}).map(([k, v]) => `${k}=${v}`),
    ...Object.entries(c.in ?? {}).map(([k, v]) => `in ${k}.${v}`),
  ].join(", ");

for (const file of behaviorFiles()) {
  const b = readJson(join(BEHAVIORS, file));
  const spec = specFor(b.component);
  const P = pascal(b.component);
  const compiled = {
    component: b.component,
    defaults: defaultsOf(spec),
    regions: b.regions,
    emits: b.emits,
    exposes: b.exposes,
  };

  // ---------- TypeScript ----------
  const used = [
    ...new Set(
      Object.values(b.regions).flatMap((r) =>
        Object.values(r.states).flatMap((s) => Object.keys(s.on ?? {})),
      ),
    ),
  ];
  const parts = (spec.anatomy ?? []).map((p) => `'${p.name}'`).join(" | ") || "never";
  const inputType = used
    .map((t) => {
      const fields = Object.entries(INPUTS[t].payload).map(([k, v]) =>
        v === "anatomy" ? `${k}?: ${parts}` : `${k}: ${v.map(lit).join(" | ")}`,
      );
      return `  | { type: '${t}'${fields.length ? "; " + fields.join("; ") : ""} }`;
    })
    .join("\n");
  const events = spec.behavior?.events ?? [];
  const emitType = events.length
    ? events
        .map((e) =>
          e.payload
            ? `  | { name: '${e.name}'; payload: { ${Object.entries(e.payload)
                .map(([k, t]) => `${k}: ${t}`)
                .join("; ")} } }`
            : `  | { name: '${e.name}' }`,
        )
        .join("\n")
    : "  never";
  const stateType = Object.entries(b.regions)
    .map(([r, reg]) => `  ${r}: ${Object.keys(reg.states).map(lit).join(" | ")};`)
    .join("\n");
  const ts = `// Generated from ${file} and ${b.component}.spec.json. Do not edit.
import { createBehavior, transition, interactionStates, initialState, type CompiledBehavior } from './runtime.ts';

export const ${b.component}Behavior: CompiledBehavior = ${JSON.stringify(compiled, null, 2)};

/** Abstract inputs ${P} reacts to. Platform code turns DOM or React Native events into these. */
export type ${P}Input =
${inputType};
export type ${P}Emit =
${emitType};
export type ${P}State = {
${stateType}
};

/** Stateful helper: send inputs, read interactionStates() for the recipe, receive emitted events. */
export const create${P}Behavior = (onEmit?: (e: ${P}Emit) => void) => createBehavior(${b.component}Behavior, onEmit as any);
export { transition, interactionStates, initialState };
`;
  writeFileSync(`${OUT}/${b.component}.behavior.ts`, ts);

  // ---------- Docs ----------
  const md = [
    `# ${spec.displayName ?? P} behavior`,
    "",
    `Generated from \`${file}\`. Do not edit.`,
    "",
    b.description ?? "",
    "",
  ];
  for (const [r, reg] of Object.entries(b.regions)) {
    md.push(`## Region \`${r}\``, "", "```mermaid", "stateDiagram-v2", `  [*] --> ${reg.initial}`);
    for (const [s, st] of Object.entries(reg.states))
      for (const [input, list] of Object.entries(st.on ?? {}))
        for (const t of list)
          md.push(
            `  ${s} --> ${t.target ?? s}: ${input}${t.when ? ` [${cond(t.when)}]` : ""}${t.emit ? ` / ${t.emit.name}` : ""}`,
          );
    md.push("```", "", "| From | Input | Condition | To | Emits |", "|---|---|---|---|---|");
    for (const [s, st] of Object.entries(reg.states))
      for (const [input, list] of Object.entries(st.on ?? {}))
        for (const t of list)
          md.push(
            `| ${s} | ${input} | ${cond(t.when) || "(always)"} | ${t.target ?? "(stays)"} | ${t.emit ? t.emit.name + (t.emit.payload ? " " + JSON.stringify(t.emit.payload) : "") : ""} |`,
          );
    md.push("");
  }
  if (Object.keys(b.emits).length) {
    md.push("## Emit guards", "", "| Event | Only when |", "|---|---|");
    for (const [e, g] of Object.entries(b.emits))
      md.push(`| ${e} | ${cond(g.when) || "(always)"} |`);
    md.push("");
  }
  if (Object.keys(b.exposes).length) {
    md.push(
      "## Interaction states for the recipe",
      "",
      "| Spec state | Shown while |",
      "|---|---|",
    );
    for (const [s, where] of Object.entries(b.exposes))
      md.push(
        `| ${s} | ${Object.entries(where)
          .map(([r, v]) => `${r}.${v}`)
          .join(" and ")} |`,
      );
    md.push("");
  }
  md.push("## Spec coverage", "", "| Spec item | How |", "|---|---|");
  for (const inv of b.invariants) {
    const out = inv.never ? "never" : "always";
    const what = (inv.never ?? inv.always).emit
      ? `emits ${(inv.never ?? inv.always).emit}`
      : `enters ${Object.entries((inv.never ?? inv.always).enter)
          .map(([r, s]) => `${r}.${s}`)
          .join(", ")}`;
    md.push(
      `| ${inv.covers} | Tested: ${out} ${what}${inv.on ? ` on ${inv.on}` : ""}${inv.when ? ` when ${cond(inv.when)}` : ""} |`,
    );
  }
  for (const n of b.notModeled ?? []) md.push(`| ${n.covers} | Not modeled: ${n.reason} |`);
  md.push("", "## Input bindings", "", "| Input | Web | React Native |", "|---|---|---|");
  for (const t of used) md.push(`| ${t} | ${INPUTS[t].web} | ${INPUTS[t].native} |`);
  writeFileSync(`${OUT}/docs/${b.component}.behavior.md`, md.join("\n") + "\n");
  console.log(
    `Generated ${OUT}/${b.component}.behavior.ts and ${OUT}/docs/${b.component}.behavior.md`,
  );
}

// Which specs declare no interaction (and so need no behavior), for packages that can't import scripts/.
writeFileSync(
  `${OUT}/docs/static.json`,
  JSON.stringify({ static: specNames().filter((n) => isStatic(specFor(n))) }, null, 2) + "\n",
);
