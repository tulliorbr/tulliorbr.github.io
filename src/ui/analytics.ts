import { track } from '../lib/analytics'

const text = (el: Element | null | undefined) => el?.textContent?.trim() ?? ''

/** One delegated listener for the clicks worth knowing about. Returns a cleanup. */
export function mountAnalytics(root: Document | HTMLElement): () => void {
  const onClick = (e: Event) => {
    const target = e.target
    if (!(target instanceof Element)) return
    const social = target.closest<HTMLElement>('a.social')
    if (social) return track('social_click', { network: social.dataset.kind ?? 'other' })
    if (target.closest('.contact-mail')) return track('contact_email_click')
    if (target.closest('.contact-copy')) return track('contact_email_copy')
    const download = target.closest<HTMLAnchorElement>('a.download')
    if (download) return track('resume_download', { file: (download.getAttribute('href') ?? '').split('/').pop() ?? '' })

    const certLink = target.closest('.cert-link')
    if (certLink) {
      const cert = certLink.closest<HTMLElement>('.cert')
      return track('certificate_open', { issuer: cert?.dataset.issuer ?? '', certificate: text(cert?.querySelector('.cert-name')) })
    }
    const filter = target.closest<HTMLElement>('.cert-filter button')
    if (filter) return track('certificate_filter', { issuer: filter.dataset.issuer ?? 'all' })

    const project = target.closest('.project')
    const projectName = text(project?.querySelector('.project-name'))
    // main.ts flips aria-expanded before this listener runs: "true" means it just opened.
    const toggle = target.closest('.project-toggle')
    if (toggle) return toggle.getAttribute('aria-expanded') === 'true' ? track('project_open', { project: projectName }) : undefined
    const projectLink = target.closest('.project-links a')
    if (projectLink) return track('project_link_click', { project: projectName, link: text(projectLink) })

    const nav = target.closest<HTMLAnchorElement>('a.nav-link, a.mnav-link')
    if (nav)
      return track('nav_click', {
        section: (nav.getAttribute('href') ?? '').replace(/^#/, ''),
        from: nav.classList.contains('mnav-link') ? 'menu' : 'header',
      })
    const view = target.closest<HTMLElement>('[data-view-btn]')
    if (view) return track('tech_view', { view: view.dataset.viewBtn ?? '' })
    if (target.closest('[data-pet-open]')) return track('froid_secret_button')
  }
  root.addEventListener('click', onClick)
  return () => root.removeEventListener('click', onClick)
}
