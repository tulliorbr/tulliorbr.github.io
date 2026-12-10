import type { UIStrings } from '../i18n/ui'
import type { Project, Technology } from '../lib/schema'
import { searchTechs } from '../lib/search'
import { h } from './dom'

type Handlers = {
  /** A technology was chosen from the suggestions. */
  onPick: (index: number) => void
  /** The query changed: the matching indices, or null when the box is empty. */
  onQuery: (query: string, indices: number[] | null) => void
}

const MAX_OPTIONS = 8

/**
 * Search box for the technologies: an accessible combobox (ARIA 1.2 pattern) that matches
 * names, areas, notes and projects. Everything is rendered as text, never as markup.
 */
export function mountTechSearch(
  techs: Pick<Technology, 'id' | 'name' | 'group' | 'note'>[],
  projects: Pick<Project, 'name' | 'technologies'>[],
  t: UIStrings,
  on: Handlers,
): HTMLElement {
  const listId = 'tech-search-list'
  const input = h('input', {
    id: 'tech-search',
    type: 'search',
    class: 'ts-input',
    role: 'combobox',
    autocomplete: 'off',
    spellcheck: 'false',
    enterkeyhint: 'search',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': listId,
    placeholder: t.techSearchPlaceholder,
  })
  const list = h('ul', { id: listId, class: 'ts-list', role: 'listbox', 'aria-label': t.techSearchLabel, hidden: '' })
  const status = h('p', { class: 'ts-status', role: 'status' })
  const root = h(
    'div',
    { class: 'tech-search' },
    h('label', { for: 'tech-search', class: 'ts-label' }, t.techSearchLabel),
    h('div', { class: 'ts-field' }, h('span', { class: 'ts-icon', 'aria-hidden': 'true' }, '⌕'), input),
    list,
    status,
  )

  let hits: number[] = []
  let active = -1

  const setOpen = (open: boolean) => {
    list.hidden = !open
    input.setAttribute('aria-expanded', String(open))
    if (!open) setActive(-1)
  }
  const setActive = (k: number) => {
    active = k
    list.querySelectorAll('[role="option"]').forEach((o, j) => o.setAttribute('aria-selected', String(j === k)))
    if (k >= 0) {
      input.setAttribute('aria-activedescendant', `${listId}-${k}`)
      list.children[k]?.scrollIntoView?.({ block: 'nearest' })
    } else input.removeAttribute('aria-activedescendant')
  }
  const pick = (k: number) => {
    const i = hits[k]
    if (i === undefined) return
    input.value = techs[i]!.name
    setOpen(false)
    status.textContent = ''
    on.onPick(i)
  }

  const update = () => {
    const q = input.value
    const found = searchTechs(techs, projects, q)
    hits = found.map((f) => f.index)
    list.replaceChildren(
      ...found.slice(0, MAX_OPTIONS).map((f, k) =>
        h(
          'li',
          { id: `${listId}-${k}`, role: 'option', 'aria-selected': 'false', class: 'ts-option' },
          h('span', { class: 'ts-name' }, techs[f.index]!.name),
          h('span', { class: 'ts-why' }, f.why ?? techs[f.index]!.group),
        ),
      ),
    )
    const empty = !!q.trim() && !hits.length
    status.textContent = !q.trim() ? '' : empty ? t.techSearchEmpty : t.techSearchCount(hits.length)
    setOpen(hits.length > 0)
    on.onQuery(q.trim() ? q : '', q.trim() ? hits : null)
  }

  input.addEventListener('input', update)
  input.addEventListener('keydown', (e) => {
    const shown = list.children.length
    if (e.key === 'ArrowDown' && shown) {
      e.preventDefault()
      if (list.hidden) setOpen(true)
      setActive((active + 1) % shown)
    } else if (e.key === 'ArrowUp' && shown) {
      e.preventDefault()
      setActive(active <= 0 ? shown - 1 : active - 1)
    } else if (e.key === 'Enter') {
      if (!hits.length) return
      e.preventDefault()
      pick(active >= 0 ? active : 0)
    } else if (e.key === 'Escape') {
      input.value = ''
      update()
    }
  })
  // pointerdown keeps focus in the input, so the list does not close before the tap lands.
  list.addEventListener('pointerdown', (e) => e.preventDefault())
  list.addEventListener('click', (e) => {
    const option = (e.target as HTMLElement).closest('[role="option"]')
    if (option) pick([...list.children].indexOf(option))
  })
  input.addEventListener('blur', () => setOpen(false))
  input.addEventListener('focus', () => {
    if (hits.length && input.value.trim()) setOpen(true)
  })
  return root
}

/** "How to read it" toggle: a small button and the explanation it opens. */
export function renderTechInfo(t: UIStrings): { button: HTMLButtonElement; panel: HTMLElement } {
  const panel = h(
    'div',
    { id: 'tech-info', class: 'tech-info', hidden: '' },
    h('p', { class: 'tech-info-title' }, t.techInfoTitle),
    h('ul', {}, t.techInfoBody.map((line) => h('li', {}, line))),
    h('button', { type: 'button', class: 'tech-info-close' }, t.techInfoClose),
  )
  const button = h(
    'button',
    { type: 'button', class: 'tech-info-btn', 'aria-expanded': 'false', 'aria-controls': 'tech-info' },
    h('span', { class: 'tech-info-icon', 'aria-hidden': 'true' }, '?'),
    t.techInfoButton,
  )
  const toggle = (open: boolean) => {
    panel.hidden = !open
    button.setAttribute('aria-expanded', String(open))
  }
  button.addEventListener('click', () => toggle(panel.hidden !== false))
  panel.querySelector('.tech-info-close')!.addEventListener('click', () => {
    toggle(false)
    button.focus()
  })
  return { button, panel }
}
