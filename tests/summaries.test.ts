import { describe, expect, it } from 'vitest'
import { missingSummaries, summaryFor } from '../src/lib/summaries'
import { ExperienceSummariesSchema } from '../src/lib/schema'
import { loadRawContent } from '../src/lib/content'
import { loadProfile } from '../src/lib/profile'
import { aboutSource, experienceSource } from '../src/lib/resume/autosummary'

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
    const about = { summary: { pt: 'Sobre.', en: 'About.' } }
    const parse = (summaries: unknown[], a: unknown = about) => ExperienceSummariesSchema.safeParse({ about: a, summaries }).success
    expect(parse([ok])).toBe(true)
    expect(parse([{ ...ok, source: 'abcdef012345', locked: true }])).toBe(true)
    expect(parse([{ ...ok, summary: { pt: 'a \u2014 b', en: 'x' } }])).toBe(false)
    expect(parse([{ ...ok, summary: { pt: 'a'.repeat(401), en: 'x' } }])).toBe(false)
    expect(parse([{ ...ok, summary: { pt: 'Oi.' } }])).toBe(false)
    expect(parse([{ ...ok, start: 'jan 2024' }])).toBe(false)
    expect(parse([{ ...ok, source: '../../etc' }])).toBe(false)
    expect(parse([{ ...ok, locked: 'sim' }])).toBe(false)
    expect(parse([{ ...ok, extra: 1 }])).toBe(false)
    expect(parse([ok], { summary: { pt: 'a'.repeat(501), en: 'x' } })).toBe(false)
    expect(ExperienceSummariesSchema.safeParse({ summaries: [ok] }).success).toBe(false)
  })

  it('covers every experience currently on LinkedIn', () => {
    expect(missingSummaries(loadProfile().experience, loadRawContent().summaries)).toEqual([])
  })

  it('has every generated summary in sync with what is on LinkedIn now', () => {
    const profile = loadProfile()
    const { summaries, about } = loadRawContent()
    for (const e of profile.experience) {
      const s = summaries.find((x) => summaryFor([{ ...x, summary: '' }], e) !== null)
      if (s && !s.locked) expect(s.source, `${e.company} ${e.title}`).toBe(experienceSource(e))
    }
    if (!about.locked) expect(about.source).toBe(aboutSource(profile))
  })
})
