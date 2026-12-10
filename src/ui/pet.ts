import type { UIStrings } from '../i18n/ui'
import type { Pet } from '../lib/schema'
import { h, localImage } from './dom'

/** The easter egg: Froid's secret file, a native <dialog> laid out over a blurred page. */
export function renderPetDialog(pet: Pet, t: UIStrings): HTMLDialogElement {
  const photo = pet.photo
    ? localImage(`./${pet.photo}`, t.petPhotoAlt(pet.name), { class: 'pet-img' })
    : h('span', { class: 'pet-soon' }, h('span', { class: 'pet-soon-paw', 'aria-hidden': 'true' }, '🐾'), t.petPhotoSoon)
  return h(
    'dialog',
    { class: 'pet', 'aria-labelledby': 'pet-title' },
    h('button', { class: 'pet-close', type: 'button', 'data-close': '', 'aria-label': t.petClose }, h('span', { 'aria-hidden': 'true' }, '×')),
    h(
      'div',
      { class: 'pet-layout' },
      h('figure', { class: 'pet-photo' }, photo),
      h(
        'div',
        { class: 'pet-copy' },
        h('p', { class: 'pet-eyebrow' }, t.petEyebrow),
        h('h2', { id: 'pet-title', class: 'pet-name' }, pet.name),
        h('p', { class: 'pet-bio' }, pet.bio),
        h(
          'dl',
          { class: 'pet-facts' },
          h('div', {}, h('dt', {}, t.petBreed), h('dd', {}, pet.breed)),
          pet.facts.map((f) => h('div', {}, h('dt', {}, f.label), h('dd', {}, f.value))),
        ),
      ),
    ),
  )
}
