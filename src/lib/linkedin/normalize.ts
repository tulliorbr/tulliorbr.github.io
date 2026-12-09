import { cleanText } from '../text'
import { isLinkedinImage, safeHttpsUrl } from '../url'
import { parseLinkedinDate } from '../dates'
import type { Education, Experience, Profile } from '../schema'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const objects = (v: unknown, max: number): Obj[] => (Array.isArray(v) ? v.filter(isObj).slice(0, max) : [])

function period(o: Obj) {
  const s = parseLinkedinDate(o.startDate)
  const e = parseLinkedinDate(o.endDate)
  return {
    start: s === 'present' ? null : s,
    end: e === 'present' ? null : e,
    current: e === 'present',
  }
}

function experience(o: Obj): Experience {
  const { start, end, current } = period(o)
  return {
    title: cleanText(o.position, 200),
    company: cleanText(o.companyName, 200),
    companyUrl: safeHttpsUrl(o.companyLinkedinUrl),
    location: cleanText(o.location, 200),
    employmentType: cleanText(o.employmentType, 80),
    start,
    end,
    current,
    description: cleanText(o.description, 4000),
    skills: Array.isArray(o.skills) ? unique(o.skills.map((s) => cleanText(s, 80))).slice(0, 50) : [],
  }
}

function education(o: Obj): Education {
  const { start, end } = period(o)
  return {
    school: cleanText(o.schoolName, 200),
    schoolUrl: safeHttpsUrl(o.schoolLinkedinUrl),
    degree: cleanText(o.degree, 200),
    field: cleanText(o.fieldOfStudy, 200),
    start,
    end,
    description: cleanText(o.description, 2000),
  }
}

function unique(list: string[]): string[] {
  const seen = new Set<string>()
  return list.filter((s) => {
    const k = s.toLowerCase()
    if (!s || seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Converts one raw item from the Apify LinkedIn scraper into our safe, validated shape. */
export function normalizeApifyProfile(raw: unknown, linkedinUrl: string): { profile: Profile; photoUrl: string | null } {
  if (!isObj(raw)) throw new Error('Resposta do LinkedIn em formato inesperado')
  const location = isObj(raw.location) ? raw.location.linkedinText : raw.location
  const profile: Profile = {
    name: cleanText(`${cleanText(raw.firstName, 60)} ${cleanText(raw.lastName, 60)}`, 120),
    headline: cleanText(raw.headline, 300),
    about: cleanText(raw.about, 4000),
    location: cleanText(location, 200),
    linkedinUrl,
    photo: null,
    experience: objects(raw.experience, 60).map(experience).filter((e) => e.title || e.company),
    education: objects(raw.education, 30).map(education).filter((e) => e.school),
    certifications: objects(raw.certifications, 60)
      .map((c) => ({
        name: cleanText(c.title, 200),
        issuer: cleanText(c.issuedBy, 200),
        issued: cleanText(typeof c.issuedAt === 'string' ? c.issuedAt.replace(/^(issued|emitido em)\s*/i, '') : '', 60),
        url: safeHttpsUrl(c.link ?? c.credentialUrl),
      }))
      .filter((c) => c.name),
    languages: objects(raw.languages, 20)
      .map((l) => ({ name: cleanText(l.name, 80), proficiency: cleanText(l.proficiency, 120) }))
      .filter((l) => l.name),
    skills: unique(objects(raw.skills, 200).map((s) => cleanText(s.name, 80))).slice(0, 100),
    syncedAt: null,
  }
  return { profile, photoUrl: isLinkedinImage(raw.photo) ? safeHttpsUrl(raw.photo) : null }
}
