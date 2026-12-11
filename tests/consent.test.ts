// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mountConsent, storedConsent } from '../src/ui/consent'
import { UI } from '../src/i18n/ui'

type Layer = unknown[]
const isArgs = (e: unknown) => Object.prototype.toString.call(e) === '[object Arguments]'
const consentUpdates = () =>
  ((window as unknown as { dataLayer: Layer }).dataLayer ?? [])
    .filter(isArgs)
    .map((e) => [...(e as unknown[])])
    .filter((c) => c[0] === 'consent' && c[1] === 'update')

let stop: (() => void) | null = null
beforeEach(() => {
  localStorage.clear()
  document.body.replaceChildren()
  ;(window as unknown as { dataLayer?: Layer }).dataLayer = []
})
afterEach(() => {
  stop?.()
  stop = null
})

const banner = () => document.querySelector<HTMLElement>('.consent')
const button = (name: 'accept' | 'reject') => banner()!.querySelector<HTMLButtonElement>(`[data-consent="${name}"]`)!

describe('cookie notice', () => {
  it('shows on a first visit, in the page language, without blocking it', () => {
    stop = mountConsent(UI.pt).destroy
    const el = banner()!
    expect(el.hidden).toBe(false)
    expect(el.getAttribute('role')).toBe('region')
    expect(el.getAttribute('aria-label')).toBe(UI.pt.consentAria)
    expect(el.textContent).toContain(UI.pt.consentText)
    expect(button('accept').textContent).toBe(UI.pt.consentAccept)
    expect(button('reject').textContent).toBe(UI.pt.consentReject)
    expect(document.querySelector('.consent img, .consent script')).toBeNull()
  })

  it('accepting turns analytics on, remembers it and hides the notice', () => {
    stop = mountConsent(UI.pt).destroy
    button('accept').click()
    expect(localStorage.getItem('consent')).toBe('granted')
    expect(storedConsent()).toBe('granted')
    expect(consentUpdates()).toEqual([['consent', 'update', { analytics_storage: 'granted' }]])
    expect(banner()!.hidden).toBe(true)
  })

  it('rejecting keeps analytics off and remembers it', () => {
    stop = mountConsent(UI.pt).destroy
    button('reject').click()
    expect(localStorage.getItem('consent')).toBe('denied')
    expect(consentUpdates()).toEqual([['consent', 'update', { analytics_storage: 'denied' }]])
    expect(banner()!.hidden).toBe(true)
  })

  it('never asks for ads consent', () => {
    stop = mountConsent(UI.pt).destroy
    button('accept').click()
    expect(JSON.stringify(consentUpdates())).not.toMatch(/ad_/)
  })

  it('stays hidden after a choice, and reopens from the preferences link', () => {
    localStorage.setItem('consent', 'denied')
    const c = mountConsent(UI.en)
    stop = c.destroy
    expect(banner()!.hidden).toBe(true)
    c.open()
    expect(banner()!.hidden).toBe(false)
    expect(document.activeElement).toBe(button('accept'))
    expect(banner()!.textContent).toContain(UI.en.consentText)
  })

  it('ignores tampered values in storage', () => {
    localStorage.setItem('consent', '<img src=x onerror=alert(1)>')
    expect(storedConsent()).toBeNull()
    stop = mountConsent(UI.pt).destroy
    expect(banner()!.hidden).toBe(false)
  })

  it('removes itself on destroy, so a language switch does not stack notices', () => {
    const a = mountConsent(UI.pt)
    a.destroy()
    stop = mountConsent(UI.en).destroy
    expect(document.querySelectorAll('.consent')).toHaveLength(1)
  })

  it('has its strings in both languages, with no dashes', () => {
    for (const lang of ['pt', 'en'] as const)
      for (const k of ['consentText', 'consentAccept', 'consentReject', 'consentAria', 'consentPrefs'] as const) {
        expect(UI[lang][k], `${lang} ${k}`).toBeTruthy()
        expect(UI[lang][k]).not.toMatch(/[\u2013\u2014]/)
      }
  })

  it('reads the same storage key and value as the tags loader', () => {
    const loader = readFileSync(join(__dirname, '../public/gtm.js'), 'utf8')
    expect(loader).toContain("getItem('consent')")
    expect(loader).toContain("=== 'granted'")
  })
})
