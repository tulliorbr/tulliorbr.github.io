// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { track } from '../src/lib/analytics'
import { mountAnalytics } from '../src/ui/analytics'
import { CSP } from '../src/lib/csp'

const root = join(__dirname, '..')
const html = readFileSync(join(root, 'index.html'), 'utf8')
const gtm = readFileSync(join(root, 'public/gtm.js'), 'utf8')

type Layer = Record<string, unknown>[]
const layer = () => (window as unknown as { dataLayer: Layer }).dataLayer
const events = () => layer().filter((e) => typeof e.event === 'string' && !String(e.event).startsWith('gtm.'))
/** gtag() pushes the Arguments object itself: the Google tag only reads those. */
const isArgs = (e: unknown) => Object.prototype.toString.call(e) === '[object Arguments]'
const gtagCalls = () => layer().filter(isArgs).map((e) => [...(e as unknown as unknown[])])

beforeEach(() => {
  ;(window as unknown as { dataLayer?: Layer }).dataLayer = []
  document.body.replaceChildren()
})

describe('track', () => {
  it('pushes the event for Tag Manager and as a gtag event for GA4', () => {
    track('social_click', { network: 'linkedin' })
    expect(layer()[0]).toEqual({ event: 'social_click', network: 'linkedin' })
    expect(gtagCalls()).toEqual([['event', 'social_click', { network: 'linkedin' }]])
  })

  it('creates the dataLayer when GTM has not loaded', () => {
    delete (window as unknown as { dataLayer?: Layer }).dataLayer
    track('theme_change', { theme: 'dia' })
    expect(layer()[0]).toEqual({ event: 'theme_change', theme: 'dia' })
  })

  it('keeps only short plain values: no objects, no control characters, no huge strings', () => {
    track('nav_click', { section: 'sobre\u0000‮', long: 'x'.repeat(500), n: 3, ok: true, obj: { a: 1 } as never, fn: (() => 1) as never })
    const e = layer()[0]!
    expect(e.section).toBe('sobre')
    expect(String(e.long).length).toBeLessThanOrEqual(100)
    expect(e.n).toBe(3)
    expect(e.ok).toBe(true)
    expect('obj' in e).toBe(false)
    expect('fn' in e).toBe(false)
  })

  it('never lets a detail overwrite the event name', () => {
    track('froid_pet', { event: 'hacked' } as never)
    expect(layer()[0]!.event).toBe('froid_pet')
  })

  it('never breaks the page when the dataLayer is broken', () => {
    ;(window as unknown as { dataLayer: unknown }).dataLayer = { push: () => { throw new Error('x') } }
    expect(() => track('froid_pet')).not.toThrow()
  })
})

describe('mountAnalytics', () => {
  let stopLast: (() => void) | null = null
  afterEach(() => {
    stopLast?.()
    stopLast = null
  })
  function page(markup: string) {
    // Static test markup written here, not user content.
    const tpl = document.createElement('template')
    tpl.innerHTML = markup
    document.body.append(tpl.content)
    stopLast = mountAnalytics(document)
    return stopLast
  }
  const click = (sel: string) => document.querySelector<HTMLElement>(sel)!.click()

  it('tracks social networks, the e-mail and the resume download without personal data', () => {
    page(`
      <a class="social" data-kind="linkedin" href="https://linkedin.com/in/x"><span>LinkedIn</span></a>
      <a class="contact-mail" href="mailto:me@example.com"><span>me@example.com</span></a>
      <button class="contact-copy">copiar</button>
      <a class="download" href="./curriculo.pdf">baixar</a>`)
    click('.social span')
    click('.contact-mail')
    click('.contact-copy')
    click('.download')
    expect(events()).toEqual([
      { event: 'social_click', network: 'linkedin' },
      { event: 'contact_email_click' },
      { event: 'contact_email_copy' },
      { event: 'resume_download', file: 'curriculo.pdf' },
    ])
    expect(JSON.stringify(layer())).not.toContain('example.com')
  })

  it('tracks certificates, their filter and project drawers', () => {
    page(`
      <div class="cert-filter"><button>Todas</button><button data-issuer="Udemy">Udemy</button></div>
      <li class="cert" data-issuer="Alura"><span class="cert-name">React</span><a class="cert-link" href="https://x.com">ver</a></li>
      <li class="project"><button class="project-toggle" aria-expanded="true"><span class="project-name">Psycat</span></button>
        <p class="project-links"><a href="https://github.com/x">GitHub</a></p></li>
      <li class="project"><button class="project-toggle closed" aria-expanded="false"><span class="project-name">Outro</span></button></li>`)
    click('.cert-filter [data-issuer]')
    click('.cert-filter button')
    click('.cert-link')
    click('.project-toggle')
    click('.project-toggle.closed')
    click('.project-links a')
    expect(events()).toEqual([
      { event: 'certificate_filter', issuer: 'Udemy' },
      { event: 'certificate_filter', issuer: 'all' },
      { event: 'certificate_open', issuer: 'Alura', certificate: 'React' },
      { event: 'project_open', project: 'Psycat' },
      { event: 'project_link_click', project: 'Psycat', link: 'GitHub' },
    ])
  })

  it('tracks navigation, the technology view and the secret file button', () => {
    page(`
      <a class="nav-link" href="#projetos">Projetos</a>
      <a class="mnav-link" href="#sobre"><span>01</span>Sobre</a>
      <button data-view-btn="list">Lista</button>
      <button data-pet-open>🐾</button>`)
    click('.nav-link')
    click('.mnav-link span')
    click('[data-view-btn]')
    click('[data-pet-open]')
    expect(events()).toEqual([
      { event: 'nav_click', section: 'projetos', from: 'header' },
      { event: 'nav_click', section: 'sobre', from: 'menu' },
      { event: 'tech_view', view: 'list' },
      { event: 'froid_secret_button' },
    ])
  })

  it('ignores clicks on anything else and stops on cleanup', () => {
    const stop = page('<p class="x">texto</p><a class="social" data-kind="github" href="https://github.com/x">gh</a>')
    click('.x')
    stop()
    click('.social')
    expect(events()).toEqual([])
  })
})

