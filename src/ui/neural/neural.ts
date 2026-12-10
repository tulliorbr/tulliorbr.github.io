import { buildGraph, cascade, fibonacciSphere, labelSide } from '../../lib/graph'
import type { Project, Technology } from '../../lib/schema'
import { h } from '../dom'
import type { UIStrings } from '../../i18n/ui'
import { groupColors, themeColor } from './palette'

/*
  Technologies are neurons on a slowly rotating sphere. Edges are curved axons where
  signals travel. The cursor is a neuron too: it grows synapses toward the closest
  technologies. Hover fires a cascade, click pins the details, drag spins the brain.
*/

const GHOSTS = 46

type V3 = [number, number, number]
type Neuron = {
  base: V3
  tech: number | null
  color: string
  size: number
  dendrites: { a: number; len: number; bend: number; fork: number }[]
  charge: number
  sx: number
  sy: number
  sz: number
  scale: number
  pull: [number, number]
}
type Pulse = { from: number; to: number; t: number; speed: number; color: string; delay: number }

function rand(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export function mountNeural(
  root: HTMLElement,
  techs: Technology[],
  projects: Project[],
  opts: {
    reducedMotion: boolean
    t: Pick<UIStrings, 'techTitle' | 'techHint' | 'techConnects' | 'techUsedIn'>
    /** Called when a project name in the description is chosen. */
    onProject?: (index: number) => void
  },
): NeuralController {
  const graph = buildGraph(techs)
  const groups = [...new Set(techs.map((t) => t.group))]
  let colorOf = groupColors(groups)
  // Text, dust and background neurons follow the theme too.
  let ink = themeColor('--ink', '#f3ede4')
  let dustColor = themeColor('--soft', '#bec8ff')
  let quiet = themeColor('--faint', '#6d6a8a')
  const rnd = rand(42)

  // ---- DOM ----------------------------------------------------------------
  const canvas = h('canvas', { class: 'neural-canvas', 'aria-hidden': 'true' })
  const caption = h('div', { class: 'neural-caption', 'aria-live': 'polite' })
  const legend = h(
    'ul',
    { class: 'neural-legend', 'aria-hidden': 'true' },
    groups.map((g) => {
      const li = h('li', {}, h('span', { class: 'neural-swatch' }), g)
      li.style.setProperty('--c', colorOf(g))
      return li
    }),
  )
  const keyboard = h(
    'ul',
    { class: 'neural-keys', 'aria-label': opts.t.techTitle },
    techs.map((t, i) => h('li', {}, h('button', { type: 'button', 'data-i': i }, t.name))),
  )
  const hint = h('p', { class: 'neural-hint', 'aria-hidden': 'true' }, opts.t.techHint)
  root.append(canvas, legend, hint, caption, keyboard)
  const ctx = canvas.getContext('2d')!

  // ---- Neurons ------------------------------------------------------------
  const sphere = fibonacciSphere(Math.max(techs.length, 1))
  const neurons: Neuron[] = []
  const mk = (base: V3, tech: number | null, color: string, size: number): Neuron => ({
    base,
    tech,
    color,
    size,
    dendrites: Array.from({ length: tech === null ? 3 : 6 + Math.floor(rnd() * 3) }, () => ({
      a: rnd() * Math.PI * 2,
      len: (tech === null ? 10 : 18) + rnd() * (tech === null ? 12 : 22),
      bend: (rnd() - 0.5) * 1.4,
      fork: rnd(),
    })),
    charge: 0,
    sx: 0,
    sy: 0,
    sz: 0,
    scale: 1,
    pull: [0, 0],
  })
  techs.forEach((t, i) => {
    const p = sphere[i]!
    const j = 0.12
    neurons.push(mk([p[0] + (rnd() - 0.5) * j, p[1] + (rnd() - 0.5) * j, p[2] + (rnd() - 0.5) * j], i, colorOf(t.group), 1))
  })
  for (let i = 0; i < GHOSTS; i++) {
    const r = 0.35 + rnd() * 0.95
    const th = rnd() * Math.PI * 2
    const ph = Math.acos(2 * rnd() - 1)
    neurons.push(mk([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], null, quiet, 0.45))
  }

  // Edges: technology graph plus ghosts wired to their 2 closest neurons.
  const edges: { a: number; b: number; bend: number; strong: boolean }[] = graph.edges.map(([a, b]) => ({
    a, b, bend: (rnd() - 0.5) * 0.5, strong: true,
  }))
  const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  for (let i = techs.length; i < neurons.length; i++) {
    const closest = neurons
      .map((n, j) => ({ j, d: j === i ? Infinity : dist(n.base, neurons[i]!.base) }))
      .sort((x, y) => x.d - y.d)
      .slice(0, 2)
    for (const c of closest) edges.push({ a: i, b: c.j, bend: (rnd() - 0.5) * 0.7, strong: false })
  }
  const adjacency = neurons.map(() => [] as number[])
  edges.forEach((e, k) => {
    adjacency[e.a]!.push(k)
    adjacency[e.b]!.push(k)
  })

  // ---- State --------------------------------------------------------------
  let W = 0
  let H = 0
  let RX = 0
  let RY = 0
  let dpr = 1
  let yaw = 0.4
  let pitch = -0.25
  let yawVel = opts.reducedMotion ? 0 : 0.12
  let tiltX = 0
  let tiltY = 0
  const mouse = { x: -9999, y: -9999, inside: false, down: false, lastX: 0, dragged: 0 }
  let hover: number | null = null
  let selected: number | null = null
  /** Search matches: everything else dims. null means no search. */
  let matches: Set<number> | null = null
  /** Turn the network so a chosen neuron faces the viewer. */
  let targetYaw: number | null = null
  const pulses: Pulse[] = []
  const dust = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd(), z: rnd(), v: 0.2 + rnd() * 0.6 }))

  const resize = () => {
    const r = canvas.getBoundingClientRect()
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    W = r.width
    H = r.height
    // A wide ellipsoid: many technologies need room to breathe on wide screens.
    RY = Math.min(W, H) * 0.4
    // Narrow screens leave room on both sides for the names.
    RX = Math.min(W * (W < 600 ? 0.3 : 0.4), RY * 1.55)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  const fire = (start: number, strength = 1) => {
    if (opts.reducedMotion) strength = 0.5
    const hops = cascade(graph, start, 3)
    neurons[start]!.charge = 1
    for (const [n, d] of hops) {
      for (const m of graph.neighbors[n] ?? []) {
        if ((hops.get(m) ?? 99) !== d + 1) continue
        pulses.push({ from: n, to: m, t: 0, speed: 1.6 + Math.random(), color: neurons[n]!.color, delay: d * 0.28 })
      }
    }
    for (const k of adjacency[start]!) {
      const e = edges[k]!
      if (!e.strong)
        pulses.push({ from: start, to: e.a === start ? e.b : e.a, t: 0, speed: 1.4, color: neurons[start]!.color, delay: 0.1 * strength })
    }
  }

  const describe = (i: number | null) => {
    caption.replaceChildren()
    if (i === null) return
    const t = techs[i]!
    const related = (graph.neighbors[i] ?? []).map((n) =>
      h('button', { type: 'button', class: 'neural-cap-link', 'data-goto-tech': techs[n]!.id }, techs[n]!.name),
    )
    const usedIn = projects.flatMap((p, pi) =>
      p.technologies.includes(t.id) ? [h('button', { type: 'button', class: 'neural-cap-link', 'data-open-project': pi }, p.name)] : [],
    )
    const joined = (items: HTMLElement[]) => items.flatMap((b, k) => (k ? [', ', b] : [b]))
    caption.style.setProperty('--c', colorOf(t.group))
    caption.append(
      ...[
      h('p', { class: 'neural-cap-group' }, t.group),
      h('p', { class: 'neural-cap-name' }, t.name),
      t.note ? h('p', { class: 'neural-cap-note' }, t.note) : null,
      related.length ? h('p', { class: 'neural-cap-line' }, h('span', {}, opts.t.techConnects), ...joined(related)) : null,
      usedIn.length ? h('p', { class: 'neural-cap-line' }, h('span', {}, opts.t.techUsedIn), ...joined(usedIn)) : null,
      ].filter((n): n is HTMLParagraphElement => !!n),
    )
  }

  const select = (i: number | null, turn = false) => {
    selected = i
    if (i !== null) {
      fire(i, 2)
      if (turn) {
        const [x0, , z0] = neurons[i]!.base
        targetYaw = Math.atan2(x0, z0)
      }
    }
    describe(i)
  }
  caption.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!btn) return
    if (btn.dataset.gotoTech !== undefined) {
      const i = techs.findIndex((x) => x.id === btn.dataset.gotoTech)
      if (i >= 0) {
        select(i, true)
        caption.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
      }
    } else if (btn.dataset.openProject !== undefined) opts.onProject?.(Number(btn.dataset.openProject))
  })

  // ---- Input --------------------------------------------------------------
  const local = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const pick = (x: number, y: number) => {
    let best: number | null = null
    let bd = 30
    for (let i = 0; i < techs.length; i++) {
      const n = neurons[i]!
      const d = Math.hypot(n.sx - x, n.sy - y)
      if (d < bd && n.sz > -0.6) {
        bd = d
        best = i
      }
    }
    return best
  }
  const onMove = (e: PointerEvent) => {
    const [x, y] = local(e)
    if (mouse.down) {
      const dx = x - mouse.lastX
      yawVel = dx * 0.006
      yaw += dx * 0.006
      targetYaw = null
      mouse.dragged += Math.abs(dx)
    }
    mouse.x = x
    mouse.y = y
    mouse.lastX = x
    mouse.inside = true
    tiltX = (x / W - 0.5) * 0.5
    tiltY = (y / H - 0.5) * 0.4
    const p = pick(x, y)
    if (p !== hover) {
      hover = p
      if (p !== null) fire(p)
      if (p !== null) canvas.dataset.cursor = techs[p]!.name
      else delete canvas.dataset.cursor
      if (selected === null) describe(p)
    }
  }
  const onDown = (e: PointerEvent) => {
    mouse.down = true
    mouse.dragged = 0
    mouse.lastX = local(e)[0]
    canvas.setPointerCapture(e.pointerId)
  }
  const onUp = (e: PointerEvent) => {
    mouse.down = false
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId)
    if (mouse.dragged > 6) return
    const [x, y] = local(e)
    const p = pick(x, y)
    select(p === selected ? null : p)
    if (selected === null) describe(hover)
  }
  const onLeave = () => {
    mouse.inside = false
    mouse.x = mouse.y = -9999
    hover = null
    if (selected === null) describe(null)
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointerleave', onLeave)
  keyboard.addEventListener('focusin', (e) => {
    const i = Number((e.target as HTMLElement).dataset.i)
    if (Number.isInteger(i)) select(i, true)
  })
  keyboard.addEventListener('click', (e) => {
    const i = Number((e.target as HTMLElement).dataset.i)
    if (Number.isInteger(i)) fire(i, 2)
  })

  // ---- Render -------------------------------------------------------------
  const project = (n: Neuron) => {
    const [x0, y0, z0] = n.base
    const cy = Math.cos(yaw), sy = Math.sin(yaw)
    const x1 = x0 * cy - z0 * sy
    const z1 = x0 * sy + z0 * cy
    const p = pitch + tiltY
    const cp = Math.cos(p), sp = Math.sin(p)
    const y2 = y0 * cp - z1 * sp
    const z2 = y0 * sp + z1 * cp
    const persp = 3 / (3 - z2)
    n.scale = persp
    n.sz = z2
    // Neurons near the cursor reach toward it.
    const bx = W / 2 + (x1 + tiltX * 0.3) * RX * persp
    const by = H / 2 + y2 * RY * persp
    const dx = mouse.x - bx
    const dy = mouse.y - by
    const d = Math.hypot(dx, dy)
    const reach = mouse.inside && d < 170 ? (1 - d / 170) * 22 : 0
    n.pull[0] += ((d ? (dx / d) * reach : 0) - n.pull[0]) * 0.12
    n.pull[1] += ((d ? (dy / d) * reach : 0) - n.pull[1]) * 0.12
    n.sx = bx + n.pull[0]
    n.sy = by + n.pull[1]
  }

  const curvePoint = (e: (typeof edges)[number], t: number, from: number) => {
    const A = neurons[e.a]!, B = neurons[e.b]!
    const mx = (A.sx + B.sx) / 2, my = (A.sy + B.sy) / 2
    const nx = -(B.sy - A.sy), ny = B.sx - A.sx
    const cx = mx + nx * e.bend, cy = my + ny * e.bend
    const tt = from === e.a ? t : 1 - t
    const u = 1 - tt
    return [u * u * A.sx + 2 * u * tt * cx + tt * tt * B.sx, u * u * A.sy + 2 * u * tt * cy + tt * tt * B.sy, cx, cy] as const
  }

  const isLit = (i: number) => {
    const focus = selected ?? hover
    return focus !== null && (i === focus || (graph.neighbors[focus] ?? []).includes(i))
  }

  let visible = false
  const io = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting))
  io.observe(canvas)

  let last = performance.now()
  let ambient = 0
  let raf = 0
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (!visible || !W) return
    const t = now / 1000

    if (targetYaw !== null && !mouse.down) {
      // Shortest way round to the chosen neuron.
      const diff = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw))
      yaw += diff * Math.min(1, dt * 4)
      yawVel = 0
      if (Math.abs(diff) < 0.002) targetYaw = null
    } else if (!mouse.down) {
      const idle = opts.reducedMotion || selected !== null ? 0 : 0.12
      yawVel += (idle - yawVel) * 0.02
      yaw += yawVel * dt
    }
    pitch += (-0.25 + Math.sin(t * 0.2) * 0.08 - pitch) * 0.02

    neurons.forEach(project)
    for (const n of neurons) n.charge = Math.max(0, n.charge - dt * 1.3)

    // Ambient spontaneous firing keeps the brain alive.
    ambient -= dt
    if (ambient <= 0 && !opts.reducedMotion && techs.length) {
      ambient = 0.35 + Math.random() * 0.6
      const e = edges[Math.floor(Math.random() * edges.length)]
      if (e) pulses.push({ from: e.a, to: e.b, t: 0, speed: 0.9 + Math.random() * 0.8, color: neurons[e.a]!.color, delay: 0 })
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)

    // Floating neurotransmitter dust.
    for (const p of dust) {
      p.y -= p.v * dt * 0.02
      if (p.y < 0) p.y += 1
      const x = p.x * W + Math.sin(t * 0.5 + p.z * 9) * 12
      ctx.fillStyle = withAlpha(dustColor, 0.05 + p.z * 0.12)
      ctx.beginPath()
      ctx.arc(x, p.y * H, 0.6 + p.z * 1.2, 0, Math.PI * 2)
      ctx.fill()
    }

    // Axons, back to front.
    const order = edges.map((e, k) => ({ k, z: (neurons[e.a]!.sz + neurons[e.b]!.sz) / 2 })).sort((a, b) => a.z - b.z)
    ctx.lineCap = 'round'
    for (const { k, z } of order) {
      const e = edges[k]!
      const A = neurons[e.a]!, B = neurons[e.b]!
      const lit = isLit(e.a) && isLit(e.b) && ((selected ?? hover) === e.a || (selected ?? hover) === e.b)
      const depth = (z + 1) / 2
      const [, , cx, cy] = curvePoint(e, 0, e.a)
      const alpha = (e.strong ? 0.16 : 0.07) + depth * (e.strong ? 0.3 : 0.12) + (lit ? 0.5 : 0)
      if (A.color === B.color) ctx.strokeStyle = withAlpha(A.color, alpha)
      else {
        const g = ctx.createLinearGradient(A.sx, A.sy, B.sx, B.sy)
        g.addColorStop(0, withAlpha(A.color, alpha))
        g.addColorStop(1, withAlpha(B.color, alpha))
        ctx.strokeStyle = g
      }
      ctx.lineWidth = (e.strong ? 1.1 : 0.6) * (0.6 + depth) + (lit ? 1.2 : 0)
      ctx.beginPath()
      ctx.moveTo(A.sx, A.sy)
      ctx.quadraticCurveTo(cx, cy, B.sx, B.sy)
      ctx.stroke()
    }

    // Signals travelling along axons.
    ctx.globalCompositeOperation = 'lighter'
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i]!
      if (p.delay > 0) {
        p.delay -= dt
        continue
      }
      p.t += dt * p.speed
      const k = adjacency[p.from]!.find((k) => {
        const e = edges[k]!
        return (e.a === p.from && e.b === p.to) || (e.b === p.from && e.a === p.to)
      })
      if (k === undefined || p.t >= 1) {
        neurons[p.to]!.charge = Math.min(1, neurons[p.to]!.charge + 0.7)
        pulses.splice(i, 1)
        continue
      }
      const e = edges[k]!
      for (let s = 0; s < 5; s++) {
        const [x, y] = curvePoint(e, Math.max(0, p.t - s * 0.025), p.from)
        ctx.fillStyle = withAlpha(p.color, 0.9 - s * 0.17)
        ctx.beginPath()
        ctx.arc(x, y, 2.6 - s * 0.4, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // The cursor is a neuron: synapses to the closest technologies.
    if (mouse.inside && !mouse.down) {
      const near = neurons
        .slice(0, techs.length)
        .map((n, i) => ({ i, d: Math.hypot(n.sx - mouse.x, n.sy - mouse.y) }))
        .filter((x) => x.d < 220)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
      for (const { i, d } of near) {
        const n = neurons[i]!
        const a = (1 - d / 220) * 0.75
        ctx.strokeStyle = withAlpha(n.color, a)
        ctx.lineWidth = 1
        ctx.setLineDash([2, 5])
        ctx.lineDashOffset = -t * 30
        ctx.beginPath()
        ctx.moveTo(mouse.x, mouse.y)
        const wob = Math.sin(t * 3 + i) * 14
        ctx.quadraticCurveTo((mouse.x + n.sx) / 2 + wob, (mouse.y + n.sy) / 2 - wob, n.sx, n.sy)
        ctx.stroke()
      }
      ctx.setLineDash([])
      const glow = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 26)
      glow.addColorStop(0, 'rgba(255,255,255,0.35)')
      glow.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(mouse.x, mouse.y, 26, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'

    // Somas with dendrites, back to front.
    const somaOrder = neurons.map((n, i) => ({ i, z: n.sz })).sort((a, b) => a.z - b.z)
    for (const { i } of somaOrder) {
      const n = neurons[i]!
      const depth = (n.sz + 1) / 2
      const lit = isLit(i)
      const focus = (selected ?? hover) === i
      const r = (n.tech === null ? 2.2 : 4.5) * n.scale * (1 + n.charge * 0.6 + (focus ? 0.5 : 0))
      const dim = matches !== null && (n.tech === null || !matches.has(n.tech)) && !focus
      const hit = matches !== null && n.tech !== null && matches.has(n.tech)
      const alpha = (n.tech === null ? 0.25 + depth * 0.35 : 0.45 + depth * 0.55) * (dim ? 0.18 : 1)

      ctx.strokeStyle = withAlpha(n.color, alpha * (0.35 + n.charge * 0.6 + (lit ? 0.3 : 0)))
      ctx.lineWidth = n.tech === null ? 0.6 : 1
      for (const d of n.dendrites) {
        const wig = Math.sin(t * 1.3 + d.a * 5) * 0.12
        const ang = d.a + wig
        const len = d.len * n.scale * (0.85 + n.charge * 0.4)
        const ex = n.sx + Math.cos(ang) * len
        const ey = n.sy + Math.sin(ang) * len
        const cx = n.sx + Math.cos(ang + d.bend) * len * 0.5
        const cy = n.sy + Math.sin(ang + d.bend) * len * 0.5
        ctx.beginPath()
        ctx.moveTo(n.sx, n.sy)
        ctx.quadraticCurveTo(cx, cy, ex, ey)
        if (d.fork > 0.45) {
          ctx.moveTo(ex, ey)
          ctx.lineTo(ex + Math.cos(ang + 0.7) * len * 0.35, ey + Math.sin(ang + 0.7) * len * 0.35)
          ctx.moveTo(ex, ey)
          ctx.lineTo(ex + Math.cos(ang - 0.6) * len * 0.3, ey + Math.sin(ang - 0.6) * len * 0.3)
        }
        ctx.stroke()
      }

      ctx.globalAlpha = Math.min(1, (0.35 + n.charge * 0.5) * alpha)
      ctx.drawImage(halo(n.color), n.sx - r * 4.5, n.sy - r * 4.5, r * 9, r * 9)
      ctx.globalAlpha = 1
      ctx.fillStyle = withAlpha(mixWhite(n.color, 0.35 + n.charge * 0.5), alpha)
      ctx.beginPath()
      ctx.arc(n.sx, n.sy, r, 0, Math.PI * 2)
      ctx.fill()

      // Names on the far side stay hidden until lit, so the front reads clearly.
      // Small screens show only the closest names, so they never pile up.
      const front = W < 600 ? 0.62 : 0.42
      if (n.tech !== null && (focus || hit || (!dim && (lit || depth > front)))) {
        const size = Math.round(11 + n.scale * 3 + (focus ? 4 : 0))
        ctx.font = `${focus || lit ? 700 : 500} ${size}px "Manrope Variable", system-ui, sans-serif`
        ctx.fillStyle = withAlpha(ink, focus || hit ? 1 : lit ? 0.95 : (depth - front) * 1.6 + 0.1)
        ctx.textBaseline = 'middle'
        const name = techs[n.tech]!.name
        const spot = labelSide({ x: n.sx, r, width: ctx.measureText(name).width, canvas: W })
        ctx.textAlign = spot.align
        ctx.fillText(name, spot.x, n.sy)
        ctx.textAlign = 'left'
      }
    }
  }
  raf = requestAnimationFrame(frame)

  return {
    destroy() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    },
    select: (i) => select(i, true),
    recolor() {
      colorOf = groupColors(groups)
      ink = themeColor('--ink', '#f3ede4')
      dustColor = themeColor('--soft', '#bec8ff')
      quiet = themeColor('--faint', '#6d6a8a')
      for (const n of neurons) n.color = n.tech === null ? quiet : colorOf(techs[n.tech]!.group)
      legend.querySelectorAll<HTMLElement>('li').forEach((li, gi) => li.style.setProperty('--c', colorOf(groups[gi]!)))
      const shown = techs.findIndex((t) => t.name === caption.querySelector('.neural-cap-name')?.textContent)
      if (shown >= 0) caption.style.setProperty('--c', colorOf(techs[shown]!.group))
    },
    highlight(found) {
      matches = found ? new Set(found) : null
    },
  }
}

export type NeuralController = {
  destroy(): void
  /** Focus a technology: it lights up, turns to the front and its description shows. */
  select(index: number): void
  /** Keep only these technologies bright (search results); null shows everything. */
  highlight(indices: number[] | null): void
  /** Repaint with the colors of the current theme. */
  recolor(): void
}

const halos = new Map<string, HTMLCanvasElement>()
/** Radial glow pre rendered once per color, then stamped with drawImage. */
function halo(color: string): HTMLCanvasElement {
  let c = halos.get(color)
  if (c) return c
  c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, withAlpha(color, 1))
  grad.addColorStop(0.4, withAlpha(color, 0.35))
  grad.addColorStop(1, withAlpha(color, 0))
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  halos.set(color, c)
  return c
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function withAlpha(hex: string, a: number) {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`
}
function mixWhite(hex: string, t: number) {
  const [r, g, b] = hexToRgb(hex)
  const m = (c: number) => Math.round(c + (255 - c) * Math.min(1, t))
  return '#' + [m(r), m(g), m(b)].map((c) => c.toString(16).padStart(2, '0')).join('')
}
