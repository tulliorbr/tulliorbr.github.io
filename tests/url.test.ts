import { describe, expect, it } from 'vitest'
import { safeHttpsUrl, isLinkedinImage } from '../src/lib/url'

describe('safeHttpsUrl', () => {
  it('accepts https URLs', () => {
    expect(safeHttpsUrl('https://github.com/x')).toBe('https://github.com/x')
  })
  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://example.com',
    'vbscript:x',
    '//evil.com',
    'not a url',
    'https://user:pass@evil.com',
    '',
  ])('rejects %s', (u) => {
    expect(safeHttpsUrl(u)).toBeNull()
  })
  it('rejects non strings', () => {
    expect(safeHttpsUrl(null)).toBeNull()
    expect(safeHttpsUrl({})).toBeNull()
  })
  it('rejects absurdly long URLs', () => {
    expect(safeHttpsUrl('https://a.com/' + 'a'.repeat(3000))).toBeNull()
  })
})

describe('isLinkedinImage', () => {
  it('accepts LinkedIn media CDN', () => {
    expect(isLinkedinImage('https://media.licdn.com/dms/image/x.jpg')).toBe(true)
  })
  it.each([
    'https://media.licdn.com.evil.com/x.jpg',
    'https://evil.com/media.licdn.com/x.jpg',
    'http://media.licdn.com/x.jpg',
    'https://licdn.com@evil.com/x.jpg',
  ])('rejects %s', (u) => {
    expect(isLinkedinImage(u)).toBe(false)
  })
})
