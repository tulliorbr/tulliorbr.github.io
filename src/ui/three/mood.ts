type Mood = 'idle' | 'curious' | 'happy' | 'zoomies' | 'sleepy'
export type MoodState = { mood: Mood; since: number; lastActivity: number; hovered: boolean; streak: number; lastPet: number }
export type MoodEvent =
  | { type: 'tick' }
  | { type: 'hover'; on: boolean }
  | { type: 'pet' }
  | { type: 'activity' }
  | { type: 'zoomies' }

const SLEEP_AFTER = 12_000
const HAPPY_FOR = 1_400
const ZOOMIES_FOR = 2_200
const STREAK_GAP = 900
const STREAK_FOR_ZOOMIES = 5

export const initialMood = (now: number): MoodState => ({
  mood: 'idle', since: now, lastActivity: now, hovered: false, streak: 0, lastPet: -Infinity,
})

const set = (s: MoodState, mood: Mood, now: number): MoodState => (s.mood === mood ? s : { ...s, mood, since: now })
const rest = (s: MoodState): Mood => (s.hovered ? 'curious' : 'idle')

export function updateMood(s: MoodState, e: MoodEvent, now: number): MoodState {
  switch (e.type) {
    case 'activity':
      return set({ ...s, lastActivity: now }, s.mood === 'sleepy' ? rest(s) : s.mood, now)
    case 'hover': {
      const next = { ...s, hovered: e.on, lastActivity: now }
      return s.mood === 'happy' || s.mood === 'zoomies' ? next : set(next, rest(next), now)
    }
    case 'pet': {
      const streak = now - s.lastPet < STREAK_GAP ? s.streak + 1 : 1
      const next = { ...s, streak, lastPet: now, lastActivity: now }
      if (streak >= STREAK_FOR_ZOOMIES) return { ...next, mood: 'zoomies', since: now, streak: 0 }
      return { ...next, mood: s.mood === 'zoomies' ? 'zoomies' : 'happy', since: s.mood === 'zoomies' ? s.since : now }
    }
    case 'zoomies':
      return { ...s, mood: 'zoomies', since: now, lastActivity: now }
    case 'tick': {
      if (s.mood === 'happy' && now - s.since > HAPPY_FOR) return set(s, rest(s), now)
      if (s.mood === 'zoomies' && now - s.since > ZOOMIES_FOR) return set(s, rest(s), now)
      if ((s.mood === 'idle' || s.mood === 'curious') && now - s.lastActivity > SLEEP_AFTER) return set(s, 'sleepy', now)
      return s
    }
  }
}
