import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { UI } from '../src/i18n/ui'

const root = join(__dirname, '..')
const main = readFileSync(join(root, 'src/main.ts'), 'utf8')
const html = readFileSync(join(root, 'index.html'), 'utf8')

describe('browser tab', () => {
  it('keeps the page title when the visitor switches tabs', () => {
    expect(main).not.toMatch(/visibilitychange/)
    expect(main).not.toMatch(/tabAway/)
    for (const lang of ['pt', 'en'] as const) expect(UI[lang]).not.toHaveProperty('tabAway')
  })

  it('has a vector favicon plus PNG fallbacks and an Apple touch icon', () => {
    const icons = [...html.matchAll(/<link rel="(icon|apple-touch-icon)" href="\.\/([\w.-]+)"([^>]*)>/g)].map((m) => ({ rel: m[1], file: m[2], rest: m[3] }))
    expect(icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ rel: 'icon', file: 'favicon.svg' }),
        expect.objectContaining({ rel: 'icon', file: 'favicon-32.png' }),
        expect.objectContaining({ rel: 'apple-touch-icon', file: 'apple-touch-icon.png' }),
      ]),
    )
    for (const i of icons) expect(existsSync(join(root, 'public', i.file!)), i.file).toBe(true)
  })

  it('keeps the SVG favicon static and safe', () => {
    const svg = readFileSync(join(root, 'public/favicon.svg'), 'utf8')
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64"/)
    expect(svg).not.toMatch(/<script|on\w+=|href=|<foreignObject|<image/i)
  })
})
