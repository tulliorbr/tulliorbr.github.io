// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderPetDialog } from '../src/ui/pet'
import { UI } from '../src/i18n/ui'

const pet = {
  name: 'Froid',
  breed: 'Shih Tzu',
  photo: null as string | null,
  bio: 'Este é o Froid, meu cachorro.',
  facts: [{ label: 'Cargo', value: 'Diretor de fofura' }],
}

describe('renderPetDialog', () => {
  it('introduces Froid as my dog, in a native dialog', () => {
    const d = renderPetDialog(pet, UI.pt)
    expect(d.tagName).toBe('DIALOG')
    expect(d.textContent).toContain('Froid')
    expect(d.textContent).toContain('meu cachorro')
    expect(d.textContent).toContain('Diretor de fofura')
    expect(d.querySelector('button[data-close]')).not.toBeNull()
  })

  it('shows a placeholder until the photo exists', () => {
    expect(renderPetDialog(pet, UI.pt).querySelector('img')).toBeNull()
    expect(renderPetDialog(pet, UI.en).textContent).toContain(UI.en.petPhotoSoon)
  })

  it('shows the local photo once it is set', () => {
    const img = renderPetDialog({ ...pet, photo: 'froid.jpg' }, UI.en).querySelector('img')!
    expect(img.getAttribute('src')).toBe('./froid.jpg')
    expect(img.getAttribute('alt')).toContain('Froid')
  })

  it('accepts a .jpeg photo', () => {
    const img = renderPetDialog({ ...pet, photo: 'froid.jpeg' }, UI.pt).querySelector('img')!
    expect(img.getAttribute('src')).toBe('./froid.jpeg')
  })

  it('treats every field as text', () => {
    const d = renderPetDialog({ ...pet, bio: '<img src=x onerror=alert(1)>' }, UI.pt)
    expect(d.querySelectorAll('img').length).toBe(0)
  })

  it('refuses a remote photo', () => {
    expect(() => renderPetDialog({ ...pet, photo: 'https://evil.com/x.jpg' }, UI.pt)).toThrow()
  })
})
