// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { groupCertifications, initials, parseIssued } from '../src/lib/certs'
import { recolorCertifications, renderCertifications } from '../src/ui/sections'
import { UI } from '../src/i18n/ui'

const cert = (name: string, issuer: string, issued: string, url: string | null = null) => ({ name, issuer, issued, url })
const certs = [
  cert('Python & MySQL', 'Udemy', 'Jul 2021', 'https://www.udemy.com/certificate/UC-1/'),
  cert('Estrutura de Dados', 'Hubla', 'Aug 2026'),
  cert('React com TypeScript', 'Alura', 'Aug 2022', 'https://cursos.alura.com.br/certificate/abc'),
  cert('ReactJS', 'Udemy', 'ago 2022'),
  cert('Sem data', 'Alura', ''),
]

describe('parseIssued', () => {
  it('reads the month and year LinkedIn gives, in English or Portuguese', () => {
    expect(parseIssued('Aug 2026')).toEqual({ year: 2026, month: 8 })
    expect(parseIssued('set de 2023')).toEqual({ year: 2023, month: 9 })
    expect(parseIssued('2019')).toEqual({ year: 2019, month: null })
  })
  it('returns null for anything else', () => {
    for (const bad of ['', 'ontem', '99999', '<b>2020</b>x']) expect(parseIssued(bad), bad).toBeNull()
  })
})

describe('initials', () => {
  it('uses the first letters of the first two words, or the first two letters', () => {
    expect(initials('Cisco Networking Academy')).toBe('CN')
    expect(initials('Udemy')).toBe('UD')
    expect(initials('  alura ')).toBe('AL')
    expect(initials('Amazon Web Services (AWS)')).toBe('AW')
  })
  it('keeps only letters and digits, so nothing odd reaches the badge', () => {
    expect(initials('<script>')).toBe('SC')
    expect(initials('🙂')).toBe('?')
    expect(initials('')).toBe('?')
  })
})

describe('groupCertifications', () => {
  const g = groupCertifications(certs)

  it('groups by year, newest first, with undated ones last', () => {
    expect(g.years.map((y) => y.year)).toEqual([2026, 2022, 2021, null])
    expect(g.years[1]!.items.map((c) => c.name)).toEqual(['React com TypeScript', 'ReactJS'])
  })

  it('counts institutions, most certificates first, and finds the first year', () => {
    expect(g.issuers).toEqual([
      { name: 'Alura', count: 2 },
      { name: 'Udemy', count: 2 },
      { name: 'Hubla', count: 1 },
    ])
    expect(g.since).toBe(2021)
    expect(g.total).toBe(5)
  })

  it('handles an empty list', () => {
    expect(groupCertifications([])).toEqual({ years: [], issuers: [], since: null, total: 0 })
  })
})

describe('renderCertifications', () => {
  const t = UI.pt
  const el = renderCertifications(certs, t)!
  const rows = () => [...el.querySelectorAll<HTMLElement>('.cert')]
  const visible = () => rows().filter((r) => !r.hidden && !r.closest('[hidden]'))

  it('shows the totals, a year per group and every certificate', () => {
    expect(el.textContent).toContain(t.certStats(5, 3, 2021))
    expect([...el.querySelectorAll('.cert-year')].map((y) => y.textContent)).toEqual(['2026', '2022', '2021', t.certUndated])
    expect(rows()).toHaveLength(5)
    expect(el.textContent).toContain('ago 2026')
    expect(el.querySelector('.card')).toBeNull()
  })

  it('links only safe certificate URLs, in a new tab', () => {
    const links = [...el.querySelectorAll<HTMLAnchorElement>('a.cert-link')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://cursos.alura.com.br/certificate/abc', 'https://www.udemy.com/certificate/UC-1/'])
    for (const a of links) {
      expect(a.getAttribute('rel')).toBe('noopener noreferrer')
      expect(a.getAttribute('aria-label')).toMatch(/^ver certificado: /i)
    }
    const evil = renderCertifications([cert('X', 'Y', '2020', 'javascript:alert(1)')], t)!
    expect(evil.querySelector('a')).toBeNull()
  })

  it('gives each institution its own badge color', () => {
    const row = (issuer: string) => rows().find((r) => r.dataset.issuer === issuer)!
    expect(row('Udemy').querySelector('.cert-badge')!.textContent).toBe('UD')
    // The badge takes --c from its row.
    expect(row('Udemy').style.getPropertyValue('--c')).toMatch(/^#[0-9a-f]{6}$/i)
    expect(row('Udemy').style.getPropertyValue('--c')).not.toBe(row('Alura').style.getPropertyValue('--c'))
  })

  it('filters by institution and back to all, keeping aria-pressed in sync', () => {
    const chips = [...el.querySelectorAll<HTMLButtonElement>('.cert-filter button')]
    expect(chips.map((c) => c.dataset.issuer ?? '')).toEqual(['', 'Alura', 'Udemy', 'Hubla'])
    expect(chips[0]!.getAttribute('aria-pressed')).toBe('true')
    chips[2]!.click()
    expect(visible().map((r) => r.dataset.issuer)).toEqual(['Udemy', 'Udemy'])
    expect(chips[2]!.getAttribute('aria-pressed')).toBe('true')
    expect(chips[0]!.getAttribute('aria-pressed')).toBe('false')
    // Years left without a visible certificate hide too.
    expect([...el.querySelectorAll<HTMLElement>('.cert-group')].filter((g) => !g.hidden).map((g) => g.dataset.year)).toEqual(['2022', '2021'])
    chips[0]!.click()
    expect(visible()).toHaveLength(5)
  })

  it('renders hostile scraped text as text', () => {
    const XSS = '<img src=x onerror="window.__pwned=1">'
    const hostile = renderCertifications([cert(XSS, XSS, 'Aug 2022')], t)!
    expect(hostile.querySelector('img,script')).toBeNull()
    expect(hostile.textContent).toContain('onerror')
  })

  it('has nothing to show without certificates, and speaks English', () => {
    expect(renderCertifications([], t)).toBeNull()
    expect(renderCertifications(certs, UI.en)!.textContent).toContain('Aug 2026')
  })
})

describe('recolorCertifications', () => {
  it('repaints badges and filters with the colors of the new theme', () => {
    document.documentElement.removeAttribute('style')
    const el = renderCertifications(certs, UI.pt)!
    document.documentElement.style.setProperty('--g1', '#0a0b0c')
    recolorCertifications(el)
    const alura = [...el.querySelectorAll<HTMLElement>('[data-issuer="Alura"]')]
    expect(alura.length).toBe(3)
    for (const a of alura) expect(a.style.getPropertyValue('--c')).toBe('#0a0b0c')
    document.documentElement.removeAttribute('style')
  })
})
