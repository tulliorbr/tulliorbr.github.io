import type { UIStrings } from '../i18n/ui'
import { gtag } from '../lib/analytics'
import { h } from './dom'

export type Consent = 'granted' | 'denied'
const KEY = 'consent'

/** The saved choice, or null when the visitor has not chosen (or storage holds anything else). */
export function storedConsent(): Consent | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'granted' || v === 'denied' ? v : null
  } catch {
    return null
  }
}

/** A small notice in the corner: analytics cookies only after "accept". Ads are never asked for. */
export function mountConsent(t: UIStrings): { open: () => void; destroy: () => void } {
  const accept = h('button', { type: 'button', class: 'consent-accept', 'data-consent': 'accept' }, t.consentAccept)
  const reject = h('button', { type: 'button', class: 'consent-reject', 'data-consent': 'reject' }, t.consentReject)
  const el = h(
    'div',
    { class: 'consent', role: 'region', 'aria-label': t.consentAria, hidden: storedConsent() !== null },
    h('span', { class: 'consent-paw', 'aria-hidden': 'true' }, '🍪'),
    h('p', { class: 'consent-text' }, t.consentText),
    h('div', { class: 'consent-actions' }, reject, accept),
  )
  const choose = (v: Consent) => {
    try {
      localStorage.setItem(KEY, v)
    } catch {
      /* private mode: the notice will ask again next visit */
    }
    gtag('consent', 'update', { analytics_storage: v })
    el.hidden = true
  }
  accept.addEventListener('click', () => choose('granted'))
  reject.addEventListener('click', () => choose('denied'))
  document.body.append(el)
  return {
    open: () => {
      el.hidden = false
      accept.focus()
    },
    destroy: () => el.remove(),
  }
}
