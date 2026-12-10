// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { renderContact, socialKind } from '../src/ui/contact'
import { mailtoHref } from '../src/lib/url'
import { UI } from '../src/i18n/ui'

const t = UI.pt
const links = [
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/someone/' },
  { label: 'GitHub', url: 'https://github.com/someone' },
  { label: 'Instagram', url: 'https://www.instagram.com/someone/' },
]

describe('socialKind', () => {
  it('knows the networks by their host', () => {
    expect(socialKind('https://www.linkedin.com/in/x/')).toBe('linkedin')
    expect(socialKind('https://github.com/x')).toBe('github')
    expect(socialKind('https://instagram.com/x')).toBe('instagram')
  })
  it('is not fooled by the name in the path or in a look-alike host', () => {
    expect(socialKind('https://evil.com/github.com')).toBe('web')
    expect(socialKind('https://github.com.evil.com/x')).toBe('web')
    expect(socialKind('javascript:alert(1)')).toBe('web')
  })
})

describe('mailtoHref', () => {
  it('builds a mailto link for a plain address', () => {
    expect(mailtoHref('raubert@outlook.com')).toBe('mailto:raubert@outlook.com')
  })
  it('refuses anything that could add headers or code', () => {
    expect(mailtoHref('a@b.com?bcc=x@y.com')).toBeNull()
    expect(mailtoHref('a@b.com\nbcc:x@y.com')).toBeNull()
    expect(mailtoHref('javascript:alert(1)')).toBeNull()
    expect(mailtoHref('')).toBeNull()
    expect(mailtoHref(null)).toBeNull()
  })
})

describe('contact area', () => {
  it('shows each network as a logo link that opens safely in a new tab', () => {
    const el = renderContact({ email: null, links }, t)
    const anchors = [...el.querySelectorAll<HTMLAnchorElement>('.social')]
    expect(anchors.map((a) => a.dataset.kind)).toEqual(['linkedin', 'github', 'instagram'])
    for (const a of anchors) {
      expect(a.querySelector('svg')).not.toBeNull()
      expect(a.target).toBe('_blank')
      expect(a.rel).toContain('noopener')
      expect(a.getAttribute('aria-label')).toContain(a.textContent!.trim())
    }
  })

  it('gives the e-mail its own spot, with a mailto link and a copy button', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const el = renderContact({ email: 'raubert@outlook.com', links }, t)
    const mail = el.querySelector<HTMLAnchorElement>('a.contact-mail')!
    expect(mail.getAttribute('href')).toBe('mailto:raubert@outlook.com')
    expect(mail.textContent).toContain('raubert@outlook.com')
    const copy = el.querySelector<HTMLButtonElement>('button.contact-copy')!
    copy.click()
    await Promise.resolve()
    await Promise.resolve()
    expect(writeText).toHaveBeenCalledWith('raubert@outlook.com')
    expect(el.querySelector('[role="status"]')?.textContent).toBe(t.footCopied)
  })

  it('leaves the e-mail out when there is none or it is unsafe', () => {
    expect(renderContact({ email: null, links }, t).querySelector('.contact-mail')).toBeNull()
    expect(renderContact({ email: 'a@b.com?bcc=x@y.com', links }, t).querySelector('.contact-mail')).toBeNull()
  })

  it('drops links that are not https and escapes labels', () => {
    const el = renderContact({ email: null, links: [{ label: '<img src=x onerror=alert(1)>', url: 'javascript:alert(1)' }, { label: '<b>x</b>', url: 'https://example.com' }] }, t)
    expect(el.querySelectorAll('.social').length).toBe(1)
    expect(el.querySelector('img,b')).toBeNull()
  })
})
