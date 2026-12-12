// Sends site interactions to Google Tag Manager through the dataLayer.
// Only short plain values go out: never what people type, never e-mails or URLs with personal data.
export type AnalyticsEvent =
  | 'social_click'
  | 'contact_email_click'
  | 'contact_email_copy'
  | 'resume_download'
  | 'certificate_open'
  | 'certificate_filter'
  | 'project_open'
  | 'project_link_click'
  | 'project_image_open'
  | 'about_photo_open'
  | 'nav_click'
  | 'tech_view'
  | 'tech_pick'
  | 'theme_change'
  | 'language_change'
  | 'froid_pet'
  | 'froid_mood'
  | 'froid_secret_button'
  | 'froid_secret_open'
  | 'froid_zoomies'

type Value = string | number | boolean
const CONTROL = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g

function clean(v: unknown): Value | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  if (typeof v === 'boolean') return v
  if (typeof v !== 'string') return undefined
  return v.replace(CONTROL, '').trim().slice(0, 100)
}

type Layer = { push: (x: unknown) => unknown }
const dataLayer = (): Layer => {
  const w = window as unknown as { dataLayer?: Layer }
  return (w.dataLayer ??= [] as unknown[])
}

/** The standard gtag(): the Google tag only reads Arguments objects, so `arguments` itself is pushed. */
export function gtag(..._args: unknown[]): void {
  try {
    dataLayer().push(arguments)
  } catch {
    /* analytics must never break the page */
  }
}

export function track(event: AnalyticsEvent, params: Record<string, Value> = {}): void {
  const data: Record<string, Value> = {}
  for (const [k, v] of Object.entries(params)) {
    const c = clean(v)
    if (c !== undefined && k !== 'event') data[k] = c
  }
  try {
    // For Tag Manager triggers.
    dataLayer().push({ event, ...data })
  } catch {
    /* analytics must never break the page */
  }
  // Straight to GA4 through the Google tag.
  gtag('event', event, data)
}
