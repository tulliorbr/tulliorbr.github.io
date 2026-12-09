import { describe, expect, it } from 'vitest'
import { initialMood, updateMood } from '../src/ui/three/mood'

describe('mascot mood', () => {
  it('starts idle', () => {
    expect(initialMood(0).mood).toBe('idle')
  })
  it('gets curious while hovered and back to idle after', () => {
    let s = updateMood(initialMood(0), { type: 'hover', on: true }, 100)
    expect(s.mood).toBe('curious')
    s = updateMood(s, { type: 'hover', on: false }, 200)
    expect(s.mood).toBe('idle')
  })
  it('gets happy on pet and calms down after a while', () => {
    let s = updateMood(initialMood(0), { type: 'pet' }, 1000)
    expect(s.mood).toBe('happy')
    s = updateMood(s, { type: 'tick' }, 1000 + 1500)
    expect(s.mood).toBe('idle')
  })
  it('does zoomies after many pets in a row', () => {
    let s = initialMood(0)
    for (let i = 0; i < 5; i++) s = updateMood(s, { type: 'pet' }, 1000 + i * 300)
    expect(s.mood).toBe('zoomies')
    s = updateMood(s, { type: 'tick' }, 1000 + 4 * 300 + 2500)
    expect(s.mood).toBe('idle')
  })
  it('resets the pet streak when pets are far apart', () => {
    let s = initialMood(0)
    for (let i = 0; i < 5; i++) s = updateMood(s, { type: 'pet' }, 1000 + i * 3000)
    expect(s.mood).toBe('happy')
  })
  it('falls asleep when nobody moves for a while and wakes on activity', () => {
    let s = updateMood(initialMood(0), { type: 'tick' }, 13_000)
    expect(s.mood).toBe('sleepy')
    s = updateMood(s, { type: 'activity' }, 13_100)
    expect(s.mood).toBe('idle')
  })
  it('activity postpones sleep', () => {
    let s = updateMood(initialMood(0), { type: 'activity' }, 10_000)
    s = updateMood(s, { type: 'tick' }, 13_000)
    expect(s.mood).toBe('idle')
  })
  it('can be triggered into zoomies by the secret word', () => {
    expect(updateMood(initialMood(0), { type: 'zoomies' }, 10).mood).toBe('zoomies')
  })
})
