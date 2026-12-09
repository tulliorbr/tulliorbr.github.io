import { formatPeriod } from '../lib/dates'
import { groupExperience } from '../lib/group'
import type { Profile, Project, Technology } from '../lib/schema'
import { h, link, localImage, localLink, richText } from './dom'

const sep = ' / '

function block(id: string, index: string, title: string, kicker: string, ...content: Node[]) {
  return h(
    'section',
    { id, class: 'block', 'aria-labelledby': `${id}-title` },
    h(
      'header',
      { class: 'block-head', 'data-reveal': '' },
      h('span', { class: 'block-index', 'aria-hidden': 'true' }, index),
      h('h2', { id: `${id}-title`, 'data-scramble': '' }, title),
      h('p', { class: 'block-kicker' }, kicker),
    ),
    ...content,
  )
}

export function renderAbout(profile: Profile): HTMLElement | null {
  if (!profile.about) return null
  const photo = profile.photo
    ? h('figure', { class: 'about-photo', 'data-reveal': '' }, localImage(`./${profile.photo.file}?v=${profile.photo.hash}`, `Foto de ${profile.name}`))
    : null
  const body = h('div', { class: 'about' }, photo, richText(profile.about, 'about-text'))
  return block('sobre', '01', 'Sobre', 'direto do meu LinkedIn', body)
}

export function renderExperience(profile: Profile): HTMLElement | null {
  if (!profile.experience.length) return null
  const groups = groupExperience(profile.experience)
  const timeline = h('ol', { class: 'timeline', 'data-timeline': '' })
  groups.forEach((g, gi) => {
    const name = link(g.companyUrl, g.company) ?? h('span', {}, g.company)
    const roles = h('ol', { class: 'roles' })
    for (const r of g.roles) {
      const meta = [r.employmentType, r.location].filter(Boolean).join(sep)
      roles.append(
        h(
          'li',
          { class: 'role', 'data-reveal': '', 'data-current': r.current ? 'true' : undefined },
          h('p', { class: 'role-when' }, formatPeriod(r.start, r.end, r.current)),
          h('h4', { class: 'role-title' }, r.title),
          meta ? h('p', { class: 'role-meta' }, meta) : null,
          r.description ? richText(r.description, 'role-desc') : null,
          r.skills.length ? h('p', { class: 'role-skills' }, r.skills.join(sep)) : null,
        ),
      )
    }
    const item = timeline.appendChild(
      h(
        'li',
        { class: 'company', 'data-company': '' },
        h('span', { class: 'company-dot', 'aria-hidden': 'true' }),
        h('h3', { class: 'company-name', 'data-reveal': '' }, name),
        roles,
      ),
    )
    item.style.setProperty('--i', String(gi))
  })
  return block('trajetoria', '02', 'Trajetória', 'cada parada que me trouxe até aqui', timeline)
}

export function renderEducation(profile: Profile): HTMLElement | null {
  const { education, certifications, languages } = profile
  if (!education.length && !certifications.length && !languages.length) return null
  const parts: Node[] = []
  if (education.length)
    parts.push(
      h(
        'ol',
        { class: 'study' },
        education.map((e) =>
          h(
            'li',
            { class: 'study-row', 'data-reveal': '' },
            h('span', { class: 'study-when' }, formatPeriod(e.start, e.end, false)),
            h('span', { class: 'study-school' }, link(e.schoolUrl, e.school) ?? e.school),
            h('span', { class: 'study-degree' }, [e.degree, e.field].filter(Boolean).join(', ')),
          ),
        ),
      ),
    )
  if (certifications.length)
    parts.push(
      h(
        'div',
        { class: 'aside-list', 'data-reveal': '' },
        h('h3', {}, 'Certificações'),
        h('ul', {}, certifications.map((c) =>
          h('li', {}, link(c.url, c.name) ?? c.name, h('span', { class: 'muted' }, [c.issuer, c.issued].filter(Boolean).join(sep))),
        )),
      ),
    )
  if (languages.length)
    parts.push(
      h(
        'div',
        { class: 'aside-list', 'data-reveal': '' },
        h('h3', {}, 'Idiomas'),
        h('ul', {}, languages.map((l) => h('li', {}, l.name, h('span', { class: 'muted' }, l.proficiency)))),
      ),
    )
  return block('formacao', '03', 'Formação', 'onde aprendi a aprender', ...parts)
}

export function renderProjects(projects: Project[], techs: Technology[]): HTMLElement | null {
  if (!projects.length) return null
  const names = new Map(techs.map((t) => [t.id, t.name]))
  const list = h('ol', { class: 'projects' })
  projects.forEach((p, i) => {
    const id = `proj-${i}`
    const used = p.technologies.map((t) => names.get(t) ?? t)
    const links = [link(p.url, 'ver projeto'), link(p.repo, 'código')].filter((a): a is HTMLAnchorElement => !!a)
    const toggle = h(
      'button',
      { class: 'project-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': id, 'data-cursor': 'abrir' },
      h('span', { class: 'project-num', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')),
      h('span', { class: 'project-name' }, p.name),
      p.year ? h('span', { class: 'project-year' }, String(p.year)) : null,
      h('span', { class: 'project-plus', 'aria-hidden': 'true' }),
    )
    const detail = h(
      'div',
      { class: 'project-detail', id, role: 'region', 'aria-label': p.name, inert: true },
      h(
        'div',
        { class: 'project-inner' },
        h('p', { class: 'project-summary' }, p.summary),
        p.description ? h('p', { class: 'project-desc' }, p.description) : null,
        used.length ? h('p', { class: 'project-tech' }, used.join(sep)) : null,
        links.length ? h('p', { class: 'project-links' }, links) : null,
      ),
    )
    list.append(h('li', { class: 'project', 'data-reveal': '', 'data-tech': p.technologies.join(' ') }, toggle, detail))
  })
  return block('projetos', '05', 'Projetos', 'coisas que construí e me orgulho', list)
}

export function renderResume(profile: Profile, file: { href: string; filename: string }): HTMLElement {
  const when = profile.syncedAt
    ? new Date(profile.syncedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
    : null
  const button = localLink(
    file.href,
    { class: 'download', download: file.filename, 'data-magnetic': '', 'data-cursor': 'baixar' },
    h('span', { class: 'download-ring', 'aria-hidden': 'true' }),
    h('span', { class: 'download-label' }, 'Baixar currículo'),
    h('span', { class: 'download-sub' }, 'PDF'),
  )
  return h(
    'section',
    { id: 'curriculo', class: 'block resume', 'aria-labelledby': 'curriculo-title' },
    h('p', { class: 'block-index', 'aria-hidden': 'true' }, '06'),
    h('h2', { id: 'curriculo-title', class: 'resume-title', 'data-reveal': '' }, 'Leve minha trajetória ', h('em', {}, 'com você'), '.'),
    h(
      'p',
      { class: 'resume-note', 'data-reveal': '' },
      when ? `Gerado sozinho a partir do meu LinkedIn. Última sincronização em ${when}.` : 'Gerado sozinho a partir do meu LinkedIn.',
    ),
    button,
  )
}
