export type YearMonth = { year: number; month: number | null }

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6,
  jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dez: 12,
}
const PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const PRESENT = /^(present|presente|o momento|atual|atualmente|hoje|now|current)$/i

function month(v: unknown): number | null {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 12) return v
  if (typeof v !== 'string') return null
  const key = v.trim().toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 3)
  return MONTHS[key] ?? null
}

function year(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : null
}

export function parseLinkedinDate(raw: unknown): YearMonth | 'present' | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const text = typeof r.text === 'string' ? r.text.trim() : ''
  if (PRESENT.test(text)) return 'present'
  let y = year(r.year)
  let m = month(r.month)
  if (y === null && text) {
    const match = /(?:([A-Za-zçÇ.]+)\s+(?:de\s+)?)?(\d{4})/.exec(text)
    if (match) {
      y = year(match[2])
      m = m ?? month(match[1])
    }
  }
  return y === null ? null : { year: y, month: m }
}

function fmt(d: YearMonth): string {
  return d.month ? `${PT[d.month - 1]} ${d.year}` : String(d.year)
}

export function formatPeriod(start: YearMonth | null, end: YearMonth | null, current: boolean): string {
  if (current) return start ? `${fmt(start)} até hoje` : 'até hoje'
  if (start && end) {
    const a = fmt(start)
    const b = fmt(end)
    return a === b ? a : `${a} a ${b}`
  }
  return start ? fmt(start) : end ? fmt(end) : ''
}
