import type { UIStrings } from '../i18n/ui'
import { track } from '../lib/analytics'
import { h, localImage } from './dom'

type Shot = { src: string; alt: string }

/** Opens images large (project screenshots and the About photo): click one, walk with the arrows, close with Esc or a click outside. */
export function mountLightbox(root: Document | HTMLElement, t: UIStrings): () => void {
  let box: HTMLDialogElement | null = null
  let shots: Shot[] = []
  let at = 0
  let opener: HTMLElement | null = null

  const build = () => {
    const prev = h('button', { type: 'button', class: 'lightbox-nav lightbox-prev', 'data-shot-prev': '', 'aria-label': t.shotPrev }, '←')
    const next = h('button', { type: 'button', class: 'lightbox-nav lightbox-next', 'data-shot-next': '', 'aria-label': t.shotNext }, '→')
    const close = h('button', { type: 'button', class: 'lightbox-close', 'aria-label': t.shotClose }, '✕')
    const d = h(
      'dialog',
      { class: 'lightbox' },
      close,
      prev,
      h('figure', { class: 'lightbox-figure' }, h('div', { class: 'lightbox-frame' }), h('figcaption', {}, h('span', { class: 'lightbox-caption' }), h('span', { class: 'lightbox-count' }))),
      next,
    )
    prev.addEventListener('click', () => show(at - 1))
    next.addEventListener('click', () => show(at + 1))
    close.addEventListener('click', hide)
    // A click on the dialog itself (the dimmed area around the image) closes it.
    d.addEventListener('click', (e) => e.target === d && hide())
    d.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') show(at + 1)
      else if (e.key === 'ArrowLeft') show(at - 1)
    })
    d.addEventListener('close', () => opener?.focus())
    // Swipe sideways on touch screens: a clear horizontal drag changes the image.
    let from: { x: number; y: number } | null = null
    d.addEventListener('pointerdown', (e) => {
      from = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }
    })
    d.addEventListener('pointerup', (e) => {
      if (!from) return
      const dx = e.clientX - from.x
      const dy = e.clientY - from.y
      from = null
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(at + (dx < 0 ? 1 : -1))
    })
    document.body.append(d)
    return d
  }

  const show = (i: number) => {
    if (!box || !shots.length) return
    at = (i + shots.length) % shots.length
    const s = shots[at]!
    box.querySelector('.lightbox-frame')!.replaceChildren(localImage(s.src, s.alt, { class: 'lightbox-img', loading: 'eager' }))
    box.querySelector('.lightbox-caption')!.textContent = s.alt
    box.querySelector('.lightbox-count')!.textContent = shots.length > 1 ? t.shotCount(at + 1, shots.length) : ''
    box.querySelectorAll<HTMLButtonElement>('.lightbox-nav').forEach((b) => (b.hidden = shots.length < 2))
  }

  function hide() {
    if (!box?.open) return
    if (typeof box.close === 'function') box.close()
    else box.removeAttribute('open')
    opener?.focus()
  }

  const onClick = (e: Event) => {
    const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-shot]')
    if (!btn) return
    const group = btn.closest('.project-shots')
    const all = [...(group?.querySelectorAll<HTMLButtonElement>('[data-shot]') ?? [btn])]
    // Only local images, checked again by localImage: a tampered src never opens.
    const list: Shot[] = []
    for (const b of all) {
      const img = b.querySelector('img')
      const src = img?.getAttribute('src') ?? ''
      try {
        localImage(src, '')
      } catch {
        if (b === btn) return
        continue
      }
      list.push({ src, alt: img?.getAttribute('alt') ?? '' })
    }
    const start = list.findIndex((s) => s.src === btn.querySelector('img')?.getAttribute('src'))
    if (start < 0) return
    shots = list
    opener = btn
    box ??= build()
    const project = btn.closest('.project')?.querySelector('.project-name')?.textContent ?? null
    box.setAttribute('aria-label', project ?? list[start]!.alt)
    show(start)
    if (typeof box.showModal === 'function') box.showModal()
    else box.setAttribute('open', '')
    if (project === null) track('about_photo_open')
    else track('project_image_open', { project, image: start + 1 })
  }

  root.addEventListener('click', onClick)
  return () => {
    root.removeEventListener('click', onClick)
    box?.remove()
    box = null
  }
}
