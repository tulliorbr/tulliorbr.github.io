// One color per technology group, shared by the neural view and the list view.
// Each theme sets --g1 to --g7 in styles.css; this palette is the fallback.
const PALETTE = ['#7cf2ff', '#b69bff', '#ffc46b', '#ff8fab', '#7dffb2', '#8fb4ff', '#ffe08a']

const HEX = /^#[0-9a-f]{6}$/i

/** A color variable of the current theme, only when it is a plain hex color. */
export function themeColor(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return HEX.test(v) ? v : fallback
}

export function groupColors(groups: string[]): (group: string) => string {
  const palette = PALETTE.map((c, i) => themeColor(`--g${i + 1}`, c))
  return (g) => palette[Math.max(0, groups.indexOf(g)) % palette.length]!
}
