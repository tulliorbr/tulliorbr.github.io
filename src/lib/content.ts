import site from '../../content/site.json'
import technologies from '../../content/technologies.json'
import projects from '../../content/projects.json'
import linkedinI18n from '../../content/linkedin-i18n.json'
import experienceSummaries from '../../content/experience-summaries.json'
import { ExperienceSummariesSchema, LinkedinI18nSchema, ProjectsFileSchema, SiteSchema, TechnologiesFileSchema } from './schema'
import type { Project, RawProject, RawSite, RawTechnology, Site, SummaryFile, Technology } from './schema'
import type { Lang } from './i18n'
import type { Pair } from './translate'
import type { ExperienceSummary } from './summaries'

export type RawContent = {
  site: RawSite
  technologies: RawTechnology[]
  projects: RawProject[]
  pairs: Pair[]
  keep: string[]
  about: SummaryFile['about']
  summaries: SummaryFile['summaries']
}
export type Content = { site: Site; technologies: Technology[]; projects: Project[]; about: string; summaries: ExperienceSummary[] }

const NO_SUMMARIES: SummaryFile = { about: { summary: { pt: '', en: '' } }, summaries: [] }

export function validateContent(raw: { site: unknown; technologies: unknown; projects: unknown; linkedinI18n?: unknown; summaries?: unknown }): RawContent {
  const s = SiteSchema.parse(raw.site)
  const t = TechnologiesFileSchema.parse(raw.technologies).technologies
  const p = ProjectsFileSchema.parse(raw.projects).projects
  const { pairs, keep } = LinkedinI18nSchema.parse(raw.linkedinI18n ?? { pairs: [] })
  const { about, summaries } = ExperienceSummariesSchema.parse(raw.summaries ?? NO_SUMMARIES)
  const ids = new Set<string>()
  for (const tech of t) {
    if (ids.has(tech.id)) throw new Error(`Tecnologia duplicada: ${tech.id}`)
    ids.add(tech.id)
  }
  for (const tech of t)
    for (const l of tech.links) if (!ids.has(l)) throw new Error(`"${tech.id}" liga para tecnologia inexistente "${l}"`)
  for (const proj of p)
    for (const id of proj.technologies)
      if (!ids.has(id)) throw new Error(`Projeto "${JSON.stringify(proj.name)}" usa tecnologia inexistente "${id}"`)
  return { site: s, technologies: t, projects: p, pairs, keep, about, summaries }
}

const isPair = (v: object): v is { pt: string; en: string } => {
  const keys = Object.keys(v)
  return keys.length === 2 && keys.includes('pt') && keys.includes('en')
}

/** Resolves every { pt, en } field to the requested language. */
function resolve(v: unknown, lang: Lang): unknown {
  if (Array.isArray(v)) return v.map((x) => resolve(x, lang))
  if (v && typeof v === 'object') {
    if (isPair(v)) return v[lang]
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x, lang)]))
  }
  return v
}

export function localizeContent(raw: RawContent, lang: Lang): Content {
  return {
    site: resolve(raw.site, lang) as Site,
    technologies: resolve(raw.technologies, lang) as Technology[],
    projects: resolve(raw.projects, lang) as Project[],
    about: raw.about.summary[lang],
    summaries: raw.summaries.map((s) => ({ company: s.company, start: s.start, summary: s.summary[lang] })),
  }
}

export function loadRawContent(): RawContent {
  return validateContent({ site, technologies, projects, linkedinI18n, summaries: experienceSummaries })
}

export function loadContent(lang: Lang = 'pt'): Content {
  return localizeContent(loadRawContent(), lang)
}
