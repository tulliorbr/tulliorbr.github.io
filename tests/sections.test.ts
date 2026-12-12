// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import fixture from './fixtures/apify-profile.json'
import { normalizeApifyProfile } from '../src/lib/linkedin/normalize'
import { h, link } from '../src/ui/dom'
import { renderAbout, renderExperience, renderEducation, renderProjects, renderResume, renderTechList } from '../src/ui/sections'
import { localImage } from '../src/ui/dom'
import { UI } from '../src/i18n/ui'

const t = UI.pt

const XSS = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>'
const { profile } = normalizeApifyProfile(fixture[0], 'https://www.linkedin.com/in/tulliorrauber/')

describe('dom helpers', () => {
  it('renders strings as text, never as HTML', () => {
    const el = h('p', {}, XSS)
    expect(el.textContent).toBe(XSS)
    expect(el.querySelector('img,script')).toBeNull()
  })
  it('refuses unsafe hrefs', () => {
    expect(link('javascript:alert(1)', 'x')).toBeNull()
    expect(link('http://x.com', 'x')).toBeNull()
  })
  it('opens external links safely', () => {
    const a = link('https://github.com/x', 'gh')!
    expect(a.getAttribute('rel')).toBe('noopener noreferrer')
    expect(a.getAttribute('target')).toBe('_blank')
  })
  it('refuses inline style attributes (blocked by the CSP)', () => {
    expect(() => h('div', { style: 'color:red' })).toThrow()
  })
  it('refuses event handler attributes', () => {
    expect(() => h('div', { onclick: 'alert(1)' } as never)).toThrow()
  })
})

