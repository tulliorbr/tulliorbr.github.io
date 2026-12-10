// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { mountMenu, renderMenu } from '../src/ui/menu'
import { UI } from '../src/i18n/ui'

const items = [
  { id: 'sobre', label: 'Sobre' },
  { id: 'projetos', label: '<b>Projetos</b>' },
]

function setup() {
  document.body.replaceChildren()
  const button = document.body.appendChild(document.createElement('button'))
  const panel = document.body.appendChild(renderMenu(items, UI.pt))
  mountMenu(button, panel, UI.pt)
  return { button, panel }
}

describe('mobile menu', () => {
  beforeEach(() => document.documentElement.classList.remove('menu-open'))

  it('renders one link per section, as text', () => {
    const panel = renderMenu(items, UI.pt)
    const links = [...panel.querySelectorAll('a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#sobre', '#projetos'])
    expect(panel.querySelector('b')).toBeNull()
    expect(panel.hidden).toBe(true)
  })

  it('opens and closes from the button, keeping aria in sync', () => {
    const { button, panel } = setup()
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.getAttribute('aria-controls')).toBe(panel.id)
    button.click()
    expect(panel.hidden).toBe(false)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.getAttribute('aria-label')).toBe(UI.pt.menuClose)
    expect(document.documentElement.classList.contains('menu-open')).toBe(true)
    button.click()
    expect(panel.hidden).toBe(true)
    expect(document.documentElement.classList.contains('menu-open')).toBe(false)
  })

  it('closes after choosing a section', () => {
    const { button, panel } = setup()
    button.click()
    panel.querySelector('a')!.click()
    expect(panel.hidden).toBe(true)
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes with Escape and gives focus back to the button', () => {
    const { button, panel } = setup()
    button.click()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(panel.hidden).toBe(true)
    expect(document.activeElement).toBe(button)
  })
})
