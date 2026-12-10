/** Elements marked [data-magnetic] lean toward the cursor. */
export function mountMagnetic(root: ParentNode = document): void {
  if (!matchMedia('(pointer: fine)').matches) return
  for (const el of root.querySelectorAll<HTMLElement>('[data-magnetic]')) {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      el.style.setProperty('--mx', `${dx * 0.28}px`)
      el.style.setProperty('--my', `${dy * 0.28}px`)
    })
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--mx', '0px')
      el.style.setProperty('--my', '0px')
    })
  }
}

/** Little floating emojis (hearts, bones, zzz) spawned at a screen point. */
export function burst(x: number, y: number, glyphs: string[], count = 8): void {
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span')
    s.className = 'burst'
    s.setAttribute('aria-hidden', 'true')
    s.textContent = glyphs[i % glyphs.length]!
    s.style.left = `${x}px`
    s.style.top = `${y}px`
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9
    const d = 60 + Math.random() * 90
    s.style.setProperty('--x', `${Math.cos(a) * d}px`)
    s.style.setProperty('--y', `${Math.sin(a) * d}px`)
    s.style.setProperty('--r', `${(Math.random() - 0.5) * 70}deg`)
    s.style.animationDelay = `${i * 25}ms`
    document.body.appendChild(s)
    s.addEventListener('animationend', () => s.remove())
  }
}
