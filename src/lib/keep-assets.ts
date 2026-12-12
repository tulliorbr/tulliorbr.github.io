// Keeps the live version's build files in the next deploy.
// Pages replaces the whole site at once, but browsers and the CDN may still hold the previous
// index.html for a few minutes: without its hashed CSS and JS that page loads unstyled and blank.

const REF = /(?:^|[^\w./-])\/?assets\/([A-Za-z0-9_-][\w-]*\.(?:js|css|woff2?|png|svg|webp|jpe?g))(?![\w?%/.#-])/g
const MAX_BYTES = 5 * 1024 * 1024
const MAX_FILES = 80

/** The build files ("assets/name-hash.ext") a page, stylesheet or script points to. Nothing outside assets/. */
export function assetRefs(text: string): string[] {
  const out: string[] = []
  for (const m of text.matchAll(REF)) {
    const f = `assets/${m[1]}`
    if (!out.includes(f)) out.push(f)
  }
  return out
}

type Deps = {
  /** The live site, ending in "/". Every request goes there. */
  site: string
  fetch: (url: string, init?: RequestInit) => Promise<Response>
  /** Whether the new build already has this file. */
  has: (file: string) => boolean
  write: (file: string, data: Uint8Array) => void
}

/** Downloads the live version's files missing from the new build. Never throws: on any problem it keeps less. */
export async function keepPreviousAssets({ site, fetch, has, write }: Deps): Promise<string[]> {
  const get = async (path: string): Promise<Uint8Array | null> => {
    try {
      const res = await fetch(site + path, { signal: AbortSignal.timeout(15_000), redirect: 'error' })
      if (!res.ok) return null
      const data = new Uint8Array(await res.arrayBuffer())
      return data.byteLength > MAX_BYTES ? null : data
    } catch {
      return null
    }
  }
  const page = await get('')
  if (!page) return []
  const queue = assetRefs(new TextDecoder().decode(page))
  const seen = new Set(queue)
  const kept: string[] = []
  while (queue.length && kept.length < MAX_FILES) {
    const file = queue.shift()!
    if (has(file)) continue
    const data = await get(file)
    if (!data) continue
    write(file, data)
    kept.push(file)
    // A kept script or stylesheet may load more files (fonts, lazy chunks).
    if (/\.(js|css)$/.test(file))
      for (const next of assetRefs(new TextDecoder().decode(data)))
        if (!seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
  }
  return kept
}
