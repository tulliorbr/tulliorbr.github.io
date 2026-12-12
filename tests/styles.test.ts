import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const css = readFileSync(join(__dirname, '../src/styles.css'), 'utf8')
const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((m) => m[1]!.includes(selector)).map((m) => m[2]!)

describe('styles', () => {
  it('never scales the cursor ring with CSS: it is positioned with transform, and scale would shrink the offset too', () => {
    for (const body of rules('.cursor-ring')) expect(body).not.toMatch(/(^|[;\s])(scale|transform|translate)\s*:/)
  })
  it('shows the profile photo in full color', () => {
    for (const body of rules('.about-photo')) expect(body).not.toMatch(/grayscale/)
  })
  it('keeps the gold ring over the profile photo from blocking the click that enlarges it', () => {
    expect(css).toMatch(/\.about-photo::after\s*\{[^}]*pointer-events:\s*none/)
    expect(css).toMatch(/\.about-photo \.shot-open\s*\{[^}]*height:\s*100%/)
  })
  it('does not paint the first letter of the bio in another color', () => {
    expect(css).not.toMatch(/about-text[^{]*::first-letter/)
  })
  it('has no TR monogram and centers the header controls', () => {
    const html = readFileSync(join(__dirname, '../index.html'), 'utf8')
    expect(html).not.toMatch(/monogram/)
    expect(css).not.toMatch(/\.monogram/)
    expect(rules('.nav ').concat(rules('.nav{')).some((b) => /justify-content:\s*center/.test(b)) || /\.nav\s*\{[^}]*justify-content:\s*center/.test(css)).toBe(true)
  })
  it('shows the "how to read the network" explanation only in the network view', () => {
    const hidden = rules('.neural[data-view="list"] .tech-info').join(' ')
    expect(css).toMatch(/\.neural\[data-view="list"\] \.tech-info-btn[^{]*\{[^}]*display:\s*none/)
    expect(css).toMatch(/\.neural\[data-view="list"\] \.tech-info[,\s{][^{]*\{[^}]*display:\s*none/)
    expect(hidden).toMatch(/display:\s*none/)
  })
  // Everything from the touch-only block on (hover: none) to the end of the file.
  const touch = () => css.slice(css.indexOf('@media (hover: none) {'))

  it('aligns the resume section to the left, like every other section', () => {
    for (const body of rules('.resume ')) expect(body).not.toMatch(/text-align:\s*center/)
    expect(css).toMatch(/\.resume\s*\{[^}]*text-align:\s*left/)
    expect(css).not.toMatch(/\.resume-(title|note)\s*\{[^}]*margin:[^;]*auto/)
  })

  it('fades the page under the fixed header controls on phones, without catching taps', () => {
    const scrim = /body::before\s*\{([^}]*)\}/.exec(css.slice(css.lastIndexOf('/* ---------- phones: touch first')))
    expect(scrim).not.toBeNull()
    expect(scrim![1]).toMatch(/position:\s*fixed/)
    expect(scrim![1]).toMatch(/pointer-events:\s*none/)
  })

  it('does not leave hover effects stuck after a tap on touch screens', () => {
    const t = touch()
    expect(t).toMatch(/\.project:hover \.project-name\s*\{[^}]*transform:\s*none/)
    expect(t).toMatch(/\.cert:hover \.cert-badge\s*\{[^}]*transform:\s*none/)
  })

  it('keeps text at 12px or more and tap targets at 44px on phones', () => {
    const p = css.slice(css.lastIndexOf('/* ---------- phones: touch first'))
    for (const sel of ['.cert-badge', '.ts-label', '.contact-label', '.social-name', '.theme-option', '.neural-legend'])
      expect(p, sel).toMatch(new RegExp(`\\${sel}[^{]*\\{[^}]*font-size:\\s*0\\.78rem`))
    expect(p).toMatch(/\.tech-jump, \.neural-cap-link\s*\{[^}]*min-height:\s*44px/)
    expect(p).toMatch(/\.study-school a, \.company-name a\s*\{[^}]*min-height:\s*44px/)
  })
  it('sizes taps for fingers on any touch screen, including a phone in landscape', () => {
    const start = css.indexOf('@media (pointer: coarse) {')
    expect(start).toBeGreaterThan(-1)
    const block = css.slice(start)
    for (const sel of ['.nav-link', '.lang', '.theme-btn', '.cert-filter button', '.cert-link', '.foot-pet', '.foot-consent', '.consent-actions button', '.tech-jump', '.neural-cap-link'])
      expect(block, sel).toContain(sel)
    expect(block).toMatch(/min-height:\s*44px/)
  })
  it('keeps the close buttons of the Froid file and the image viewer above their content', () => {
    for (const sel of ['.pet-close {', '.lightbox-close {']) {
      const body = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)))
      expect(body, sel).toMatch(/z-index:\s*[1-9]/)
    }
  })
})
