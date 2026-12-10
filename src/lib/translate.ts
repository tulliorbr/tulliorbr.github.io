import type { Lang } from './i18n'
import type { Profile } from './schema'

/**
 * LinkedIn only gives one version of each text. content/linkedin-i18n.json holds pairs
 * { pt, en }: any LinkedIn text equal to either side is shown in the visitor's language.
 * When LinkedIn changes a text, its pair stops matching and the new original shows up,
 * so the site never displays stale copy.
 */
export type Pair = { pt: string; en: string }

const key = (s: string) => s.replace(/\s+/g, ' ').trim()

function dictionary(pairs: Pair[]) {
  const map = new Map<string, Pair>()
  for (const p of pairs) {
    map.set(key(p.pt), p)
    map.set(key(p.en), p)
  }
  return map
}

function each(profile: Profile, fn: (s: string) => string): Profile {
  return {
    ...profile,
    headline: fn(profile.headline),
    about: fn(profile.about),
    location: fn(profile.location),
    experience: profile.experience.map((e) => ({
      ...e,
      title: fn(e.title),
      employmentType: fn(e.employmentType),
      location: fn(e.location),
      description: fn(e.description),
      skills: e.skills.map(fn),
    })),
    education: profile.education.map((e) => ({ ...e, degree: fn(e.degree), field: fn(e.field), description: fn(e.description) })),
    languages: profile.languages.map((l) => ({ name: fn(l.name), proficiency: fn(l.proficiency) })),
    skills: profile.skills.map(fn),
  }
}

export function translateProfile(profile: Profile, pairs: Pair[], lang: Lang): Profile {
  const dict = dictionary(pairs)
  return each(profile, (s) => (s ? dict.get(key(s))?.[lang] ?? s : s))
}

/** LinkedIn texts without a pair yet, for `npm run i18n`. `keep` lists texts that read the same in both languages. */
export function missingTranslations(profile: Profile, pairs: Pair[], keep: string[] = []): string[] {
  const dict = dictionary(pairs)
  const same = new Set(keep.map(key))
  const out = new Set<string>()
  each(profile, (s) => {
    if (s && !dict.has(key(s)) && !same.has(key(s))) out.add(s)
    return s
  })
  return [...out]
}
