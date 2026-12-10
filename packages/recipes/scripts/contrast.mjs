// WCAG 2.2 contrast between two opaque sRGB colors written as #rrggbb.
// https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
// The token package has the same math in its scripts, which no other package may import.

/** One 8-bit sRGB channel as linear light. 10 is the last value under WCAG's 0.04045 threshold. */
const linear = (channel) =>
  channel <= 10 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4;

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(Number.parseInt(hex.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The color seen when `color` is drawn over `behind` at an opacity from 0 to 1, as browsers mix them. */
export function blend(color, behind, opacity) {
  const channels = [1, 3, 5].map((i) => {
    const [top, bottom] = [color, behind].map((hex) => Number.parseInt(hex.slice(i, i + 2), 16));
    return Math.round(opacity * top + (1 - opacity) * bottom)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** From 1 (same luminance) to 21 (black and white), in either order. Not rounded. */
export function contrastRatio(a, b) {
  const [first, second] = [luminance(a), luminance(b)];
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}
