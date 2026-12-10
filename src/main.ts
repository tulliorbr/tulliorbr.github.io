import '@fontsource-variable/fraunces/soft.css'
import '@fontsource-variable/fraunces/soft-italic.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/jetbrains-mono/400.css'
import './styles.css'
import { loadRawContent, localizeContent } from './lib/content'
import { loadProfile } from './lib/profile'
import { detectLang, type Lang } from './lib/i18n'
import { translateProfile } from './lib/translate'
import { UI, type UIStrings } from './i18n/ui'
import { h, link } from './ui/dom'
import { renderAbout, renderEducation, renderExperience, renderProjects, renderResume, renderTechList } from './ui/sections'
import { renderPetDialog } from './ui/pet'
import { mountMenu, renderMenu } from './ui/menu'
import { mountCursor } from './ui/fx/cursor'
import { mountPaws } from './ui/fx/paws'
import { mountReveal, mountScrollFx } from './ui/fx/reveal'
import { burst, mountMagnetic } from './ui/fx/magnetic'
import { mountNeural } from './ui/neural/neural'
import type { Mascot } from './ui/three/mascot'

const baseProfile = loadProfile()
const raw = loadRawContent()
const petName = raw.site.pet.name
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
// Phones and tablets: no hover, so copy and defaults change.
const touch = matchMedia('(hover: none), (pointer: coarse)').matches
const narrow = matchMedia('(max-width: 760px)').matches
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!

// ---- Language ---------------------------------------------------------------
const storage = {
  get: () => {
    try {
      return localStorage.getItem('lang')
    } catch {
      return null
    }
  },
  set: (v: Lang) => {
    try {
      localStorage.setItem('lang', v)
    } catch {
      /* private mode: the choice just will not persist */
    }
  },
}
const savedView = (() => {
  try {
    return localStorage.getItem('techView')
  } catch {
    return null
  }
})()
// The list is easier to read on a small screen; the network stays one tap away.
let techView: 'net' | 'list' = savedView === 'list' || savedView === 'net' ? savedView : narrow ? 'list' : 'net'
let lang = detectLang({ param: new URLSearchParams(location.search).get('lang'), stored: storage.get(), browser: navigator.languages })
let t: UIStrings = UI[lang]
let pageTitle = document.title
let dog: Mascot | null = null

// ---- Static bits that never change with the language ---------------------------
$('[data-name]').textContent = baseProfile.name
$('[data-monogram]').textContent = baseProfile.name.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('')
mountCursor()
mountPaws()
const refreshScroll = mountScrollFx()

// ---- Render everything that speaks ---------------------------------------------
const flow = $('[data-flow]')
const nav = $('[data-nav]')
const foot = $('[data-footer]')
const langBtn = $<HTMLButtonElement>('[data-lang]')
let cleanups: (() => void)[] = []
let petDialog: HTMLDialogElement | null = null

function renderPhrase(phrase: string, highlight: string) {
  const el = $('[data-phrase]')
  el.replaceChildren()
  el.setAttribute('aria-label', phrase)
  phrase.split(' ').forEach((word, i) => {
    const clean = word.replace(/[.,!?;:]/g, '').toLowerCase()
    const inner = h(clean === highlight.toLowerCase() ? 'em' : 'span', { class: 'w-in' }, word)
    const w = h('span', { class: 'w', 'aria-hidden': 'true' }, inner)
    w.style.setProperty('--i', String(i))
    el.append(w, ' ')
  })
}

