import { buildGraph } from '../lib/graph'
import { formatMonth, formatPeriod, formatSyncMonth } from '../lib/dates'
import { groupCertifications, initials } from '../lib/certs'
import { groupExperience } from '../lib/group'
import type { Profile, Project, Technology } from '../lib/schema'
import type { UIStrings } from '../i18n/ui'
import { h, link, localImage, localLink, richText } from './dom'
import { groupColors } from './neural/palette'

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

export function renderAbout(profile: Profile, t: UIStrings): HTMLElement | null {
  if (!profile.about) return null
  const photo = profile.photo
    ? h(
        'figure',
        { class: 'about-photo', 'data-reveal': '' },
        h(
          'button',
          { type: 'button', class: 'shot-open', 'data-shot': '0', 'aria-label': t.shotOpen(t.photoAlt(profile.name)), 'data-cursor': '+' },
          localImage(`./${profile.photo.file}?v=${profile.photo.hash}`, t.photoAlt(profile.name)),
        ),
      )
    : null
  const now = profile.experience.find((e) => e.current)
  const role = now?.title ? (now.company ? t.aboutRole(now.title, now.company) : now.title) : ''
  const intro = h(
    'header',
    { class: 'about-intro', 'data-reveal': '' },
    h('p', { class: 'about-hello' }, t.aboutHello),
    h('h3', { class: 'about-name' }, profile.name),
    role || profile.location
      ? h(
          'p',
          { class: 'about-meta' },
          role ? h('span', { class: 'about-role' }, role) : null,
          profile.location ? h('span', { class: 'about-place' }, profile.location) : null,
        )
      : null,
  )
  const body = h('div', { class: 'about' }, photo, h('div', { class: 'about-main' }, intro, richText(profile.about, 'about-text')))
  return block('sobre', '01', t.aboutTitle, t.aboutKicker, body)
}

export function renderExperience(profile: Profile, t: UIStrings): HTMLElement | null {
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
          h('p', { class: 'role-when' }, formatPeriod(r.start, r.end, r.current, t.lang)),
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
  return block('trajetoria', '02', t.journeyTitle, t.journeyKicker, timeline)
}

export function renderEducation(profile: Profile, t: UIStrings): HTMLElement | null {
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
            h('span', { class: 'study-when' }, formatPeriod(e.start, e.end, false, t.lang)),
            h('span', { class: 'study-school' }, link(e.schoolUrl, e.school) ?? e.school),
            h('span', { class: 'study-degree' }, [e.degree, e.field].filter(Boolean).join(', ')),
          ),
        ),
      ),
    )
  const certs = renderCertifications(certifications, t)
  if (certs) parts.push(certs)
  if (languages.length)
    parts.push(
      h(
        'div',
        { class: 'aside-list', 'data-reveal': '' },
        h('h3', {}, t.languages),
        h('ul', {}, languages.map((l) => h('li', {}, l.name, h('span', { class: 'muted' }, l.proficiency)))),
      ),
    )
  return block('formacao', '03', t.studyTitle, t.studyKicker, ...parts)
}

