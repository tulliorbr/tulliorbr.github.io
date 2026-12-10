import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CSP, injectCsp } from '../src/lib/csp'

const root = join(__dirname, '..')
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]))
const clientFiles = walk(join(root, 'src/ui')).concat(join(root, 'src/main.ts'))

describe('content security policy', () => {
  it('forbids inline scripts and every remote script but Google Tag Manager', () => {
    expect(CSP).toMatch(/script-src 'self' https:\/\/www\.googletagmanager\.com(;|$)/)
    expect(CSP).not.toContain('unsafe-inline')
    expect(CSP).not.toContain('unsafe-eval')
    expect(CSP).toContain("object-src 'none'")
    expect(CSP).toContain("base-uri 'self'")
    expect(CSP).toContain("form-action 'none'")
    expect(CSP).toContain("connect-src 'self' ")
  })
  it('is injected right after <head>', () => {
    const out = injectCsp('<html><head><title>x</title></head></html>')
    expect(out).toMatch(/<head>\s*<meta http-equiv="Content-Security-Policy" content="[^"]+">/)
    expect(out).toContain('name="referrer" content="strict-origin-when-cross-origin"')
  })
})

describe('client code hygiene', () => {
  it.each(clientFiles.map((f) => [f.replace(root, ''), f]))('%s never uses HTML injection sinks', (_n, f) => {
    const src = readFileSync(f, 'utf8')
    expect(src).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/)
  })
  it.each(clientFiles.map((f) => [f.replace(root, ''), f]))('%s never touches secrets or node APIs', (_n, f) => {
    const src = readFileSync(f, 'utf8')
    expect(src).not.toMatch(/APIFY|process\.env|node:/)
  })
})
