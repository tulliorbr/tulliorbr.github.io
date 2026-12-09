import { describe, expect, it } from 'vitest'
import { cleanText, pdfSafe, hasDash } from '../src/lib/text'

describe('cleanText', () => {
  it('returns empty string for non strings', () => {
    expect(cleanText(undefined)).toBe('')
    expect(cleanText(null)).toBe('')
    expect(cleanText(42)).toBe('')
    expect(cleanText({ toString: () => 'x' })).toBe('')
  })

  it('removes em and en dashes (no travessões anywhere)', () => {
    expect(cleanText('Dados — IA')).toBe('Dados, IA')
    expect(cleanText('2019–2024')).toBe('2019 a 2024')
    expect(cleanText('2019 – 2024')).toBe('2019 a 2024')
    expect(cleanText('– item')).toBe('• item')
    expect(cleanText('pré—processo')).toBe('pré-processo')
    expect(hasDash(cleanText('a — b – c ― d ‒ e'))).toBe(false)
  })

  it('strips control characters but keeps line breaks', () => {
    expect(cleanText('a\u0000b\u0007c\r\nd')).toBe('abc\nd')
  })

  it('strips bidi override characters used for spoofing', () => {
    expect(cleanText('abc\u202Edef\u2066')).toBe('abcdef')
  })

  it('collapses whitespace and excessive blank lines', () => {
    expect(cleanText('  a   b  \n\n\n\n  c  ')).toBe('a b\n\nc')
  })

  it('caps length', () => {
    const out = cleanText('x'.repeat(50), 10)
    expect(out.length).toBe(10)
    expect(out.endsWith('…')).toBe(true)
  })
})

describe('pdfSafe', () => {
  it('keeps Portuguese accents and common punctuation', () => {
    expect(pdfSafe('Ação, coração “ótimo” • é')).toBe('Ação, coração “ótimo” • é')
  })
  it('removes characters the standard PDF font cannot draw', () => {
    expect(pdfSafe('Oi 🐶 mundo 漢')).toBe('Oi mundo')
  })
})
