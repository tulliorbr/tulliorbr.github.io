/** Custom cursor: a dot plus a trailing ring that morphs over interactive things. */
export function mountCursor(): void {
  if (!matchMedia('(pointer: fine)').matches) return
  document.documentElement.classList.add('has-cursor')
  const ring = document.body.appendChild(document.createElement('div'))
  const dot = document.body.appendChild(document.createElement('div'))
  const label = ring.appendChild(document.createElement('span'))
  ring.className = 'cursor-ring'
  dot.className = 'cursor-dot'
  label.className = 'cursor-label'
  ring.setAttribute('aria-hidden', 'true')
  dot.setAttribute('aria-hidden', 'true')

  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y
  let down = false, s = 1
  const sync = (target: EventTarget | null) => {
    const el = target instanceof Element ? target : null
    const tagged = el?.closest<HTMLElement>('[data-cursor]')
    const interactive = el?.closest('a, button, [data-magnetic]')
    const text = tagged?.dataset.cursor ?? ''
    if (label.textContent !== text) label.textContent = text
    ring.classList.toggle('is-label', !!text)
    ring.classList.toggle('is-link', !text && !!interactive)
    ring.classList.toggle('is-dog', !!el?.closest('[data-dog][data-hover="true"]'))
  }
  addEventListener('pointermove', (e) => {
    x = e.clientX
    y = e.clientY
    sync(e.target)
  }, { passive: true })
  // Scrolling moves content under a still mouse: re-read what is below it.
  addEventListener('scroll', () => sync(document.elementFromPoint(x, y)), { passive: true })
  addEventListener('pointerdown', () => (down = true))
  addEventListener('pointerup', () => (down = false))
  document.addEventListener('pointerleave', () => ring.classList.add('is-gone'))
  document.addEventListener('pointerenter', () => ring.classList.remove('is-gone'))

  const loop = () => {
    rx += (x - rx) * 0.18
    ry += (y - ry) * 0.18
    s += ((down ? 0.8 : 1) - s) * 0.3
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) scale(${s.toFixed(3)})`
    requestAnimationFrame(loop)
  }
  loop()
}
