// Renders one component as plain HTML from its spec anatomy: the Ghost CSS contract
// (.ghost-<c>, .ghost-<c>__<part>, data-<option>, data-preview). Shared by the gallery and the docs site.

export const kebab = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
export const attrFor = (o) =>
  `data-${kebab(o.replace(/^(is|has)(?=[A-Z])/, "")).replace(/^-/, "")}`;
export const valuesOf = (o) => (o.values ?? []).map((v) => (typeof v === "string" ? v : v.value));
export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export const propOption = (state) =>
  "is" + state.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());

export const GLYPHS = {
  icon: '<svg viewBox="0 0 16 16" width="100%" height="100%" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="currentColor"/></svg>',
  spinner:
    '<svg viewBox="0 0 16 16" width="100%" height="100%" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="22 16"/></svg>',
};

/** Render one component instance from its spec anatomy. */
export function renderComponent(spec, fixture, opts, interaction) {
  const options = spec.options ?? {};
  const active = new Set(interaction);
  spec.states?.forEach((s) => {
    if (s.trigger === "prop" && opts[propOption(s.name)] === true) active.add(s.name);
  });
  const parts = new Map(spec.anatomy.map((p) => [p.name, p]));
  const children = new Set(spec.anatomy.flatMap((p) => p.contains));
  // A spec condition; none always holds.
  const holds = (condition) =>
    Object.entries(condition?.options ?? {}).every(([k, v]) => opts[k] === v) &&
    (condition?.states ?? []).every((s) => active.has(s));
  const slotContent = (name) => {
    const slot = spec.slots?.find((s) => s.name === name);
    if (fixture.slots?.[name] !== undefined) return esc(fixture.slots[name]);
    if (slot?.accepts === "icon") return GLYPHS.icon;
    if (slot?.accepts === "text") return esc(spec.displayName);
    return "Content";
  };
  const part = (p) => {
    if (!holds(p.presentWhen)) return "";
    const inner =
      (p.slot ? slotContent(p.slot) : (fixture.glyphs?.[p.name] ?? GLYPHS[p.name] ?? "")) +
      (p.contains ?? []).map((c) => part(parts.get(c))).join("");
    return `<span class="ghost-${spec.name}__${p.name}">${inner}</span>`;
  };
  const container = parts.get("container");
  const attrs = Object.entries(opts)
    .filter(([k, v]) => options[k] && (options[k].type !== "boolean" || v))
    .map(([k, v]) => (options[k].type === "boolean" ? attrFor(k) : `${attrFor(k)}="${esc(v)}"`));
  if (interaction.length) attrs.push(`data-preview="${interaction.join(" ")}"`);
  // ARIA states from the spec, such as aria-busy. aria-disabled also exempts from contrast checks.
  for (const { name, value, when } of spec.accessibility.attributes ?? []) {
    if (holds(when)) attrs.push(`${name}="${esc(value)}"`);
  }
  const role =
    typeof spec.accessibility.role === "string"
      ? spec.accessibility.role
      : spec.accessibility.role[0].role;
  const tag = fixture.element ?? (role === "button" ? "button" : "div");
  // A button carries its role natively, and `generic` is what a bare element already is: authors may not write it.
  const roleAttr =
    tag === "button" ? ' type="button"' : role === "generic" ? "" : ` role="${role}"`;
  const roots = spec.anatomy.filter((p) => p.name !== "container" && !children.has(p.name));
  const content =
    (container?.contains ?? []).map((c) => part(parts.get(c))).join("") + roots.map(part).join("");
  return `<${tag} class="ghost-${spec.name}"${roleAttr} ${attrs.join(" ")}>${content}</${tag}>`;
}
