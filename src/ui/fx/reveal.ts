const GLYPHS = 'abcdefghijklmnopqrstuvwxyz#%&*+=?'

/** Headings decode from random glyphs into their real text. */
function scramble(el: HTMLElement) {
  const final = el.textContent ?? ''
  el.setAttribute('aria-label', final)
  let frame = 0
  const total = 22
  const step = () => {
    frame++
    const done = Math.floor((frame / total) * final.length)
    el.textContent = [...final]
      .map((c, i) => (i < done || c === ' ' ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
      .join('')
    if (frame < total) requestAnimationFrame(step)
    else {
      el.textContent = final
      el.removeAttribute('aria-label')
    }
  }
  step()
}

/** Reveals [data-reveal] elements on scroll and scrambles [data-scramble] headings. */
export function mountReveal(root: ParentNode, reducedMotion: boolean): () => void {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const el = e.target as HTMLElement
        el.classList.add('in')
        el.querySelectorAll<HTMLElement>('[data-scramble]').forEach((s) => !reducedMotion && scramble(s))
        io.unobserve(el)
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
  )
  root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el, i) => {
    el.style.setProperty('--d', `${(i % 4) * 70}ms`)
    io.observe(el)
  })
  return () => io.disconnect()
}

/** Scroll linked values: page progress bar and the timeline line that draws itself. Returns a manual refresh. */
export function mountScrollFx(): () => void {
  const bar = document.querySelector<HTMLElement>('[data-progress]')
  const update = () => {
    const timelines = document.querySelectorAll<HTMLElement>('[data-timeline]')
    const max = document.documentElement.scrollHeight - innerHeight
    bar?.style.setProperty('--p', String(max > 0 ? scrollY / max : 0))
    for (const t of timelines) {
      const r = t.getBoundingClientRect()
      const p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height))
      t.style.setProperty('--line', String(p))
    }
  }
  addEventListener('scroll', update, { passive: true })
  addEventListener('resize', update)
  update()
  return update
}
