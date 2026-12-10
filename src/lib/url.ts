export function safeHttpsUrl(input: unknown): string | null {
  if (typeof input !== 'string' || input.length === 0 || input.length > 2048) return null
  let u: URL
  try {
    u = new URL(input.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) return null
  return u.href
}

export function isLinkedinImage(input: unknown): boolean {
  const href = safeHttpsUrl(input)
  if (!href) return false
  const host = new URL(href).hostname
  return host === 'media.licdn.com' || host.endsWith('.media.licdn.com')
}

export function isLinkedinProfileUrl(input: unknown): boolean {
  const href = safeHttpsUrl(input)
  if (!href) return false
  const u = new URL(href)
  return /^([a-z]{2,3}\.|www\.)?linkedin\.com$/.test(u.hostname) && /^\/in\/[A-Za-z0-9\-_%]+\/?$/.test(u.pathname)
}

/** mailto: link for one plain address, or null. No query, headers or line breaks can get in. */
export function mailtoHref(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 120) return null
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(input) ? `mailto:${input}` : null
}