/** Plain alternative to the neural view: every technology at a glance, grouped and colored like its neurons. */
export function renderTechList(techs: Technology[], projects: Project[], t: UIStrings): HTMLElement {
  const groups = [...new Set(techs.map((x) => x.group))]
  const colorOf = groupColors(groups)
  const graph = buildGraph(techs)
  // Names in a description are buttons: they lead to the related technology or project.
  const goTech = (i: number) => h('button', { type: 'button', class: 'tech-jump', 'data-goto-tech': techs[i]!.id }, techs[i]!.name)
  const goProject = (pi: number) => h('button', { type: 'button', class: 'tech-jump', 'data-open-project': pi }, projects[pi]!.name)
  const joined = (items: HTMLElement[]) => items.flatMap((b, k) => (k ? [', ', b] : [b]))
  return h(
    'div',
    { class: 'tech-list' },
    h('p', { class: 'tech-count' }, t.techCount(techs.length, groups.length)),
    groups.map((g, gi) => {
      const col = h(
        'section',
        { class: 'tech-group', 'data-group': '', 'data-reveal': '', 'aria-label': g },
        h('h3', {}, g),
        h(
          'ul',
          {},
          techs
            .map((x, i) => ({ x, i }))
            .filter(({ x }) => x.group === g)
            .map(({ x, i }) => {
              const projs = projects.flatMap((p, pi) => (p.technologies.includes(x.id) ? [goProject(pi)] : []))
              const related = (graph.neighbors[i] ?? []).filter((n) => techs[n]!.group !== g).map(goTech)
              return h(
                'li',
                { 'data-tech-id': x.id, 'data-i': i, tabindex: '-1' },
                h('span', { class: 'tech-name' }, x.name),
                x.note ? h('span', { class: 'tech-note' }, x.note) : null,
                related.length ? h('span', { class: 'tech-note' }, t.techConnects, ...joined(related)) : null,
                projs.length ? h('span', { class: 'tech-note' }, t.techUsedIn, ...joined(projs)) : null,
              )
            }),
        ),
      )
      col.style.setProperty('--c', colorOf(g))
      col.style.setProperty('--i', String(gi))
      return col
    }),
  )
}

/** Certifications as a timeline by year, with a filter by institution. */
export function renderCertifications(certifications: Profile['certifications'], t: UIStrings): HTMLElement | null {
  if (!certifications.length) return null
  const g = groupCertifications(certifications)
  const colorOf = groupColors(g.issuers.map((i) => i.name))

  const chip = (label: string, count: number, issuer: string | null) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(issuer === null) }, label, h('span', { class: 'cert-count' }, String(count)))
    if (issuer !== null) {
      b.dataset.issuer = issuer
      b.style.setProperty('--c', colorOf(issuer))
    }
    return b
  }
  const filter = h(
    'div',
    { class: 'cert-filter', role: 'group', 'aria-label': t.certFilterAria },
    chip(t.certAll, g.total, null),
    g.issuers.map((i) => chip(i.name, i.count, i.name)),
  )

  const groups = g.years.map((y, yi) => {
    const group = h(
      'li',
      { class: 'cert-group', 'data-reveal': '', 'data-year': y.year === null ? '' : String(y.year) },
      h('p', { class: 'cert-year', 'aria-hidden': 'true' }, y.year === null ? t.certUndated : String(y.year)),
      h(
        'ol',
        { class: 'cert-items' },
        y.items.map((c) => {
          const view = link(c.url, t.certView, h('span', { class: 'cert-arrow', 'aria-hidden': 'true' }, '↗'))
          view?.classList.add('cert-link')
          view?.setAttribute('aria-label', `${t.certView}: ${c.name}`)
          const when = c.date ? formatMonth(c.date, t.lang) : c.issued
          const row = h(
            'li',
            { class: 'cert' },
            h('span', { class: 'cert-badge', 'aria-hidden': 'true' }, initials(c.issuer)),
            h('span', { class: 'cert-name' }, c.name),
            h('span', { class: 'cert-meta' }, [c.issuer, when].filter(Boolean).join(sep)),
            view,
          )
          row.dataset.issuer = c.issuer
          row.style.setProperty('--c', colorOf(c.issuer))
          return row
        }),
      ),
    )
    group.style.setProperty('--i', String(yi))
    return group
  })
  const timeline = h('ol', { class: 'cert-timeline' }, groups)

  filter.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!btn) return
    const issuer = btn.dataset.issuer ?? null
    filter.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
    for (const group of groups) {
      let any = false
      group.querySelectorAll<HTMLElement>('.cert').forEach((row) => {
        row.hidden = issuer !== null && row.dataset.issuer !== issuer
        any ||= !row.hidden
      })
      group.hidden = !any
      group.classList.add('in')
    }
  })

  return h(
    'div',
    { class: 'certs' },
    h(
      'header',
      { class: 'certs-head', 'data-reveal': '' },
      h('h3', {}, t.certifications),
      h('p', { class: 'certs-stats' }, t.certStats(g.total, g.issuers.length, g.since)),
    ),
    filter,
    timeline,
  )
}

