import '@fontsource-variable/fraunces/soft.css'
import '@fontsource-variable/fraunces/soft-italic.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/jetbrains-mono/400.css'
import './styles.css'
import { loadContent } from './lib/content'
import { loadProfile } from './lib/profile'
import { h, link } from './ui/dom'
import { renderAbout, renderEducation, renderExperience, renderProjects, renderResume } from './ui/sections'
import { mountCursor } from './ui/fx/cursor'
import { mountPaws } from './ui/fx/paws'
import { mountReveal, mountScrollFx } from './ui/fx/reveal'
import { burst, mountMagnetic } from './ui/fx/magnetic'
import { mountNeural } from './ui/neural/neural'

const profile = loadProfile()
const { site, technologies, projects } = loadContent()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!

// ---- Hero -----------------------------------------------------------------
const firstName = profile.name.split(' ')[0] ?? profile.name
$('[data-name]').textContent = profile.name
$('[data-monogram]').textContent = profile.name.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('')
$('[data-headline]').textContent = profile.headline || `Olá, eu sou ${firstName}`
$('[data-intro]').textContent = site.intro

const phrase = $('[data-phrase]')
phrase.setAttribute('aria-label', site.phrase)
site.phrase.split(' ').forEach((word, i) => {
  const clean = word.replace(/[.,!?;:]/g, '').toLowerCase()
  const inner = h(clean === site.phraseHighlight.toLowerCase() ? 'em' : 'span', { class: 'w-in' }, word)
  const w = h('span', { class: 'w', 'aria-hidden': 'true' }, inner)
  w.style.setProperty('--i', String(i))
  phrase.append(w, ' ')
})
$('[data-dog-hint]').textContent = `clique no ${site.mascotName}`

// ---- Sections ---------------------------------------------------------------
const flow = $('[data-flow]')
const pdfName = `Curriculo-${profile.name.normalize('NFD').replace(/[^\w\s]/g, '').trim().replace(/\s+/g, '-')}.pdf`
const techSection = technologies.length
  ? h(
      'section',
      { id: 'tecnologias', class: 'block neural', 'aria-labelledby': 'tecnologias-title' },
      h(
        'header',
        { class: 'block-head', 'data-reveal': '' },
        h('span', { class: 'block-index', 'aria-hidden': 'true' }, '04'),
        h('h2', { id: 'tecnologias-title', 'data-scramble': '' }, 'Tecnologias'),
        h('p', { class: 'block-kicker' }, 'cada ferramenta é uma sinapse. toque em uma e veja o que ela acende'),
      ),
      h('div', { class: 'neural-stage', 'data-neural': '' }),
    )
  : null
const sections = [
  renderAbout(profile),
  renderExperience(profile),
  renderEducation(profile),
  techSection,
  renderProjects(projects, technologies),
  renderResume(profile, { href: './curriculo.pdf', filename: pdfName }),
].filter((s): s is HTMLElement => !!s)
flow.append(...sections)

$('.scroll-cue').setAttribute('href', `#${sections[0]?.id ?? 'curriculo'}`)

const nav = $('[data-nav]')
const labels: Record<string, string> = {
  sobre: 'Sobre', trajetoria: 'Trajetória', formacao: 'Formação', tecnologias: 'Tecnologias', projetos: 'Projetos', curriculo: 'Currículo',
}
for (const s of sections) {
  const a = h('a', { class: 'nav-link' }, labels[s.id] ?? s.id)
  a.setAttribute('href', `#${s.id}`)
  nav.append(a)
}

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

// ---- Footer -----------------------------------------------------------------
const foot = $('[data-footer]')
const links = site.links.map((l) => link(l.url, l.label)).filter((a): a is HTMLAnchorElement => !!a)
const synced = profile.syncedAt
  ? `Trajetória sincronizada com o LinkedIn em ${new Date(profile.syncedAt).toLocaleDateString('pt-BR')}.`
  : 'Trajetória sincronizada automaticamente com o LinkedIn.'
foot.append(
  h('p', { class: 'foot-big' }, 'Vamos ', h('em', {}, 'conversar'), '?'),
  h('p', { class: 'foot-links' }, links, site.email ? h('span', {}, site.email) : null),
  h('p', { class: 'foot-small' }, `${synced} Feito com código, dados e petiscos para o ${site.mascotName}.`),
)

// ---- Interactions ---------------------------------------------------------------
mountCursor()
mountPaws()
mountReveal(reducedMotion)
mountScrollFx()
mountMagnetic()

const neuralRoot = document.querySelector<HTMLElement>('[data-neural]')
if (neuralRoot) mountNeural(neuralRoot, technologies, projects, { reducedMotion })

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
import('./ui/three/mascot')
  .then(({ createMascot }) => {
    const dog = createMascot(dogCanvas, { reducedMotion })
    dog.onMood((m) => {
      const [x, y] = dogPoint()
      if (m === 'happy') {
        burst(x, y, ['💛', '🤍', '💛'], 7)
        say(['au au!', 'mais carinho!', 'eba!', 'au!'][Math.floor(Math.random() * 4)]!)
      }
      if (m === 'zoomies') {
        burst(x, y, ['✨', '💨', '⭐'], 12)
        say('ZOOMIES!', 2000)
      }
      if (m === 'curious') say('?', 900)
      if (m === 'sleepy') say('zzz', 4000)
      dogCanvas.dataset.mood = m
    })
    // Type the secret word to wake up the zoomies.
    let typed = ''
    const secret = ['auau', site.mascotName.toLowerCase()]
    addEventListener('keydown', (e) => {
      if (e.key.length !== 1) return
      typed = (typed + e.key.toLowerCase()).slice(-20)
      if (secret.some((s) => typed.endsWith(s))) {
        typed = ''
        dog.trigger({ type: 'zoomies' })
      }
    })
    document.querySelector('.download')?.addEventListener('click', () => dog.trigger({ type: 'pet' }))
  })
  .catch(() => document.documentElement.classList.add('no-webgl'))

document.querySelector('.download')?.addEventListener('click', (e) => {
  const ev = e as MouseEvent
  burst(ev.pageX, ev.pageY, ['🦴', '📄', '🦴'], 9)
})

// Tiny touches.
const title = document.title
document.addEventListener('visibilitychange', () => {
  document.title = document.hidden ? `Volta! O ${site.mascotName} sente sua falta` : title
})
console.log(`%c🐶 au au! O ${site.mascotName} te achou no console. Digite "auau" na página.`, 'font: 600 14px sans-serif; color: #e3a857')
