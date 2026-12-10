// Ghost recipe runtime for React Native. Copied into dist by generate.mjs. Plain TypeScript, no React import.

export type Condition = { options?: Record<string, string | boolean>; states?: string[] };
export type CompiledRule = { when?: Condition; parts: Record<string, Record<string, string>> };
export type CompiledRecipe = {
  defaults: Record<string, string | boolean>;
  /** Prop state name → boolean option that drives it (disabled → isDisabled). */
  propStates: Record<string, string>;
  interactionStates: string[];
  /** Rules already sorted weakest first. */
  rules: CompiledRule[];
};
type NativeEntry = {
  token?: string[];
  typography?: true;
  keyword?: Record<string, Record<string, string>>;
};

/**
 * Whether being disabled turns an interaction state off. Not keyboard focus: a disabled component
 * can still be focused, and must show it (WCAG 2.4.7). The CSS generator and the validator use this too.
 */
export const cancelledByDisabled = (state: string) => state !== "focus-visible";

/** Resolve options and interaction states to neutral styles: part → property → token path or keyword. */
export function resolveRecipe(
  recipe: CompiledRecipe,
  options: Record<string, string | boolean> = {},
  // Stryker disable next-line ArrayDeclaration: states the recipe doesn't declare are ignored below.
  interaction: string[] = [],
) {
  const opts = { ...recipe.defaults, ...options };
  const active = new Set(
    Object.entries(recipe.propStates)
      .filter(([, opt]) => opts[opt] === true)
      .map(([state]) => state),
  );
  const disabled = active.has("disabled");
  for (const s of interaction)
    if (recipe.interactionStates.includes(s) && !(disabled && cancelledByDisabled(s)))
      active.add(s);

  const out: Record<string, Record<string, string>> = {};
  for (const rule of recipe.rules) {
    const w = rule.when ?? {};
    if (!Object.entries(w.options ?? {}).every(([k, v]) => opts[k] === v)) continue;
    if (!(w.states ?? []).every((s) => active.has(s))) continue;
    for (const [part, style] of Object.entries(rule.parts))
      Object.assign((out[part] ??= {}), style);
  }
  return out;
}

const lookup = (tokens: any, path: string) =>
  path.split(".").reduce((node, key) => node?.[key], tokens);

/** How far past each edge a pressable also responds to touches. */
export type HitSlop = { top: number; bottom: number; left: number; right: number };

/**
 * `hitSlop` that extends the container from its `minHeight` to its `minTouchTarget`, the same on
 * every side. Nothing when the recipe sets no touch target.
 */
export function toHitSlop(
  neutral: Record<string, Record<string, string>>,
  tokens: unknown,
): { hitSlop?: HitSlop } {
  const { minTouchTarget, minHeight } = neutral.container ?? {};
  if (!minTouchTarget || !minHeight) return {};
  const side = Math.max(0, (lookup(tokens, minTouchTarget) - lookup(tokens, minHeight)) / 2);
  return { hitSlop: { top: side, bottom: side, left: side, right: side } };
}

/**
 * Lets these parts shrink, so their text wraps instead of overflowing: React Native's `flexShrink`
 * is 0 unless set.
 */
export function letShrink(styles: Record<string, Record<string, unknown>>, parts: string[]) {
  for (const part of parts) styles[part] = { ...styles[part], flexShrink: 1 };
  return styles;
}

/** Map neutral styles to React Native style objects using a native token set (from the token package). */
export function toNativeStyles(
  neutral: Record<string, Record<string, string>>,
  tokens: unknown,
  map: Record<string, NativeEntry>,
) {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [part, style] of Object.entries(neutral)) {
    const s: Record<string, unknown> = (out[part] = {});
    for (const [prop, value] of Object.entries(style)) {
      const entry = map[prop];
      if (!entry) continue; // handled by platform code (focus rings, transitions)
      if (entry.keyword) Object.assign(s, entry.keyword[value]);
      else if (entry.typography) Object.assign(s, lookup(tokens, value));
      else for (const key of entry.token!) s[key] = lookup(tokens, value);
    }
  }
  return out;
}
