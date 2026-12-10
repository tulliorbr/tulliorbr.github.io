// Color themes. The colors themselves live in src/styles.css (one block per theme);
// bg and accent here feed the browser bar and the swatches, and tests keep them equal.
// public/theme-boot.js repeats the ids and bg so the theme applies before the first paint.
export const THEMES = [
  { id: 'noite', name: { pt: 'Noite', en: 'Night' }, scheme: 'dark', bg: '#0d0b14', accent: '#e3a857', accent2: '#b69bff' },
  { id: 'dia', name: { pt: 'Dia', en: 'Day' }, scheme: 'light', bg: '#f6f1e8', accent: '#b86e1f', accent2: '#6a4fd1' },
  { id: 'oceano', name: { pt: 'Oceano', en: 'Ocean' }, scheme: 'dark', bg: '#07141c', accent: '#4fd1c5', accent2: '#8ecbff' },
  { id: 'floresta', name: { pt: 'Floresta', en: 'Forest' }, scheme: 'dark', bg: '#0b130e', accent: '#c6e26b', accent2: '#7ee0b5' },
  { id: 'sakura', name: { pt: 'Sakura', en: 'Sakura' }, scheme: 'dark', bg: '#160c12', accent: '#ff8fb8', accent2: '#c9a0ff' },
  { id: 'grafite', name: { pt: 'Grafite', en: 'Graphite' }, scheme: 'dark', bg: '#0e0e0f', accent: '#ffd60a', accent2: '#f5f5f4' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']
export type Theme = (typeof THEMES)[number]
export const DEFAULT_THEME: ThemeId = 'noite'

export function isTheme(v: unknown): v is ThemeId {
  return typeof v === 'string' && THEMES.some((t) => t.id === v)
}

export function themeById(id: ThemeId): Theme {
  return THEMES.find((t) => t.id === id)!
}

/** Saved choice first; on a first visit, the light theme for people whose system is light. */
export function pickTheme(o: { stored: unknown; prefersLight: boolean }): ThemeId {
  if (isTheme(o.stored)) return o.stored
  return o.prefersLight ? 'dia' : DEFAULT_THEME
}
