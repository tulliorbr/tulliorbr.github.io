// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_THEME, THEMES, isTheme, pickTheme } from '../src/lib/theme'
import { applyTheme, mountThemePicker, renderThemePicker } from '../src/ui/theme'
import { UI } from '../src/i18n/ui'

const root = join(__dirname, '..')
const css = readFileSync(join(root, 'src/styles.css'), 'utf8')
const html = readFileSync(join(root, 'index.html'), 'utf8')
const boot = readFileSync(join(root, 'public/theme-boot.js'), 'utf8')

/** Custom properties declared in the CSS block of one theme. */
function themeVars(id: string): Record<string, string> {
  const selector = id === DEFAULT_THEME ? /:root\s*\{([^}]*)\}/ : new RegExp(`:root\\[data-theme="${id}"\\]\\s*\\{([^}]*)\\}`)
  const body = css.match(selector)?.[1] ?? ''
  return Object.fromEntries([...body.matchAll(/(--[\w-]+|color-scheme)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
}

describe('theme list', () => {
  it('has several themes with unique ids, names in both languages and the current look as default', () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(5)
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length)
    expect(THEMES[0]!.id).toBe(DEFAULT_THEME)
    expect(THEMES.some((t) => t.scheme === 'light')).toBe(true)
    for (const t of THEMES) {
      expect(t.id).toMatch(/^[a-z]+$/)
      expect(t.name.pt.length).toBeGreaterThan(1)
      expect(t.name.en.length).toBeGreaterThan(1)
    }
  })

  it('accepts only known ids', () => {
    expect(isTheme('dia')).toBe(true)
    for (const bad of ['', 'DIA', 'dia ', '"><img src=x onerror=alert(1)>', null, undefined, 3, '__proto__', 'constructor']) expect(isTheme(bad)).toBe(false)
  })

  it('uses the saved theme, else the light one for people who prefer light, else the default', () => {
    expect(pickTheme({ stored: 'oceano', prefersLight: true })).toBe('oceano')
    expect(pickTheme({ stored: null, prefersLight: true })).toBe('dia')
    expect(pickTheme({ stored: null, prefersLight: false })).toBe(DEFAULT_THEME)
    expect(pickTheme({ stored: 'hacker', prefersLight: false })).toBe(DEFAULT_THEME)
  })
})