/** Repaints the certificate badges and filters with the colors of the current theme. */
export function recolorCertifications(root: ParentNode): void {
  const chips = [...root.querySelectorAll<HTMLElement>('.cert-filter [data-issuer]')]
  const colorOf = groupColors(chips.map((c) => c.dataset.issuer ?? ''))
  root.querySelectorAll<HTMLElement>('.cert-filter [data-issuer], .cert[data-issuer]').forEach((el) => el.style.setProperty('--c', colorOf(el.dataset.issuer ?? '')))
}

/** Repaints the technology list with the group colors of the current theme. */
export function recolorTechList(root: ParentNode): void {
  const cols = [...root.querySelectorAll<HTMLElement>('.tech-group')]
  const colorOf = groupColors(cols.map((c) => c.getAttribute('aria-label') ?? ''))
  for (const c of cols) c.style.setProperty('--c', colorOf(c.getAttribute('aria-label') ?? ''))
}

export function renderProjects(projects: Project[], techs: Technology[], t: UIStrings): HTMLElement | null {
  if (!projects.length) return null
  const names = new Map(techs.map((t) => [t.id, t.name]))
  const list = h('ol', { class: 'projects' })
  projects.forEach((p, i) => {
    const id = `proj-${i}`
    const used = p.technologies.map((id) => names.get(id) ?? id)
    const links = p.links.map((l) => link(l.url, l.label)).filter((a): a is HTMLAnchorElement => !!a)
    const toggle = h(
      'button',
      { class: 'project-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': id, 'data-cursor': t.projectOpen },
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
        p.images.length
          ? h(
              'div',
              { class: 'project-shots' },
              p.images.map((img, n) =>
                h(
                  'figure',
                  {},
                  h(
                    'button',
                    { type: 'button', class: 'shot-open', 'data-shot': String(n), 'aria-label': t.shotOpen(img.alt), 'data-cursor': '+' },
                    localImage(`./${img.file}`, img.alt),
                  ),
                ),
              ),
            )
          : null,
        used.length ? h('p', { class: 'project-tech' }, used.join(sep)) : null,
        links.length ? h('p', { class: 'project-links' }, links) : null,
      ),
    )
    list.append(h('li', { class: 'project', 'data-reveal': '', 'data-tech': p.technologies.join(' ') }, toggle, detail))
  })
  return block('projetos', '05', t.projectsTitle, t.projectsKicker, list)
}

export function renderResume(profile: Profile, file: { href: string; filename: string }, t: UIStrings): HTMLElement {
  const when = formatSyncMonth(profile.syncedAt)
  const button = localLink(
    file.href,
    { class: 'download', download: file.filename, 'data-magnetic': '', 'data-cursor': t.resumeCursor },
    h('span', { class: 'download-ring', 'aria-hidden': 'true' }),
    h('span', { class: 'download-label' }, t.resumeDownload),
    h('span', { class: 'download-sub' }, 'PDF'),
  )
  return h(
    'section',
    { id: 'curriculo', class: 'block resume', 'aria-labelledby': 'curriculo-title' },
    h('p', { class: 'block-index', 'aria-hidden': 'true' }, '06'),
    h('h2', { id: 'curriculo-title', class: 'resume-title', 'data-reveal': '' }, t.resumeTitle[0], h('em', {}, t.resumeTitle[1]), t.resumeTitle[2]),
    h(
      'p',
      { class: 'resume-note', 'data-reveal': '' },
      when ? t.resumeSynced(when) : t.resumeNote,
    ),
    button,
  )
}
