import type { UIStrings } from '../i18n/ui'
import { h } from './dom'

/** Full screen section menu for phones, where the top links do not fit. */
export function renderMenu(items: { id: string; label: string }[], t: UIStrings): HTMLElement {
  const panel = h(
    'nav',
    { class: 'mnav', id: 'mnav', 'aria-label': t.navAria, hidden: true },
    h(
      'ol',
      {},
      items.map((it, i) => {
        const a = h('a', { class: 'mnav-link' }, h('span', { class: 'mnav-num', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')), it.label)
        a.setAttribute('href', `#${it.id}`)
        const li = h('li', {}, a)
        li.style.setProperty('--i', String(i))
        return li
      }),
    ),
  )
  return panel
}

export function mountMenu(button: HTMLButtonElement, panel: HTMLElement, t: UIStrings): () => void {
  button.setAttribute('aria-controls', panel.id)
  const set = (open: boolean) => {
    panel.hidden = !open
    button.setAttribute('aria-expanded', String(open))
    button.setAttribute('aria-label', open ? t.menuClose : t.menuOpen)
    document.documentElement.classList.toggle('menu-open', open)
  }
  set(false)
  const onButton = () => set(panel.hidden !== false)
  const onPanel = (e: Event) => {
    if ((e.target as Element).closest('a')) set(false)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !panel.hidden) {
      set(false)
      button.focus()
    }
  }
  button.addEventListener('click', onButton)
  panel.addEventListener('click', onPanel)
  document.addEventListener('keydown', onKey)
  return () => {
    button.removeEventListener('click', onButton)
    panel.removeEventListener('click', onPanel)
    document.removeEventListener('keydown', onKey)
    document.documentElement.classList.remove('menu-open')
  }
}