function render() {
  cleanups.forEach((fn) => fn())
  cleanups = []
  t = UI[lang]
  const { site, technologies, projects } = localizeContent(raw, lang)
  const profile = translateProfile(baseProfile, raw.pairs, lang)
  const firstName = profile.name.split(' ')[0] ?? profile.name

  document.documentElement.lang = t.htmlLang
  pageTitle = document.title = t.docTitle(profile.name)
  document.querySelector('meta[name="description"]')?.setAttribute('content', t.docDescription(profile.name))
  $('.skip').textContent = t.skip
  $('[data-monogram]').setAttribute('aria-label', t.home)
  nav.setAttribute('aria-label', t.navAria)
  $('[data-by]').textContent = t.by
  $('[data-dog]').setAttribute('aria-label', t.dogAria(petName))
  $('[data-dog-hint]').textContent = touch ? t.dogHintTouch(petName) : t.dogHint(petName)
  $('.scroll-cue').setAttribute('aria-label', t.scrollCue)
  langBtn.setAttribute('aria-label', t.langSwitch)
  langBtn.dataset.current = lang

  // Hero
  $('[data-headline]').textContent = profile.headline || t.greeting(firstName)
  $('[data-intro]').textContent = site.intro
  renderPhrase(site.phrase, site.phraseHighlight)

  // Sections
  const pdfName = `${t.resumePrefix}-${profile.name.normalize('NFD').replace(/[^\w\s]/g, '').trim().replace(/\s+/g, '-')}.pdf`
  const techSection = technologies.length
    ? h(
        'section',
        { id: 'tecnologias', class: 'block neural', 'aria-labelledby': 'tecnologias-title', 'data-view': techView },
        h(
          'header',
          { class: 'block-head', 'data-reveal': '' },
          h('span', { class: 'block-index', 'aria-hidden': 'true' }, '04'),
          h('h2', { id: 'tecnologias-title', 'data-scramble': '' }, t.techTitle),
          h('p', { class: 'block-kicker' }, t.techKicker),
          h(
            'div',
            { class: 'view-switch', role: 'group', 'aria-label': t.techViewAria },
            h('button', { type: 'button', 'data-view-btn': 'net', 'aria-pressed': String(techView === 'net') }, h('span', { 'aria-hidden': 'true' }, '✺ '), t.techViewNet),
            h('button', { type: 'button', 'data-view-btn': 'list', 'aria-pressed': String(techView === 'list') }, h('span', { 'aria-hidden': 'true' }, '☰ '), t.techViewList),
          ),
        ),
        h('div', { class: 'neural-stage', 'data-neural': '' }),
        renderTechList(technologies, projects, t),
      )
    : null
  const sections = [
    renderAbout(profile, t),
    renderExperience(profile, t),
    renderEducation(profile, t),
    techSection,
    renderProjects(projects, technologies, t),
    renderResume(profile, { href: `./${t.resumeFile}`, filename: pdfName }, t),
  ].filter((s): s is HTMLElement => !!s)
  flow.replaceChildren(...sections)
  $('.scroll-cue').setAttribute('href', `#${sections[0]?.id ?? 'curriculo'}`)

  const labels: Record<string, string> = {
    sobre: t.aboutTitle, trajetoria: t.journeyTitle, formacao: t.studyTitle,
    tecnologias: t.techTitle, projetos: t.projectsTitle, curriculo: t.resumeIndexTitle,
  }
  nav.replaceChildren(
    ...sections.map((s) => {
      const a = h('a', { class: 'nav-link' }, labels[s.id] ?? s.id)
      a.setAttribute('href', `#${s.id}`)
      return a
    }),
  )
  document.getElementById('mnav')?.remove()
  const menu = document.body.appendChild(renderMenu(sections.map((s) => ({ id: s.id, label: labels[s.id] ?? s.id })), t))
  cleanups.push(mountMenu($<HTMLButtonElement>('[data-menu]'), menu, t))

  // Footer
  const links = site.links.map((l) => link(l.url, l.label)).filter((a): a is HTMLAnchorElement => !!a)
  const synced = profile.syncedAt ? t.footSynced(new Date(profile.syncedAt).toLocaleDateString(t.dateLocale)) : t.footSyncedAuto
  foot.replaceChildren(
    h('p', { class: 'foot-big' }, t.footTalk[0], h('em', {}, t.footTalk[1]), t.footTalk[2]),
    h('p', { class: 'foot-links' }, links, site.email ? h('span', {}, site.email) : null),
    h(
      'p',
      { class: 'foot-small' },
      `${synced} ${t.footMade(petName)} `,
      h('button', { class: 'foot-pet', type: 'button', 'data-pet-open': '', 'aria-label': t.footPet(petName), 'data-cursor': '?' }, '🐾'),
    ),
  )

  // Froid's secret file
  petDialog?.remove()
  petDialog = document.body.appendChild(renderPetDialog(site.pet, t))

  // Effects bound to the new nodes
  cleanups.push(mountReveal(flow, reducedMotion))
  mountMagnetic(flow)
  const neuralRoot = flow.querySelector<HTMLElement>('[data-neural]')
  if (neuralRoot) cleanups.push(mountNeural(neuralRoot, technologies, projects, { reducedMotion, t: { ...t, techHint: touch ? t.techHintTouch : t.techHint } }))
  refreshScroll()
}
render()

langBtn.addEventListener('click', () => {
  lang = lang === 'pt' ? 'en' : 'pt'
  storage.set(lang)
  const url = new URL(location.href)
  url.searchParams.set('lang', lang)
  history.replaceState(null, '', url)
  render()
  const r = langBtn.getBoundingClientRect()
  burst(r.left + r.width / 2 + scrollX, r.bottom + scrollY, lang === 'pt' ? ['🇧🇷', '✨'] : ['🇺🇸', '✨'], 6)
})

