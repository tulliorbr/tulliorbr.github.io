// Every dash-like character that reads as a "travessão" in Portuguese typography.
const DASHES = /[\u2012\u2013\u2014\u2015\u2E3A\u2E3B\uFE58\uFE63]/
const DASHES_G = new RegExp(DASHES.source, 'g')

export function hasDash(s: string): boolean {
  return DASHES.test(s)
}

function stripDashes(s: string): string {
  return s
    .replace(new RegExp(`(\\d)\\s*${DASHES.source}\\s*(\\d)`, 'g'), '$1 a $2')
    .replace(new RegExp(`^(\\s*)${DASHES.source}\\s*`, 'gm'), '$1• ')
    .replace(new RegExp(`\\s+${DASHES.source}\\s+`, 'g'), ', ')
    .replace(DASHES_G, '-')
}

// C0/C1 controls except \n, plus bidi overrides/isolates and zero width chars.
const INVISIBLE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g

export function cleanText(input: unknown, max = 2000): string {
  if (typeof input !== 'string') return ''
  let s = input.normalize('NFC').replace(/\r\n?/g, '\n').replace(INVISIBLE, '')
  s = stripDashes(s)
  s = s
    .split('\n')
    .map((l) => l.replace(/[ \t\u00A0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (s.length > max) s = s.slice(0, max - 1).trimEnd() + '…'
  return s
}

// Characters drawable by the PDF standard fonts (WinAnsiEncoding).
const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•˜™š›œžŸ'

export function pdfSafe(s: string): string {
  let out = ''
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    if (ch === '\n' || (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WIN_ANSI_EXTRA.includes(ch)) out += ch
  }
  return out.replace(/ {2,}/g, ' ').replace(/ +$/gm, '').trim()
}
