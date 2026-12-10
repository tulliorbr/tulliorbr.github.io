export const LANGS = ['pt', 'en'] as const
export type Lang = (typeof LANGS)[number]

/** Manual copy: a plain string means "same text in every language". */
export type Localized = string | { pt: string; en: string }

export function pick(v: Localized, lang: Lang): string {
  return typeof v === 'string' ? v : v[lang]
}

const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v)

/** URL parameter wins, then the visitor's last choice, then the browser. Portuguese is the home language. */
export function detectLang(input: { param?: string | null; stored?: string | null; browser?: readonly string[] }): Lang {
  if (isLang(input.param)) return input.param
  if (isLang(input.stored)) return input.stored
  const browser = input.browser ?? []
  if (!browser.length) return 'pt'
  return browser.some((b) => b.toLowerCase().startsWith('pt')) ? 'pt' : 'en'
}
