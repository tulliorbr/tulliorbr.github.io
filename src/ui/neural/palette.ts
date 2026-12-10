// One color per technology group, shared by the neural view and the list view.
const PALETTE = ['#7cf2ff', '#b69bff', '#ffc46b', '#ff8fab', '#7dffb2', '#8fb4ff', '#ffe08a']

export function groupColors(groups: string[]): (group: string) => string {
  return (g) => PALETTE[Math.max(0, groups.indexOf(g)) % PALETTE.length]!
}
