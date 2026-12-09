import { describe, expect, it } from 'vitest'
import fixture from './fixtures/apify-profile.json'
import { normalizeApifyProfile } from '../src/lib/linkedin/normalize'
import { ProfileSchema } from '../src/lib/schema'
import { hasDash } from '../src/lib/text'

const raw = fixture[0]
const URL_ = 'https://www.linkedin.com/in/tulliorrauber/'

describe('normalizeApifyProfile', () => {
  const { profile, photoUrl } = normalizeApifyProfile(raw, URL_)

  it('produces a schema valid profile', () => {
    expect(() => ProfileSchema.parse(profile)).not.toThrow()
  })

  it('maps identity fields', () => {
    expect(profile.name).toBe('Tullio Rohers Rauber')
    expect(profile.location).toBe('Porto Alegre, Rio Grande do Sul, Brasil')
    expect(profile.linkedinUrl).toBe(URL_)
    expect(photoUrl).toBe('https://media.licdn.com/dms/image/v2/abc/profile-displayphoto.jpg')
  })

  it('removes every dash from the scraped text', () => {
    expect(hasDash(JSON.stringify(profile))).toBe(false)
    expect(profile.headline).toBe('Engenheiro de Dados, Analytics & IA')
  })

  it('maps experiences with dates and current flag', () => {
    expect(profile.experience).toHaveLength(3)
    const [first, second] = profile.experience
    expect(first).toMatchObject({
      title: 'Engenheiro de Dados',
      company: 'Data4Company',
      companyUrl: 'https://www.linkedin.com/company/data4company/',
      current: true,
      start: { year: 2024, month: 1 },
      end: null,
      skills: ['Python', 'SQL'],
    })
    expect(second).toMatchObject({ current: false, end: { year: 2023, month: 12 } })
  })

  it('drops unsafe URLs but keeps the entry', () => {
    expect(profile.experience[1]?.companyUrl).toBeNull()
  })

  it('keeps HTML as inert text (rendering escapes it)', () => {
    expect(profile.experience[1]?.description).toBe('<img src=x onerror=alert(1)>')
  })

  it('maps education, certifications, languages and dedupes skills', () => {
    expect(profile.education[0]).toMatchObject({
      school: 'Universidade Federal',
      degree: 'Bacharelado',
      field: 'Ciência da Computação',
      start: { year: 2015, month: null },
      end: { year: 2019, month: null },
    })
    expect(profile.certifications[0]).toMatchObject({ name: 'AWS Cloud Practitioner', issuer: 'Amazon Web Services', issued: 'Sep 2023' })
    expect(profile.languages[0]).toEqual({ name: 'Inglês', proficiency: 'Full professional proficiency' })
    expect(profile.skills).toEqual(['Python', 'SQL'])
  })

  it('ignores a photo hosted outside the LinkedIn CDN', () => {
    const r = normalizeApifyProfile({ ...raw, photo: 'https://evil.com/x.jpg' }, URL_)
    expect(r.photoUrl).toBeNull()
  })

  it('survives a nearly empty item', () => {
    const r = normalizeApifyProfile({ firstName: 'A' }, URL_)
    expect(r.profile.experience).toEqual([])
    expect(() => ProfileSchema.parse(r.profile)).not.toThrow()
  })

  it('ignores junk entries in arrays and caps their size', () => {
    const many = Array.from({ length: 200 }, (_, i) => ({ position: `p${i}`, companyName: 'c' }))
    const r = normalizeApifyProfile({ firstName: 'A', experience: [null, 3, 'x', ...many] }, URL_)
    expect(r.profile.experience.length).toBe(60)
  })

  it('throws for a non object', () => {
    expect(() => normalizeApifyProfile(null, URL_)).toThrow()
    expect(() => normalizeApifyProfile([], URL_)).toThrow()
  })

  it('caps long text', () => {
    const r = normalizeApifyProfile({ firstName: 'A', about: 'x'.repeat(20000) }, URL_)
    expect(r.profile.about.length).toBeLessThanOrEqual(4000)
  })
})
