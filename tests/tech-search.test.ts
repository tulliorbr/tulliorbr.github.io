// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mountTechSearch, renderTechInfo } from '../src/ui/tech-search'
import { UI } from '../src/i18n/ui'

const techs = [
  { id: 'react', name: 'React', group: 'Front-end', links: [] },
  { id: 'redis', name: 'Redis', group: 'Dados', links: [], note: 'Filas e cache' },
  { id: 'vue', name: 'Vue', group: 'Front-end', links: [] },
]

function setup() {
  document.body.replaceChildren()
  const onPick = vi.fn()
  const onQuery = vi.fn()
  const el = mountTechSearch(techs, [], UI.pt, { onPick, onQuery })
  document.body.append(el)
  const input = el.querySelector('input')!
  const type = (v: string) => {
    input.value = v
    input.dispatchEvent(new Event('input'))
  }
  const key = (k: string) => input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
  return { el, input, type, key, onPick, onQuery }
}

describe('technology search', () => {
  it('is an accessible combobox', () => {
    const { input, el } = setup()
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    const list = el.querySelector('[role="listbox"]')!
    expect(input.getAttribute('aria-controls')).toBe(list.id)
    expect(el.querySelector('label')?.textContent).toBe(UI.pt.techSearchLabel)
  })

  it('suggests matches while typing and reports the query', () => {
    const { el, input, type, onQuery } = setup()
    type('re')
    const options = [...el.querySelectorAll('[role="option"]')].map((o) => o.querySelector('.ts-name')?.textContent)
    expect(options).toEqual(['React', 'Redis'])
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(onQuery).toHaveBeenLastCalledWith('re', [0, 1])
  })

  it('picks with the keyboard', () => {
    const { input, type, key, onPick } = setup()
    type('re')
    key('ArrowDown')
    key('ArrowDown')
    expect(input.getAttribute('aria-activedescendant')).toMatch(/1$/)
    key('Enter')
    expect(onPick).toHaveBeenCalledWith(1)
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  it('picks the first match on Enter without moving', () => {
    const { type, key, onPick } = setup()
    type('vue')
    key('Enter')
    expect(onPick).toHaveBeenCalledWith(2)
  })

  it('picks with a tap', () => {
    const { el, type, onPick } = setup()
    type('filas')
    el.querySelector<HTMLElement>('[role="option"]')!.click()
    expect(onPick).toHaveBeenCalledWith(1)
  })

  it('says when nothing matches', () => {
    const { el, type } = setup()
    type('cobol')
    expect(el.textContent).toContain(UI.pt.techSearchEmpty)
  })

  it('clears with Escape', () => {
    const { input, type, key, onQuery } = setup()
    type('re')
    key('Escape')
    expect(input.value).toBe('')
    expect(onQuery).toHaveBeenLastCalledWith('', null)
  })

  it('renders typed text as text only', () => {
    const { el, type } = setup()
    type('<img src=x onerror=alert(1)>')
    expect(el.querySelector('img')).toBeNull()
  })
})

describe('network explainer', () => {
  it('is a toggle button that shows how to read the network', () => {
    const { button, panel } = renderTechInfo(UI.pt)
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.hidden).toBe(true)
    button.click()
    expect(panel.hidden).toBe(false)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(panel.textContent).toContain(UI.pt.techInfoTitle)
  })
})
