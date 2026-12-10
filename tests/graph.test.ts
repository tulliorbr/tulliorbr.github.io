import { describe, expect, it } from 'vitest'
import { buildGraph, fibonacciSphere, cascade, labelSide } from '../src/lib/graph'

const techs = [
  { id: 'ts', name: 'TypeScript', group: 'web', links: ['node'] },
  { id: 'node', name: 'Node.js', group: 'web', links: ['ts'] },
  { id: 'react', name: 'React', group: 'web', links: [] },
  { id: 'py', name: 'Python', group: 'dados', links: ['ts'] },
  { id: 'sql', name: 'SQL', group: 'dados', links: [] },
]

describe('buildGraph', () => {
  const g = buildGraph(techs)
  it('creates one node per technology', () => {
    expect(g.nodes.map((n) => n.id)).toEqual(['ts', 'node', 'react', 'py', 'sql'])
  })
  it('dedupes undirected edges and has no self loops', () => {
    const keys = g.edges.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(g.edges.every(([a, b]) => a !== b)).toBe(true)
  })
  it('connects explicit links and members of the same group', () => {
    const has = (a: number, b: number) => g.edges.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
    expect(has(0, 1)).toBe(true)
    expect(has(3, 0)).toBe(true)
    expect(has(3, 4)).toBe(true)
  })
  it('lists neighbors', () => {
    expect(g.neighbors[3]?.sort()).toEqual([0, 4])
  })
  it('handles an empty list', () => {
    expect(buildGraph([])).toEqual({ nodes: [], edges: [], neighbors: [] })
  })
})

describe('fibonacciSphere', () => {
  it('returns unit vectors', () => {
    const pts = fibonacciSphere(30)
    expect(pts).toHaveLength(30)
    for (const [x, y, z] of pts) expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5)
  })
  it('handles one point', () => {
    expect(fibonacciSphere(1)).toHaveLength(1)
  })
})

describe('cascade', () => {
  it('returns hop distance from the fired neuron, limited by depth', () => {
    const g = buildGraph(techs)
    const hops = cascade(g, 4, 2)
    expect(hops.get(4)).toBe(0)
    expect(hops.get(3)).toBe(1)
    expect(hops.get(0)).toBe(2)
    expect(hops.has(2)).toBe(false)
  })
})

describe('labelSide', () => {
  it('writes the name to the right when it fits', () => {
    expect(labelSide({ x: 100, r: 4, width: 80, canvas: 360 })).toEqual({ x: 112, align: 'left' })
  })
  it('flips to the left near the right edge, so names are never cut off', () => {
    expect(labelSide({ x: 320, r: 4, width: 80, canvas: 360 })).toEqual({ x: 308, align: 'right' })
  })
  it('keeps very long names inside the canvas on narrow screens', () => {
    const { x, align } = labelSide({ x: 150, r: 4, width: 200, canvas: 300 })
    const left = align === 'left' ? x : x - 200
    expect(left).toBeGreaterThanOrEqual(0)
    expect(left + 200).toBeLessThanOrEqual(300)
  })
})