describe('theme styles', () => {
  it('gives every theme its own colors in the CSS, matching the browser bar and the swatch', () => {
    for (const t of THEMES) {
      const v = themeVars(t.id)
      expect(v['--bg'], t.id).toBe(t.bg)
      expect(v['--honey'], t.id).toBe(t.accent)
      expect(v['color-scheme'], t.id).toBe(t.scheme)
      for (const key of ['--bg-2', '--ink', '--soft', '--faint', '--neuro', '--violet', '--rose', '--ok']) expect(v[key], `${t.id} ${key}`).toBeTruthy()
      for (let g = 1; g <= 7; g++) expect(v[`--g${g}`], `${t.id} --g${g}`).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('has no color of the default theme hard coded outside it, so every theme reaches the whole page', () => {
    const outside = css.replace(/:root\s*\{[^}]*\}/, '').replace(/:root\[data-theme="[a-z]+"\]\s*\{[^}]*\}/g, '')
    for (const old of ['227, 168, 87', '182, 155, 255', '124, 242, 255', '13, 11, 20', '19, 16, 29', '243, 237, 228', '255, 143, 171', '125, 255, 178', '#7dffb2', '#f3ede4'])
      expect(outside, old).not.toContain(old)
  })
})

describe('boot script', () => {
  const run = (stored: string | null, prefersLight = false, throws = false) => {
    const el = document.createElement('html')
    const meta = document.createElement('meta')
    runInNewContext(boot, {
      document: { documentElement: el, querySelector: () => meta },
      localStorage: {
        getItem: () => {
          if (throws) throw new Error('private mode')
          return stored
        },
      },
      matchMedia: (q: string) => ({ matches: prefersLight && q.includes('light') }),
    })
    return { theme: el.getAttribute('data-theme'), color: meta.getAttribute('content') }
  }

  it('knows the same themes and colors as the site', () => {
    for (const t of THEMES) {
      expect(boot).toContain(`'${t.id}'`)
      expect(boot).toContain(`'${t.bg}'`)
    }
  })

  it('applies the saved theme before the first paint, and the light one for light lovers', () => {
    expect(run('floresta')).toEqual({ theme: 'floresta', color: THEMES.find((t) => t.id === 'floresta')!.bg })
    expect(run(null, true).theme).toBe('dia')
    expect(run(null).theme).toBeNull()
  })

  it('ignores anything that is not a known theme and survives blocked storage', () => {
    expect(run('"><script>alert(1)</script>').theme).toBeNull()
    expect(run('__proto__').theme).toBeNull()
    expect(run('dia', false, true).theme).toBeNull()
  })

  it('is a plain external file: no inline script, eval or HTML injection', () => {
    expect(html).toMatch(/<script src="\.\/theme-boot\.js"><\/script>\s*[\s\S]*<\/head>/)
    expect(html).not.toMatch(/<script>(?!<)/)
    expect(boot).not.toMatch(/innerHTML|eval\(|Function\(|document\.write/)
  })
})

describe('theme picker', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme')
    document.head.innerHTML = '<meta name="theme-color" content="#000000">'
    document.body.replaceChildren()
    localStorage.clear()
  })

  function setup(current = DEFAULT_THEME, onChange = vi.fn()) {
    const button = document.body.appendChild(document.createElement('button'))
    const panel = document.body.appendChild(renderThemePicker(UI.pt, current))
    const destroy = mountThemePicker(button, panel, UI.pt, { onChange })
    const options = [...panel.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
    return { button, panel, options, onChange, destroy }
  }

  it('lists every theme as a radio option with its name as text', () => {
    const { panel, options } = setup('oceano')
    expect(panel.getAttribute('role')).toBe('radiogroup')
    expect(panel.hidden).toBe(true)
    expect(options.map((o) => o.dataset.theme)).toEqual(THEMES.map((t) => t.id))
    expect(options.map((o) => o.textContent)).toEqual(THEMES.map((t) => t.name.pt))
    expect(options.filter((o) => o.getAttribute('aria-checked') === 'true').map((o) => o.dataset.theme)).toEqual(['oceano'])
    expect(renderThemePicker(UI.en, 'dia').textContent).toContain(THEMES.find((t) => t.id === 'dia')!.name.en)
  })

  it('opens from the button with aria in sync and focus on the current theme', () => {
    const { button, panel, options } = setup('floresta')
    expect(button.getAttribute('aria-controls')).toBe(panel.id)
    expect(button.getAttribute('aria-label')).toBe(UI.pt.themeOpen)
    button.click()
    expect(panel.hidden).toBe(false)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(options.find((o) => o.dataset.theme === 'floresta'))
    button.click()
    expect(panel.hidden).toBe(true)
  })

  it('applies, saves and reports the chosen theme', () => {
    const { button, options, onChange } = setup()
    button.click()
    options.find((o) => o.dataset.theme === 'dia')!.click()
    expect(document.documentElement.dataset.theme).toBe('dia')
    expect(localStorage.getItem('theme')).toBe('dia')
    expect(document.querySelector('meta[name="theme-color"]')!.getAttribute('content')).toBe(THEMES.find((t) => t.id === 'dia')!.bg)
    expect(options.find((o) => o.dataset.theme === 'dia')!.getAttribute('aria-checked')).toBe('true')
    expect(onChange).toHaveBeenCalledWith('dia')
  })

  it('does nothing when the current theme is chosen again', () => {
    const { button, options, onChange } = setup('oceano')
    button.click()
    options.find((o) => o.dataset.theme === 'oceano')!.click()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('moves between themes with the arrow keys and closes with Escape, returning focus', () => {
    const { button, panel, options } = setup()
    button.click()
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(options[1])
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    expect(document.activeElement).toBe(options.at(-1))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(panel.hidden).toBe(true)
    expect(document.activeElement).toBe(button)
  })

  it('closes when clicking outside', () => {
    const { button, panel } = setup()
    button.click()
    document.body.click()
    expect(panel.hidden).toBe(true)
  })

  it('removes its listeners on destroy', () => {
    const { button, panel, destroy } = setup()
    destroy()
    button.click()
    expect(panel.hidden).toBe(true)
  })
})

describe('applyTheme', () => {
  it('refuses unknown themes without touching the page', () => {
    document.documentElement.dataset.theme = 'oceano'
    expect(applyTheme('<b>x</b>' as never)).toBe(false)
    expect(document.documentElement.dataset.theme).toBe('oceano')
  })

  it('uses the default look with no attribute at all', () => {
    applyTheme(DEFAULT_THEME)
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })
})

describe('header', () => {
  it('has the theme button next to the language button and the menu', () => {
    const order = ['data-lang', 'data-theme-btn', 'data-menu'].map((a) => html.indexOf(a))
    expect(order.every((i) => i > 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(html).toMatch(/<button[^>]*data-theme-btn[^>]*aria-haspopup="true"/)
  })

  it('has the theme strings in both languages', () => {
    for (const lang of ['pt', 'en'] as const) {
      expect(UI[lang].themeOpen).toBeTruthy()
      expect(UI[lang].themeClose).toBeTruthy()
      expect(UI[lang].themeAria).toBeTruthy()
    }
  })
})

describe('technology colors follow the theme', () => {
  beforeEach(() => document.documentElement.removeAttribute('style'))

  it('reads the group colors from the theme variables', async () => {
    const { groupColors } = await import('../src/ui/neural/palette')
    document.documentElement.style.setProperty('--g1', '#112233')
    document.documentElement.style.setProperty('--g2', '#445566')
    const c = groupColors(['dados', 'front'])
    expect(c('dados')).toBe('#112233')
    expect(c('front')).toBe('#445566')
  })

  it('falls back to the default palette when a variable is missing or is not a plain hex color', async () => {
    const { groupColors } = await import('../src/ui/neural/palette')
    document.documentElement.style.setProperty('--g1', 'url(https://evil.example/x)')
    expect(groupColors(['a'])('a')).toMatch(/^#[0-9a-f]{6}$/i)
    expect(groupColors(['a'])('a')).not.toContain('evil')
  })

  it('gives the canvas the theme ink, with a safe fallback', async () => {
    const { themeColor } = await import('../src/ui/neural/palette')
    document.documentElement.style.setProperty('--ink', '#1d1a24')
    expect(themeColor('--ink', '#ffffff')).toBe('#1d1a24')
    document.documentElement.style.setProperty('--ink', 'url(https://evil.example/x)')
    expect(themeColor('--ink', '#ffffff')).toBe('#ffffff')
  })
})

describe('technology list recolor', () => {
  it('repaints each group with the colors of the new theme, in place', async () => {
    const { renderTechList, recolorTechList } = await import('../src/ui/sections')
    const techs = [
      { id: 'react', name: 'React', group: 'Front-end', links: [] },
      { id: 'sql', name: 'SQL', group: 'Dados', links: [] },
    ]
    document.documentElement.removeAttribute('style')
    const list = renderTechList(techs as never, [], UI.pt)
    document.documentElement.style.setProperty('--g1', '#010203')
    document.documentElement.style.setProperty('--g2', '#040506')
    recolorTechList(list)
    const colors = [...list.querySelectorAll<HTMLElement>('.tech-group')].map((g) => g.style.getPropertyValue('--c'))
    expect(colors).toEqual(['#010203', '#040506'])
  })
})
