import type { UIStrings } from '../i18n/ui'
import { mailtoHref, safeHttpsUrl } from '../lib/url'
import { h, link } from './dom'

export type SocialKind = 'linkedin' | 'github' | 'instagram' | 'web'

const HOSTS: Record<string, Exclude<SocialKind, 'web'>> = {
  'linkedin.com': 'linkedin',
  'github.com': 'github',
  'instagram.com': 'instagram',
}

/** Which network a URL belongs to, judged by its exact host (or a subdomain of it). */
export function socialKind(url: string): SocialKind {
  const href = safeHttpsUrl(url)
  if (!href) return 'web'
  const host = new URL(href).hostname
  for (const [domain, kind] of Object.entries(HOSTS)) if (host === domain || host.endsWith(`.${domain}`)) return kind
  return 'web'
}

// Line icons (Lucide, ISC license), drawn as SVG nodes: no markup strings anywhere.
type Shape = [tag: string, attrs: Record<string, string>]
const ICONS: Record<SocialKind | 'mail' | 'copy' | 'check', Shape[]> = {
  linkedin: [
    ['path', { d: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z' }],
    ['rect', { width: '4', height: '12', x: '2', y: '9' }],
    ['circle', { cx: '4', cy: '4', r: '2' }],
  ],
  github: [
    ['path', { d: 'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4' }],
    ['path', { d: 'M9 18c-4.51 2-5-2-7-2' }],
  ],
  instagram: [
    ['rect', { width: '20', height: '20', x: '2', y: '2', rx: '5', ry: '5' }],
    ['path', { d: 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z' }],
    ['line', { x1: '17.5', x2: '17.51', y1: '6.5', y2: '6.5' }],
  ],
  web: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20' }],
  ],
  mail: [
    ['rect', { width: '20', height: '16', x: '2', y: '4', rx: '2' }],
    ['path', { d: 'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7' }],
  ],
  copy: [
    ['rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2' }],
    ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }],
  ],
  check: [['path', { d: 'M20 6 9 17l-5-5' }]],
}

const NS = 'http://www.w3.org/2000/svg'
function icon(name: keyof typeof ICONS): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg')
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'icon' }))
    svg.setAttribute(k, v)
  for (const [tag, attrs] of ICONS[name]) {
    const el = document.createElementNS(NS, tag)
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
    svg.append(el)
  }
  return svg
}

/** "Let's talk": the e-mail in its own spotlight, then each network as a logo. */
export function renderContact(site: { email: string | null; links: { label: string; url: string }[] }, t: UIStrings): HTMLElement {
  const mailHref = mailtoHref(site.email)
  let mail: HTMLElement | null = null
  if (mailHref && site.email) {
    const address = site.email
    const a = h('a', { class: 'contact-mail', 'data-magnetic': '' }, icon('mail'), h('span', {}, address))
    a.setAttribute('href', mailHref)
    const status = h('span', { class: 'contact-status', role: 'status' })
    const copy = h('button', { type: 'button', class: 'contact-copy', 'aria-label': t.footCopy }, icon('copy'), h('span', {}, t.footCopyShort))
    let timer = 0
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(address)
        status.textContent = t.footCopied
        copy.classList.add('done')
        copy.replaceChildren(icon('check'), h('span', {}, t.footCopied))
        clearTimeout(timer)
        timer = window.setTimeout(() => {
          status.textContent = ''
          copy.classList.remove('done')
          copy.replaceChildren(icon('copy'), h('span', {}, t.footCopyShort))
        }, 2200)
      } catch {
        // No clipboard (old browser or no permission): the mailto link still works.
        status.textContent = address
      }
    })
    mail = h('div', { class: 'contact-mail-row' }, h('p', { class: 'contact-label' }, t.footEmailLabel), h('div', { class: 'contact-mail-line' }, a, copy), status)
  }

  const socials = site.links
    .map((l) => {
      const kind = socialKind(l.url)
      const a = link(l.url, h('span', { class: 'social-orb' }, icon(kind)), h('span', { class: 'social-name' }, l.label))
      if (!a) return null
      a.className = 'social'
      a.dataset.kind = kind
      a.dataset.magnetic = ''
      a.setAttribute('aria-label', t.footOpens(l.label))
      return h('li', {}, a)
    })
    .filter((li): li is HTMLLIElement => !!li)

  return h(
    'div',
    { class: 'contact' },
    h('p', { class: 'foot-big' }, t.footTalk[0], h('em', {}, t.footTalk[1]), t.footTalk[2]),
    h('p', { class: 'contact-lead' }, t.footLead),
    mail,
    socials.length ? h('div', { class: 'contact-social' }, h('p', { class: 'contact-label' }, t.footSocialLabel), h('ul', { class: 'socials' }, socials)) : null,
  )
}
