// Generates framework-neutral outputs from each spec: TypeScript types for options
// and events, and a Markdown docs page. Run validate.mjs first.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const dir = "components";
const out = "dist";
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/types`, { recursive: true });
mkdirSync(`${out}/docs`);

const pascal = (s) => s.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());
const valuesOf = (opt) => opt.values.map((v) => (typeof v === "string" ? { value: v } : v));
const cond = (c) =>
  [
    ...Object.entries(c.options ?? {}).map(([k, v]) => `${k} is ${v}`),
    ...(c.states ?? []).map((s) => `${s}`),
  ].join(" and ");
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|");

function types(spec) {
  const P = pascal(spec.name);
  const lines = [`// Generated from ${spec.name}.spec.json. Do not edit.`, ""];
  const fields = [];
  for (const [name, opt] of Object.entries(spec.options ?? {})) {
    let t = opt.type;
    if (t === "enum") {
      const alias = `${P}${pascal(name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()))}`;
      lines.push(
        `export type ${alias} = ${valuesOf(opt)
          .map((v) => `'${v.value}'`)
          .join(" | ")};`,
      );
      t = alias;
    }
    fields.push(
      `  /** ${opt.description}${"default" in opt ? ` Default: ${JSON.stringify(opt.default)}.` : ""} */`,
    );
    fields.push(`  ${name}${opt.required ? "" : "?"}: ${t};`);
  }
  if (lines.length > 2) lines.push("");
  lines.push(`export interface ${P}Options {`, ...fields, "}", "");
  const events = spec.behavior?.events ?? [];
  lines.push(`export interface ${P}Events {`);
  for (const e of events) {
    const payload = e.payload
      ? `{ ${Object.entries(e.payload)
          .map(([k, v]) => `${k}: ${v}`)
          .join("; ")} }`
      : "void";
    lines.push(`  /** ${e.description} */`, `  ${e.name}: ${payload};`);
  }
  lines.push("}", "");
  lines.push(
    `export type ${P}Slot = ${(spec.slots ?? []).map((s) => `'${s.name}'`).join(" | ") || "never"};`,
  );
  lines.push(
    `export type ${P}State = ${(spec.states ?? []).map((s) => `'${s.name}'`).join(" | ") || "never"};`,
    "",
  );
  return lines.join("\n");
}

function docs(spec) {
  const a = spec.accessibility;
  const roles = Array.isArray(a.role)
    ? a.role.map((r) => `\`${r.role}\`${r.when ? ` when ${cond(r.when)}` : ""}`).join(", ")
    : `\`${a.role}\``;
  const md = [
    `# ${spec.displayName}`,
    "",
    `> Generated from \`${spec.name}.spec.json\` (spec ${spec.specVersion}, ${spec.status}, tier: ${spec.tier}). Do not edit.`,
    "",
    spec.description,
    "",
    "## Options",
    "",
    "| Option | Type | Default | Description |",
    "|---|---|---|---|",
    ...Object.entries(spec.options ?? {}).map(([n, o]) => {
      const type =
        o.type === "enum"
          ? valuesOf(o)
              .map((v) => `\`${v.value}\``)
              .join(", ")
          : o.type;
      return `| \`${n}\` | ${type} | ${"default" in o ? `\`${JSON.stringify(o.default)}\`` : "required"} | ${cell(o.description)} |`;
    }),
    "",
    "## Slots",
    "",
    "| Slot | Accepts | Required | Description |",
    "|---|---|---|---|",
    ...(spec.slots ?? []).map(
      (s) =>
        `| \`${s.name}\` | ${s.accepts}${s.component ? ` (${s.component})` : ""} | ${s.required ? "yes" : "no"} | ${cell(s.description)} |`,
    ),
    "",
    "## Anatomy",
    "",
    "| Part | Shown | Description |",
    "|---|---|---|",
    ...spec.anatomy.map(
      (p) =>
        `| \`${p.name}\` | ${p.required ? "always" : p.presentWhen ? `when ${cond(p.presentWhen)}` : "optional"} | ${cell(p.description)} |`,
    ),
    "",
    "## States",
    "",
    ...(spec.states ?? []).map(
      (s) =>
        `- \`${s.name}\`: ${s.trigger === "prop" ? "set by an option" : `user interaction, precedence ${s.precedence}`}${s.description ? `. ${s.description}` : ""}`,
    ),
    "",
    "## Accessibility",
    "",
    `- Role: ${roles}`,
    `- Accessible name: ${a.accessibleName.required ? "required" : "optional"}, from ${a.accessibleName.from.join("; ")}`,
    ...(a.attributes ?? []).map(
      (at) => `- \`${at.name}="${at.value}"\`${at.when ? ` when ${cond(at.when)}` : ""}`,
    ),
    ...(a.focus?.trap
      ? [
          `- Focus is trapped inside. Initial focus: ${a.focus.initial} On close: ${a.focus.restoreTo}`,
        ]
      : []),
    "",
    "| Key | Action |",
    "|---|---|",
    ...a.keyboard.map(
      (k) => `| ${k.key} | ${cell(k.action)}${k.when ? ` Only when ${cond(k.when)}.` : ""} |`,
    ),
    "",
    ...(a.wcag?.length
      ? ["WCAG: " + a.wcag.map((w) => `${w.criterion} ${w.title} (${w.level})`).join(", "), ""]
      : []),
    "## Behavior",
    "",
    ...(spec.behavior?.events ?? []).map((e) => `- Event \`${e.name}\`: ${e.description}`),
    ...(spec.behavior?.rules ?? []).map((r) => `- **${r.id}** ${r.text}`),
    "",
    "## Guidelines",
    "",
    ...(spec.guidelines ?? []).map((g) => {
      const text = g.text.replace(/^Do not ([a-z])/, (_, c) => c.toUpperCase());
      return `- ${g.kind === "do" ? "Do" : "Don't"}: ${text}`;
    }),
    "",
    ...(spec.platformNotes
      ? [
          "## Platform notes",
          "",
          ...Object.entries(spec.platformNotes).map(([p, t]) => `- **${p}**: ${t}`),
          "",
        ]
      : []),
  ];
  return md.join("\n");
}

// Stryker disable next-line StringLiteral: without an encoding, JSON.parse reads the buffer the same.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const files = readdirSync(dir).filter((f) => f.endsWith(".spec.json"));
for (const f of files) {
  const spec = readJson(join(dir, f));
  writeFileSync(`${out}/types/${spec.name}.d.ts`, types(spec));
  writeFileSync(`${out}/docs/${spec.name}.md`, docs(spec));
}
console.log(`Generated types and docs for ${files.length} spec(s)`);
