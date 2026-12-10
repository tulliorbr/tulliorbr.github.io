// The resume PDF never prints the LinkedIn description of an experience: only the short
// summary written in content/experience-summaries.json. An experience without one shows
// title, company and period only.
type Start = { year: number; month: number | null } | null
type Exp = { company: string; start: Start }
export type ExperienceSummary = { company: string; start: string; summary: string }

const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
export const startKey = (s: Start) => (s ? (s.month ? `${s.year}-${String(s.month).padStart(2, '0')}` : String(s.year)) : '')

/** True when the summary entry belongs to this LinkedIn experience. */
export function isSummaryOf(s: { company: string; start: string }, e: Exp): boolean {
  return norm(s.company) === norm(e.company) && s.start === startKey(e.start)
}

export function summaryFor(summaries: ExperienceSummary[], e: Exp): string | null {
  return summaries.find((s) => isSummaryOf(s, e))?.summary ?? null
}

/** Experiences without a summary yet, as "Company (YYYY-MM)". */
export function missingSummaries(experience: Exp[], summaries: { company: string; start: string }[]): string[] {
  return experience
    .filter((e) => !summaries.some((s) => isSummaryOf(s, e)))
    .map((e) => `${e.company} (${startKey(e.start) || '?'})`)
}
