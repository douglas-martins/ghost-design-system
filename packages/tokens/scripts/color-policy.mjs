// Ghost color policy: no green, and no variant of it (lime, mint, emerald, teal, cyan…).
// Decision 2026-12-07, see docs/research/05-token-architecture.md ("Color policy").
// A color is banned when its HSL hue is in BANNED_HUE and it is not a near-gray.
export const BANNED_HUE = [70, 195]; // degrees: yellow-green through teal/cyan
export const MIN_SATURATION = 0.08; // below this (HSL) a color reads as gray
export const BANNED_NAMES =
  /^(green|greens|lime|mint|emerald|teal|cyan|turquoise|aqua|aquamarine|jade|sage|olive|chartreuse|seafoam)$/;

export function hueSat(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (max + min) / 2;
  if (!d) return { hue: 0, sat: 0 };
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return { hue: h < 0 ? h + 360 : h, sat: d / (1 - Math.abs(2 * l - 1)) };
}

/** Why a hex color breaks the policy, or null. */
export function greenProblem(hex) {
  const { hue, sat } = hueSat(hex);
  if (sat >= MIN_SATURATION && hue >= BANNED_HUE[0] && hue <= BANNED_HUE[1])
    return `${hex} is in the green family (hue ${Math.round(hue)}°, banned ${BANNED_HUE[0]}°–${BANNED_HUE[1]}°)`;
  return null;
}
