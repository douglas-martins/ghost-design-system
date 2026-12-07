// Rule strength, shared by the validator and both generators so CSS order and
// native resolution agree. Stronger rules override weaker ones per property:
//   1. more conditions (options + states) wins
//   2. then higher interaction-state precedence, compared highest first
//   3. then the later rule in the file
// This follows the Spectrum Design Data state model.

export function rank(rule, states) {
  const opts = Object.keys(rule.when?.options ?? {}).length;
  const sts = rule.when?.states ?? [];
  const precedence = sts
    .map((s) => states.get(s))
    .filter((s) => s?.trigger === "interaction")
    .map((s) => s.precedence)
    .sort((a, b) => b - a);
  return { conditions: opts + sts.length, precedence };
}

export function compareRank(a, b) {
  if (a.conditions !== b.conditions) return a.conditions - b.conditions;
  const n = Math.max(a.precedence.length, b.precedence.length);
  for (let i = 0; i < n; i++) {
    const x = a.precedence[i] ?? -1;
    const y = b.precedence[i] ?? -1;
    if (x !== y) return x - y;
  }
  return 0;
}

/** Rules sorted weakest first; applying them in order gives the winner per property. */
export function sortRules(rules, states) {
  return rules
    .map((rule, index) => ({ rule, index, rank: rank(rule, states) }))
    .sort((a, b) => compareRank(a.rank, b.rank) || a.index - b.index)
    .map((r) => r.rule);
}
