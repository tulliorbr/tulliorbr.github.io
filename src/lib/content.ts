import site from '../../content/site.json'
import technologies from '../../content/technologies.json'
import projects from '../../content/projects.json'
import { ProjectsFileSchema, SiteSchema, TechnologiesFileSchema } from './schema'
import type { Project, Site, Technology } from './schema'

export type Content = { site: Site; technologies: Technology[]; projects: Project[] }

export function validateContent(raw: { site: unknown; technologies: unknown; projects: unknown }): Content {
  const s = SiteSchema.parse(raw.site)
  const t = TechnologiesFileSchema.parse(raw.technologies).technologies
  const p = ProjectsFileSchema.parse(raw.projects).projects
  const ids = new Set<string>()
  for (const tech of t) {
    if (ids.has(tech.id)) throw new Error(`Tecnologia duplicada: ${tech.id}`)
    ids.add(tech.id)
  }
  for (const tech of t)
    for (const l of tech.links) if (!ids.has(l)) throw new Error(`"${tech.id}" liga para tecnologia inexistente "${l}"`)
  for (const proj of p)
    for (const id of proj.technologies)
      if (!ids.has(id)) throw new Error(`Projeto "${proj.name}" usa tecnologia inexistente "${id}"`)
  return { site: s, technologies: t, projects: p }
}

export function loadContent(): Content {
  return validateContent({ site, technologies, projects })
}
