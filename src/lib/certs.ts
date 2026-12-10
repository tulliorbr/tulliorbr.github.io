// Certifications come from LinkedIn as { name, issuer, issued: "Aug 2026", url }.
// This groups them by year for the timeline and counts the institutions for the filter.
import { parseMonthYear, type YearMonth } from './dates'

type Cert = { name: string; issuer: string; issued: string; url: string | null }
export type DatedCert = Cert & { date: YearMonth | null }

export const parseIssued = (issued: string): YearMonth | null => parseMonthYear(issued)

/** Two letters for the institution badge: first letters of the first two words, or the first two letters. */
export function initials(issuer: string): string {
  const words = issuer.normalize('NFC').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
  if (!words.length) return '?'
  const s = words.length > 1 ? words[0]![0]! + words[1]![0]! : words[0]!.slice(0, 2)
  return s.toUpperCase()
}

export function groupCertifications(certs: Cert[]) {
  const dated = certs.map((c) => ({ ...c, date: parseIssued(c.issued) }))
  const years = new Map<number | null, DatedCert[]>()
  for (const c of dated) {
    const y = c.date?.year ?? null
    years.set(y, [...(years.get(y) ?? []), c])
  }
  const order = [...years.keys()].sort((a, b) => (a === null ? 1 : b === null ? -1 : b - a))
  const counts = new Map<string, number>()
  for (const c of certs) if (c.issuer) counts.set(c.issuer, (counts.get(c.issuer) ?? 0) + 1)
  const firsts = dated.flatMap((c) => (c.date ? [c.date.year] : []))
  return {
    years: order.map((year) => ({
      year,
      // Newest month first; the LinkedIn order breaks ties (sort is stable).
      items: years.get(year)!.slice().sort((a, b) => (b.date?.month ?? 0) - (a.date?.month ?? 0)),
    })),
    issuers: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    since: firsts.length ? Math.min(...firsts) : null,
    total: certs.length,
  }
}
