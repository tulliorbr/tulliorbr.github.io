type TechLike = { id: string; name: string; group: string; links: string[] }

export type Graph = {
  nodes: { id: string; name: string; group: string; index: number }[]
  edges: [number, number][]
  neighbors: number[][]
}

export function buildGraph(techs: TechLike[]): Graph {
  const index = new Map(techs.map((t, i) => [t.id, i]))
  const seen = new Set<string>()
  const edges: [number, number][] = []
  const add = (a: number | undefined, b: number | undefined) => {
    if (a === undefined || b === undefined || a === b) return
    const k = a < b ? `${a}:${b}` : `${b}:${a}`
    if (seen.has(k)) return
    seen.add(k)
    edges.push([a, b])
  }
  techs.forEach((t, i) => t.links.forEach((l) => add(i, index.get(l))))
  const byGroup = new Map<string, number[]>()
  techs.forEach((t, i) => byGroup.set(t.group, [...(byGroup.get(t.group) ?? []), i]))
  for (const members of byGroup.values()) for (let k = 1; k < members.length; k++) add(members[k - 1], members[k])

  const neighbors: number[][] = techs.map(() => [])
  for (const [a, b] of edges) {
    neighbors[a]!.push(b)
    neighbors[b]!.push(a)
  }
  return { nodes: techs.map((t, i) => ({ id: t.id, name: t.name, group: t.group, index: i })), edges, neighbors }
}

export function fibonacciSphere(n: number): [number, number, number][] {
  const golden = Math.PI * (3 - Math.sqrt(5))
  return Array.from({ length: n }, (_, i) => {
    const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const th = golden * i
    return [Math.cos(th) * r, y, Math.sin(th) * r]
  })
}

export function cascade(g: Graph, start: number, depth: number): Map<number, number> {
  const hops = new Map([[start, 0]])
  let frontier = [start]
  for (let d = 1; d <= depth && frontier.length; d++) {
    const next: number[] = []
    for (const n of frontier)
      for (const m of g.neighbors[n] ?? [])
        if (!hops.has(m)) {
          hops.set(m, d)
          next.push(m)
        }
    frontier = next
  }
  return hops
}

/** Where to write a neuron's name: to its right when it fits, else to its left, always inside the canvas. */
export function labelSide(o: { x: number; r: number; width: number; canvas: number }): { x: number; align: 'left' | 'right' } {
  const gap = o.r + 8
  if (o.x + gap + o.width <= o.canvas) return { x: o.x + gap, align: 'left' }
  if (o.x - gap - o.width >= 0) return { x: o.x - gap, align: 'right' }
  // Too long for either side: pin it to the canvas edge.
  return { x: Math.max(0, Math.min(o.x, o.canvas - o.width)), align: 'left' }
}
