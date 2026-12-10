import { describe, expect, it } from 'vitest'
import { missingSummaries, summaryFor } from '../src/lib/summaries'
import { ExperienceSummariesSchema } from '../src/lib/schema'
import { loadRawContent } from '../src/lib/content'
import { loadProfile } from '../src/lib/profile'

const exp = (company: string, year: number, month: number | null) => ({ company, start: { year, month } })
const summaries = [
  { company: 'Data4Company', start: '2024-01', summary: 'Pipelines de dados.' },
  { company: 'Empresa Antiga', start: '2019', summary: 'Estágio.' },
]

describe('experience summaries', () => {
  it('finds the summary by company and start month, ignoring case and spaces', () => {
    expect(summaryFor(summaries, exp('Data4Company', 2024, 1))).toBe('Pipelines de dados.')
    expect(summaryFor(summaries, exp('  data4company ', 2024, 1))).toBe('Pipelines de dados.')
    expect(summaryFor(summaries, exp('Empresa Antiga', 2019, null))).toBe('Estágio.')
  })

  it('has no summary for another role at the same company', () => {
    expect(summaryFor(summaries, exp('Data4Company', 2021, 3))).toBeNull()
  })

  it('lists the experiences that still need a summary', () => {
    expect(missingSummaries([exp('Data4Company', 2024, 1), exp('Data4Company', 2021, 3)], summaries)).toEqual(['Data4Company (2021-03)'])
  })

  it('rejects summaries with dashes, too long or without both languages', () => {
    const ok = { company: 'X', start: '2024-01', summary: { pt: 'Oi.', en: 'Hi.' } }
    expect(ExperienceSummariesSchema.safeParse({ summaries: [ok] }).success).toBe(true)
    expect(ExperienceSummariesSchema.safeParse({ summaries: [{ ...ok, summary: { pt: 'a \u2014 b', en: 'x' } }] }).success).toBe(false)
    expect(ExperienceSummariesSchema.safeParse({ summaries: [{ ...ok, summary: { pt: 'a'.repeat(401), en: 'x' } }] }).success).toBe(false)
    expect(ExperienceSummariesSchema.safeParse({ summaries: [{ ...ok, summary: { pt: 'Oi.' } }] }).success).toBe(false)
    expect(ExperienceSummariesSchema.safeParse({ summaries: [{ ...ok, start: 'jan 2024' }] }).success).toBe(false)
  })

  it('covers every experience currently on LinkedIn', () => {
    expect(missingSummaries(loadProfile().experience, loadRawContent().summaries)).toEqual([])
  })
})
