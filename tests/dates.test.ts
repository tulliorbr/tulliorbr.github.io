import { describe, expect, it } from 'vitest'
import { parseLinkedinDate, formatPeriod, formatSyncMonth } from '../src/lib/dates'

describe('parseLinkedinDate', () => {
  it('parses month and year in English', () => {
    expect(parseLinkedinDate({ month: 'Jan', year: 2024, text: 'Jan 2024' })).toEqual({ year: 2024, month: 1 })
  })
  it('parses month in Portuguese', () => {
    expect(parseLinkedinDate({ month: 'dez', year: 2023 })).toEqual({ year: 2023, month: 12 })
    expect(parseLinkedinDate({ month: 'fev.', year: 2020 })).toEqual({ year: 2020, month: 2 })
  })
  it('parses year only', () => {
    expect(parseLinkedinDate({ year: 2019, text: '2019' })).toEqual({ year: 2019, month: null })
  })
  it('falls back to the text field', () => {
    expect(parseLinkedinDate({ text: 'Mar 2021' })).toEqual({ year: 2021, month: 3 })
  })
  it.each(['Present', 'present', 'o momento', 'Presente', 'atual', 'Atualmente'])('detects present: %s', (t) => {
    expect(parseLinkedinDate({ text: t })).toBe('present')
  })
  it('returns null for garbage', () => {
    expect(parseLinkedinDate(undefined)).toBeNull()
    expect(parseLinkedinDate('2020')).toBeNull()
    expect(parseLinkedinDate({ year: 99999 })).toBeNull()
    expect(parseLinkedinDate({ text: 'abc' })).toBeNull()
  })
})

describe('formatPeriod', () => {
  it('formats current roles', () => {
    expect(formatPeriod({ year: 2024, month: 1 }, null, true)).toBe('jan 2024 até hoje')
  })
  it('formats closed ranges', () => {
    expect(formatPeriod({ year: 2021, month: 3 }, { year: 2023, month: 12 }, false)).toBe('mar 2021 a dez 2023')
    expect(formatPeriod({ year: 2015, month: null }, { year: 2019, month: null }, false)).toBe('2015 a 2019')
  })
  it('collapses identical start and end', () => {
    expect(formatPeriod({ year: 2020, month: null }, { year: 2020, month: null }, false)).toBe('2020')
  })
  it('handles missing parts', () => {
    expect(formatPeriod(null, null, false)).toBe('')
    expect(formatPeriod(null, { year: 2020, month: null }, false)).toBe('2020')
  })
  it('speaks English when asked', () => {
    expect(formatPeriod({ year: 2024, month: 1 }, null, true, 'en')).toBe('Jan 2024 to present')
    expect(formatPeriod({ year: 2021, month: 3 }, { year: 2023, month: 12 }, false, 'en')).toBe('Mar 2021 to Dec 2023')
    expect(formatPeriod({ year: 2015, month: null }, { year: 2019, month: null }, false, 'en')).toBe('2015 to 2019')
    expect(formatPeriod(null, null, true, 'en')).toBe('present')
  })
  it('never outputs dashes', () => {
    expect(formatPeriod({ year: 2015, month: 1 }, { year: 2019, month: 2 }, false)).not.toMatch(/[–—-]/)
  })
})

describe('formatSyncMonth', () => {
  it('shows only month and year of the last sync', () => {
    expect(formatSyncMonth('2026-12-09T15:00:00.000Z')).toBe('12/2026')
    expect(formatSyncMonth('2026-03-15T12:00:00.000Z')).toBe('03/2026')
  })
  it('uses Brazil time, so a sync late on the last day stays in its month', () => {
    // 01:30 UTC on Jan 1 is still Dec 31 in São Paulo.
    expect(formatSyncMonth('2027-01-01T01:30:00.000Z')).toBe('12/2026')
  })
  it('returns null for a missing or broken date', () => {
    expect(formatSyncMonth(null)).toBeNull()
    expect(formatSyncMonth('not a date')).toBeNull()
  })
})
