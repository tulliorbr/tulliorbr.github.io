import type { UIStrings } from '../i18n/ui'
import { DEFAULT_THEME, THEMES, isTheme, themeById, type ThemeId } from '../lib/theme'
import { h } from './dom'

/** Sets the theme on the page and the browser bar, and remembers it. Unknown ids change nothing. */
export function applyTheme(id: ThemeId): boolean {
  if (!isTheme(id)) return false
  const root = document.documentElement
  if (id === DEFAULT_THEME) root.removeAttribute('data-theme')
  else root.dataset.theme = id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeById(id).bg)
  try {
    localStorage.setItem('theme', id)
  } catch {
    /* private mode: the choice just will not persist */
  }
  return true
}

/** The theme picker: one swatch per theme, as a radio group. */
export function renderThemePicker(t: UIStrings, current: ThemeId): HTMLElement {
  const panel = h(
    'div',
    { class: 'theme-panel', id: 'theme-panel', role: 'radiogroup', 'aria-label': t.themeAria, hidden: true },
    THEMES.map((theme) => {
      const swatch = h('span', { class: 'theme-swatch', 'aria-hidden': 'true' })
      // CSSOM, not a style attribute: the CSP blocks inline styles.
      swatch.style.setProperty('--s-bg', theme.bg)
      swatch.style.setProperty('--s-a', theme.accent)
      swatch.style.setProperty('--s-b', theme.accent2)
      const checked = theme.id === current
      return h(
        'button',
        { type: 'button', class: 'theme-option', role: 'radio', 'aria-checked': String(checked), tabindex: checked ? 0 : -1, 'data-theme': theme.id },
        swatch,
        theme.name[t.lang],
      )
    }),
  )
  return panel
}

export function mountThemePicker(button: HTMLButtonElement, panel: HTMLElement, t: UIStrings, opts: { onChange: (id: ThemeId) => void }): () => void {
  const options = () => [...panel.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
  const checked = () => options().find((o) => o.getAttribute('aria-checked') === 'true') ?? options()[0]!
  button.setAttribute('aria-controls', panel.id)
  button.setAttribute('aria-haspopup', 'true')

  const set = (open: boolean) => {
    panel.hidden = !open
    button.setAttribute('aria-expanded', String(open))
    button.setAttribute('aria-label', open ? t.themeClose : t.themeOpen)
    if (open) checked().focus()
  }
  set(false)

  const choose = (opt: HTMLButtonElement) => {
    const id = opt.dataset.theme
    if (!isTheme(id) || opt.getAttribute('aria-checked') === 'true') return
    for (const o of options()) {
      const on = o === opt
      o.setAttribute('aria-checked', String(on))
      o.tabIndex = on ? 0 : -1
    }
    applyTheme(id)
    opts.onChange(id)
  }

  const onButton = () => set(panel.hidden !== false)
  const onPanel = (e: Event) => {
    const opt = (e.target as Element).closest<HTMLButtonElement>('[role="radio"]')
    if (opt) choose(opt)
  }
  const onArrows = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const list = options()
    const i = list.indexOf(document.activeElement as HTMLButtonElement)
    list[(Math.max(0, i) + step + list.length) % list.length]!.focus()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !panel.hidden) {
      set(false)
      button.focus()
    }
  }
  const onOutside = (e: Event) => {
    const target = e.target as Node
    if (!panel.hidden && !panel.contains(target) && !button.contains(target)) set(false)
  }

  button.addEventListener('click', onButton)
  panel.addEventListener('click', onPanel)
  panel.addEventListener('keydown', onArrows)
  document.addEventListener('keydown', onKey)
  document.addEventListener('click', onOutside)
  return () => {
    button.removeEventListener('click', onButton)
    panel.removeEventListener('click', onPanel)
    panel.removeEventListener('keydown', onArrows)
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('click', onOutside)
  }
}