// Technologies: switch between the neural network and the plain list.
flow.addEventListener('click', (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('[data-view-btn]')
  if (!btn) return
  techView = btn.dataset.viewBtn === 'list' ? 'list' : 'net'
  try {
    localStorage.setItem('techView', techView)
  } catch {
    /* private mode */
  }
  const section = btn.closest<HTMLElement>('#tecnologias')!
  section.dataset.view = techView
  section.querySelectorAll('[data-view-btn]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
  // List items start hidden until revealed; reveal them right away when the list opens.
  section.querySelectorAll('.tech-list [data-reveal]').forEach((el) => el.classList.add('in'))
  refreshScroll()
})

// Projects open and close like drawers.
flow.addEventListener('click', (e) => {
  const btn = (e.target as Element).closest<HTMLButtonElement>('.project-toggle')
  if (!btn) return
  const open = btn.getAttribute('aria-expanded') !== 'true'
  btn.setAttribute('aria-expanded', String(open))
  const item = btn.closest('.project')
  item?.classList.toggle('open', open)
  item?.querySelector('.project-detail')?.toggleAttribute('inert', !open)
})

// ---- Easter egg: Froid's secret file ------------------------------------------------
function openPet() {
  if (!petDialog || petDialog.open) return
  petDialog.showModal()
  dog?.trigger({ type: 'pet' })
  burst(innerWidth / 2 + scrollX, innerHeight * 0.4 + scrollY, ['💛', '🐾', '🦴'], 14)
}
document.addEventListener('click', (e) => {
  const target = e.target as Element
  if (target.closest('[data-pet-open]')) return openPet()
  // Close with the × or by clicking the blurred backdrop around the content.
  if (petDialog?.open && (target.closest('[data-close]') || target === petDialog)) petDialog.close()
})

// ---- Mascot -------------------------------------------------------------------------
const bubble = $('[data-bubble]')
let bubbleTimer = 0
const say = (text: string, ms = 1600) => {
  bubble.textContent = text
  bubble.classList.add('show')
  clearTimeout(bubbleTimer)
  bubbleTimer = window.setTimeout(() => bubble.classList.remove('show'), ms)
}

const dogCanvas = $<HTMLCanvasElement>('[data-dog]')
const dogPoint = () => {
  const r = dogCanvas.getBoundingClientRect()
  return [r.left + r.width / 2 + scrollX, r.top + r.height * 0.32 + scrollY] as const
}
dogCanvas.addEventListener('dblclick', openPet)

import('./ui/three/mascot')
  .then(({ createMascot }) => {
    dog = createMascot(dogCanvas, { reducedMotion })
    dog.onMood((m) => {
      const [x, y] = dogPoint()
      if (m === 'happy') {
        burst(x, y, ['💛', '🤍', '💛'], 7)
        say(t.moodHappy[Math.floor(Math.random() * t.moodHappy.length)]!)
      }
      if (m === 'zoomies') {
        burst(x, y, ['✨', '💨', '⭐'], 12)
        say(t.moodZoomies, 2000)
      }
      if (m === 'curious') say('?', 900)
      if (m === 'sleepy') say(t.moodSleepy, 4000)
      dogCanvas.dataset.mood = m
    })
    document.addEventListener('click', (e) => {
      if ((e.target as Element).closest('.download')) dog?.trigger({ type: 'pet' })
    })
  })
  .catch(() => document.documentElement.classList.add('no-webgl'))

// Secret words: "auau" or "woof" for zoomies, his name for the secret file.
let typed = ''
addEventListener('keydown', (e) => {
  if (e.key.length !== 1) return
  typed = (typed + e.key.toLowerCase()).slice(-20)
  if (typed.endsWith(petName.toLowerCase())) {
    typed = ''
    openPet()
  } else if (typed.endsWith('auau') || typed.endsWith('woof')) {
    typed = ''
    dog?.trigger({ type: 'zoomies' })
  }
})

document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('.download')) return
  const ev = e as MouseEvent
  burst(ev.pageX, ev.pageY, ['🦴', '📄', '🦴'], 9)
})

// Tiny touches.
document.addEventListener('visibilitychange', () => {
  document.title = document.hidden ? t.tabAway(petName) : pageTitle
})
console.log(`%c${t.console(petName)}`, 'font: 600 14px sans-serif; color: #e3a857')
