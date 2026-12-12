// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { renderAbout, renderProjects } from '../src/ui/sections'
import { mountLightbox } from '../src/ui/lightbox'
import { UI } from '../src/i18n/ui'

const t = UI.pt
const project = (images: { file: string; alt: string }[]) => ({ name: 'Psycat', summary: 's', technologies: [], links: [], images })
let stop: (() => void) | null = null

beforeEach(() => {
  document.body.replaceChildren(
    renderProjects(
      [
        project([
          { file: 'projects/a-home.webp', alt: 'Tela inicial' },
          { file: 'projects/a-app.webp', alt: 'Painel do app' },
        ]),
      ],
      [],
      t,
    )!,
  )
  ;(window as unknown as { dataLayer?: unknown[] }).dataLayer = []
})
afterEach(() => {
  stop?.()
  stop = null
})

const box = () => document.querySelector<HTMLDialogElement>('dialog.lightbox')!
const shown = () => box().querySelector<HTMLImageElement>('.lightbox-img')!
const shot = (i: number) => document.querySelectorAll<HTMLButtonElement>('[data-shot]')[i]!
const key = (k: string) => box().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))

describe('project image viewer', () => {
  it('opens the clicked screenshot large, with its description', () => {
    stop = mountLightbox(document, t)
    shot(1).click()
    expect(box().open).toBe(true)
    expect(shown().getAttribute('src')).toBe('./projects/a-app.webp')
    expect(shown().getAttribute('alt')).toBe('Painel do app')
    expect(box().querySelector('.lightbox-caption')!.textContent).toBe('Painel do app')
    expect(box().querySelector('.lightbox-count')!.textContent).toBe(t.shotCount(2, 2))
    expect(box().getAttribute('aria-label')).toBe('Psycat')
  })

  it('walks through the project screenshots with buttons and arrow keys, wrapping around', () => {
    stop = mountLightbox(document, t)
    shot(0).click()
    box().querySelector<HTMLButtonElement>('[data-shot-next]')!.click()
    expect(shown().getAttribute('src')).toBe('./projects/a-app.webp')
    key('ArrowRight')
    expect(shown().getAttribute('src')).toBe('./projects/a-home.webp')
    key('ArrowLeft')
    expect(shown().getAttribute('src')).toBe('./projects/a-app.webp')
    box().querySelector<HTMLButtonElement>('[data-shot-prev]')!.click()
    expect(shown().getAttribute('src')).toBe('./projects/a-home.webp')
  })

  it('swipes between screenshots on touch screens, ignoring short or vertical drags', () => {
    stop = mountLightbox(document, t)
    shot(0).click()
    const swipe = (x0: number, x1: number, y0 = 300, y1 = 300) => {
      box().dispatchEvent(new PointerEvent('pointerdown', { clientX: x0, clientY: y0, pointerType: 'touch', bubbles: true }))
      box().dispatchEvent(new PointerEvent('pointerup', { clientX: x1, clientY: y1, pointerType: 'touch', bubbles: true }))
    }
    swipe(300, 120)
    expect(shown().getAttribute('src')).toBe('./projects/a-app.webp')
    swipe(120, 300)
    expect(shown().getAttribute('src')).toBe('./projects/a-home.webp')
    swipe(300, 280)
    swipe(200, 120, 100, 400)
    expect(shown().getAttribute('src')).toBe('./projects/a-home.webp')
    expect(box().open).toBe(true)
  })

  it('hides the arrows when the project has a single screenshot', () => {
    document.body.replaceChildren(renderProjects([project([{ file: 'projects/a-home.webp', alt: 'Tela' }])], [], t)!)
    stop = mountLightbox(document, t)
    shot(0).click()
    expect(box().querySelector<HTMLButtonElement>('[data-shot-next]')!.hidden).toBe(true)
    expect(box().querySelector<HTMLButtonElement>('[data-shot-prev]')!.hidden).toBe(true)
    expect(box().querySelector('.lightbox-count')!.textContent).toBe('')
  })

  it('closes with the close button and with a click outside the image, returning focus', () => {
    stop = mountLightbox(document, t)
    shot(0).focus()
    shot(0).click()
    box().querySelector<HTMLButtonElement>('.lightbox-close')!.click()
    expect(box().open).toBe(false)
    expect(document.activeElement).toBe(shot(0))
    shot(0).click()
    box().dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(box().open).toBe(false)
  })

  it('does not close when the image itself is clicked', () => {
    stop = mountLightbox(document, t)
    shot(0).click()
    shown().click()
    expect(box().open).toBe(true)
  })

  it('only shows local images: a tampered src never reaches the viewer', () => {
    stop = mountLightbox(document, t)
    shot(0).querySelector('img')!.setAttribute('src', 'https://evil.example/x.png')
    shot(0).click()
    expect(box()?.open ?? false).toBe(false)
  })

  it('reports which project image was opened', () => {
    stop = mountLightbox(document, t)
    shot(1).click()
    const layer = (window as unknown as { dataLayer: Record<string, unknown>[] }).dataLayer
    expect(layer).toContainEqual({ event: 'project_image_open', project: 'Psycat', image: 2 })
  })

  describe('About photo', () => {
    const about = () =>
      renderAbout(
        { name: 'Tullio Rauber', about: 'Sobre mim', location: null, experience: [], photo: { file: 'profile.png', hash: 'abcdef123456' } } as unknown as Parameters<typeof renderAbout>[0],
        t,
      )!
    const photo = () => document.querySelector<HTMLButtonElement>('.about-photo [data-shot]')!

    it('opens the photo large on its own, named after the person, with no arrows', () => {
      document.body.append(about())
      stop = mountLightbox(document, t)
      photo().click()
      expect(box().open).toBe(true)
      expect(shown().getAttribute('src')).toBe('./profile.png?v=abcdef123456')
      expect(box().getAttribute('aria-label')).toBe(t.photoAlt('Tullio Rauber'))
      expect(box().querySelector('.lightbox-caption')!.textContent).toBe(t.photoAlt('Tullio Rauber'))
      expect(box().querySelector<HTMLButtonElement>('[data-shot-next]')!.hidden).toBe(true)
      key('ArrowRight')
      expect(shown().getAttribute('src')).toBe('./profile.png?v=abcdef123456')
    })

    it('never mixes the photo with project screenshots', () => {
      document.body.append(about())
      stop = mountLightbox(document, t)
      shot(0).click()
      expect(box().querySelector('.lightbox-count')!.textContent).toBe(t.shotCount(1, 2))
      key('ArrowLeft')
      expect(shown().getAttribute('src')).toBe('./projects/a-app.webp')
    })

    it('reports the photo opening with its own event, not as a project image', () => {
      document.body.append(about())
      stop = mountLightbox(document, t)
      photo().click()
      const layer = (window as unknown as { dataLayer: Record<string, unknown>[] }).dataLayer
      expect(layer).toContainEqual({ event: 'about_photo_open' })
      expect(layer.some((e) => e.event === 'project_image_open')).toBe(false)
    })

    it('refuses a tampered photo src', () => {
      document.body.append(about())
      stop = mountLightbox(document, t)
      photo().querySelector('img')!.setAttribute('src', 'javascript:alert(1)')
      photo().click()
      expect(box()?.open ?? false).toBe(false)
    })
  })

  it('removes its listener and dialog on destroy', () => {
    const off = mountLightbox(document, t)
    shot(0).click()
    off()
    expect(document.querySelector('dialog.lightbox')).toBeNull()
    shot(0).click()
    expect(document.querySelector('dialog.lightbox')).toBeNull()
  })

  it('has its strings in both languages, with no dashes', () => {
    for (const lang of ['pt', 'en'] as const) {
      const u = UI[lang]
      for (const s of [u.shotOpen('x'), u.shotPrev, u.shotNext, u.shotClose, u.shotCount(1, 2)]) {
        expect(s).toBeTruthy()
        expect(s).not.toMatch(/[\u2013\u2014]/)
      }
    }
  })
})
