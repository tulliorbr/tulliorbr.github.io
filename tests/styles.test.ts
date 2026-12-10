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
  it('does not paint the first letter of the bio in another color', () => {
    expect(css).not.toMatch(/about-text[^{]*::first-letter/)
  })
})