describe('Google tags loader', () => {
  const run = (hostname: string, stored: string | null = null, storageThrows = false) => {
    const added: Record<string, unknown>[] = []
    const ctx: Record<string, unknown> = {
      location: { hostname },
      Date,
      localStorage: {
        getItem: () => {
          if (storageThrows) throw new Error('private')
          return stored
        },
      },
      document: {
        createElement: () => ({}),
        head: { appendChild: (s: Record<string, unknown>) => added.push(s) },
      },
    }
    ctx.window = ctx
    runInNewContext(gtm, ctx)
    const dl = (ctx.dataLayer ?? []) as unknown[]
    return { added: added.map((s) => s.src), dataLayer: dl, calls: dl.filter(isArgs).map((e) => [...(e as unknown[])]) }
  }

  it('loads the GA4 Google tag and the Tag Manager container only on the real site', () => {
    for (const host of ['tulliorauber.com', 'www.tulliorauber.com', 'tulliorbr.github.io']) {
      const { added } = run(host)
      expect(added, host).toEqual([
        'https://www.googletagmanager.com/gtm.js?id=GTM-W76L6J6B',
        'https://www.googletagmanager.com/gtm.js?id=GTM-K42V56Z6',
      ])
    }
  })

  it('stays off locally and on look alike hosts', () => {
    for (const host of ['localhost', '127.0.0.1', 'tulliorauber.com.evil.example', 'eviltulliorauber.com']) expect(run(host).added, host).toEqual([])
  })

  it('starts with analytics and ads denied, before any tag loads (Consent Mode v2)', () => {
    const { calls, dataLayer } = run('tulliorauber.com')
    expect(calls[0]).toEqual([
      'consent',
      'default',
      { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', wait_for_update: 500 },
    ])
    expect(dataLayer.findIndex(isArgs)).toBe(0)
  })

  it('grants analytics, never ads, when the visitor already accepted', () => {
    const [, , state] = run('tulliorauber.com', 'granted').calls[0]! as [string, string, Record<string, string>]
    expect(state.analytics_storage).toBe('granted')
    expect(state.ad_storage).toBe('denied')
    expect(state.ad_user_data).toBe('denied')
  })

  it('treats anything else in storage, or blocked storage, as denied', () => {
    for (const stored of ['denied', 'GRANTED', '"><script>', 'true'])
      expect((run('tulliorauber.com', stored).calls[0]![2] as Record<string, string>).analytics_storage, stored).toBe('denied')
    expect((run('tulliorauber.com', 'granted', true).calls[0]![2] as Record<string, string>).analytics_storage).toBe('denied')
  })

  it('is an external file loaded from the head, with no inline script', () => {
    expect(html).toMatch(/<script src="\.\/gtm\.js" async><\/script>[\s\S]*<\/head>/)
    expect(html).not.toMatch(/<script>(?!<)/)
    expect(gtm).not.toMatch(/innerHTML|eval\(|Function\(|document\.write/)
  })
})

describe('content security policy with analytics', () => {
  const directive = (name: string) => CSP.split('; ').find((d) => d.startsWith(`${name} `)) ?? ''

  it('allows only Google Tag Manager as an extra script origin, never inline or eval', () => {
    expect(directive('script-src')).toBe("script-src 'self' https://www.googletagmanager.com")
    // No inline, no eval, no bare * or https: wildcards.
    expect(CSP).not.toMatch(/unsafe-inline|unsafe-eval|\s\*(\s|;|$)|\shttps:(\s|;|$)/)
  })

  it('lets analytics send hits only to Google Analytics and Tag Manager', () => {
    expect(directive('connect-src').split(' ').slice(1).sort()).toEqual(
      // www.google.com/g/collect: the Google tag sends a copy of each GA4 hit there.
      ["'self'", 'https://*.analytics.google.com', 'https://*.google-analytics.com', 'https://*.googletagmanager.com', 'https://www.google.com'].sort(),
    )
    expect(directive('img-src')).toContain('https://*.google-analytics.com')
    expect(directive('frame-src')).toBe("frame-src 'none'")
  })
})