describe('sections', () => {
  it('renders experience grouped by company as a timeline without cards', () => {
    const el = renderExperience(profile, t)!
    expect(el.textContent).toContain('Data4Company')
    expect(el.textContent).toContain('Engenheiro de Dados')
    expect(el.textContent).toContain('jan 2024 até hoje')
    expect(el.querySelectorAll('[data-company]').length).toBe(2)
    expect(el.querySelector('.card')).toBeNull()
  })

  it('escapes hostile scraped content', () => {
    const hostile = { ...profile, experience: [{ ...profile.experience[0]!, title: XSS, description: XSS }] }
    const el = renderExperience(hostile, t)!
    expect(el.querySelector('img,script')).toBeNull()
    expect(el.textContent).toContain('onerror')
  })

  it('hides empty sections', () => {
    expect(renderExperience({ ...profile, experience: [] }, t)).toBeNull()
    expect(renderEducation({ ...profile, education: [], certifications: [], languages: [] }, t)).toBeNull()
    expect(renderProjects([], [], t)).toBeNull()
  })

  it('shows the synced photo with a cache busting hash', () => {
    const el = renderAbout({ ...profile, photo: { file: 'profile.jpg', hash: 'abcdef123456' } }, t)!
    expect(el.querySelector('img')?.getAttribute('src')).toBe('./profile.jpg?v=abcdef123456')
    expect(renderAbout({ ...profile, photo: null }, t)!.querySelector('img')).toBeNull()
  })

  it('lets the About photo be opened large, through a labelled button', () => {
    const el = renderAbout({ ...profile, name: 'Tullio Rauber', photo: { file: 'profile.jpg', hash: 'abcdef123456' } }, t)!
    const btn = el.querySelector<HTMLButtonElement>('.about-photo button.shot-open[data-shot]')!
    expect(btn.type).toBe('button')
    expect(btn.getAttribute('aria-label')).toBe(t.shotOpen(t.photoAlt('Tullio Rauber')))
    expect(btn.querySelector('img')?.getAttribute('src')).toBe('./profile.jpg?v=abcdef123456')
    expect(renderAbout({ ...profile, photo: null }, t)!.querySelector('[data-shot]')).toBeNull()
  })

  it('opens the About section with the full name in evidence, the current role and the city', () => {
    const current = { ...profile.experience[0]!, title: 'Desenvolvedor Full Stack', company: 'Data4Company', current: true, end: null }
    const el = renderAbout({ ...profile, name: 'Tullio Rauber', location: 'Porto Alegre, RS', experience: [current] }, t)!
    const name = el.querySelector('.about-name')!
    expect(name.tagName).toBe('H3')
    expect(name.textContent).toBe('Tullio Rauber')
    expect(el.querySelector('.about-hello')!.textContent).toBe(t.aboutHello)
    expect(el.querySelector('.about-role')!.textContent).toBe('Desenvolvedor Full Stack na Data4Company')
    expect(el.querySelector('.about-place')!.textContent).toBe('Porto Alegre, RS')
    // The name comes before the bio.
    expect(name.compareDocumentPosition(el.querySelector('.about-text')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('leaves out the role and the city when there are none, and keeps a hostile name as text', () => {
    const el = renderAbout({ ...profile, name: XSS, location: '', experience: [] }, t)!
    expect(el.querySelector('.about-name')!.textContent).toBe(XSS)
    expect(el.querySelector('.about-name script, .about-name img')).toBeNull()
    expect(el.querySelector('.about-role')).toBeNull()
    expect(el.querySelector('.about-place')).toBeNull()
  })

  it('speaks English in the About opening', () => {
    const current = { ...profile.experience[0]!, title: 'Full Stack Developer', company: 'Data4Company', current: true, end: null }
    const el = renderAbout({ ...profile, experience: [current] }, UI.en)!
    expect(el.querySelector('.about-hello')!.textContent).toBe("Hi, I'm")
    expect(el.querySelector('.about-role')!.textContent).toBe('Full Stack Developer at Data4Company')
  })

  it('refuses remote or tricky local images', () => {
    for (const p of ['https://evil.com/x.jpg', '../x.jpg', 'javascript:x', './x.html', '//evil.com/x.jpg'])
      expect(() => localImage(p, 'x')).toThrow()
  })

  it('renders education', () => {
    const el = renderEducation(profile, t)!
    expect(el.textContent).toContain('Universidade Federal')
    expect(el.textContent).toContain('2015 a 2019')
  })

  it('renders projects with technology names and safe links only', () => {
    const el = renderProjects(
      [
        {
          name: 'A', summary: 's', technologies: ['ts'], images: [],
          links: [{ label: 'Site', url: 'https://a.com' }, { label: 'App', url: 'https://app.a.com' }],
        },
        { name: 'B', summary: 's', technologies: [], images: [], links: [{ label: 'x', url: 'javascript:alert(1)' as string }] },
      ],
      [{ id: 'ts', name: 'TypeScript', group: 'web', links: [] }],
      t,
    )!
    expect(el.textContent).toContain('TypeScript')
    const hrefs = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['https://a.com/', 'https://app.a.com/'])
    expect(el.textContent).toContain('App')
  })

  it('shows project screenshots from public/projects only', () => {
    const el = renderProjects(
      [{ name: 'A', summary: 's', technologies: [], links: [], images: [{ file: 'projects/a-home.png', alt: 'Tela inicial' }] }],
      [],
      t,
    )!
    const img = el.querySelector('img')!
    expect(img.getAttribute('src')).toBe('./projects/a-home.png')
    expect(img.getAttribute('alt')).toBe('Tela inicial')
    const open = img.closest('button')!
    expect(open.getAttribute('type')).toBe('button')
    expect(open.getAttribute('data-shot')).toBe('0')
    expect(open.getAttribute('aria-label')).toBe(t.shotOpen('Tela inicial'))
    for (const p of ['./projects/../x.png', './a/b/c.png', './projects//x.png'])
      expect(() => localImage(p, 'x')).toThrow()
  })

  it('speaks English when asked', () => {
    const el = renderExperience(profile, UI.en)!
    expect(el.textContent).toContain('Journey')
    expect(el.textContent).toContain('Jan 2024 to present')
    expect(renderResume(profile, { href: './resume.pdf', filename: 'Resume.pdf' }, UI.en).textContent).toContain('Download resume')
  })

  it('renders a download link for the resume', () => {
    const el = renderResume(profile, { href: '/curriculo.pdf', filename: 'Curriculo.pdf' }, t)
    const a = el.querySelector('a[download]')!
    expect(a.getAttribute('href')).toBe('/curriculo.pdf')
    expect(a.getAttribute('download')).toBe('Curriculo.pdf')
  })

  it('lists every technology grouped, as an easy alternative to the neural view', () => {
    const techs = [
      { id: 'ts', name: 'TypeScript', group: 'Linguagens', links: [], note: 'Do front ao back' },
      { id: 'react', name: 'React', group: 'Front-end', links: [] },
      { id: 'py', name: 'Python', group: 'Linguagens', links: [] },
    ]
    const el = renderTechList(techs, [{ name: 'App', summary: 's', technologies: ['react'], links: [], images: [] }], t)
    const groups = [...el.querySelectorAll('[data-group]')]
    expect(groups.map((g) => g.querySelector('h3')?.textContent)).toEqual(['Linguagens', 'Front-end'])
    expect(groups[0]!.querySelectorAll('li').length).toBe(2)
    expect(el.textContent).toContain('Do front ao back')
    expect(el.textContent).toContain('App')
    expect(el.textContent).toContain('3')
    expect(el.querySelector('.card')).toBeNull()
  })

  it('lets you navigate from a description to related technologies and projects', () => {
    const techs = [
      { id: 'ts', name: 'TypeScript', group: 'Linguagens', links: ['react'] },
      { id: 'react', name: 'React', group: 'Front-end', links: [] },
    ]
    const el = renderTechList(techs, [{ name: 'App', summary: 's', technologies: ['ts'], links: [], images: [] }], t)
    const ts = el.querySelector('[data-tech-id="ts"]')!
    const goto = ts.querySelector<HTMLButtonElement>('button[data-goto-tech]')!
    expect(goto.textContent).toBe('React')
    expect(goto.dataset.gotoTech).toBe('react')
    const proj = ts.querySelector<HTMLButtonElement>('button[data-open-project]')!
    expect(proj.textContent).toBe('App')
    expect(proj.dataset.openProject).toBe('0')
  })

  it('escapes technology names in the list', () => {
    const el = renderTechList([{ id: 'x', name: XSS, group: 'g', links: [] }], [], t)
    expect(el.querySelector('img,script')).toBeNull()
  })
})
