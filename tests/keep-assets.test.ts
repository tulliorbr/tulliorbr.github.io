import { describe, expect, it } from 'vitest'
import { assetRefs, keepPreviousAssets } from '../src/lib/keep-assets'

const SITE = 'https://tulliorauber.com/'

describe('assetRefs', () => {
  it('finds the hashed build files a page, a stylesheet or a script points to', () => {
    const html = '<script type="module" crossorigin src="/assets/index-CG2joidY.js"></script><link rel="stylesheet" href="/assets/index-DCGT9RPV.css">'
    expect(assetRefs(html)).toEqual(['assets/index-CG2joidY.js', 'assets/index-DCGT9RPV.css'])
    expect(assetRefs('url(./manrope-latin-wght-normal-B6Sd7_ZV.woff2) url(/assets/a-1.woff)')).toEqual(['assets/a-1.woff'])
    expect(assetRefs('import("./mascot-g54cwEGb.js");const u="assets/mascot-g54cwEGb.js"')).toEqual(['assets/mascot-g54cwEGb.js'])
  })

  it('ignores anything that is not a plain file inside assets/', () => {
    const evil = [
      '/assets/../index.html',
      '/assets/sub/x.js',
      'https://evil.example/assets/x.js',
      '/assets/x.html',
      '/assets/x.js?y=1',
      '/assets/%2e%2e/x.js',
      '/assets/.hidden.js',
    ].join(' ')
    expect(assetRefs(evil)).toEqual([])
  })
})

describe('keepPreviousAssets', () => {
  const live: Record<string, string> = {
    '': '<script src="/assets/index-OLD.js"></script><link href="/assets/index-OLD.css">',
    'assets/index-OLD.js': 'import("./x");const m="/assets/mascot-OLD.js"',
    'assets/index-OLD.css': 'body{}',
    'assets/mascot-OLD.js': 'mascot',
  }
  const fetcher = (urls: string[]) => async (url: string) => {
    urls.push(url)
    const key = url.slice(SITE.length)
    return key in live ? new Response(live[key]) : new Response('nope', { status: 404 })
  }

  it('copies the live version files the new build does not have, following stylesheets and scripts', async () => {
    const written: Record<string, string> = {}
    const urls: string[] = []
    const kept = await keepPreviousAssets({
      site: SITE,
      fetch: fetcher(urls),
      has: (f) => f === 'assets/index-OLD.css',
      write: (f, data) => void (written[f] = Buffer.from(data).toString()),
    })
    expect(kept.sort()).toEqual(['assets/index-OLD.js', 'assets/mascot-OLD.js'])
    expect(written).toEqual({ 'assets/index-OLD.js': live['assets/index-OLD.js'], 'assets/mascot-OLD.js': 'mascot' })
    expect(urls.every((u) => u.startsWith(SITE))).toBe(true)
  })

  it('never breaks the deploy: a site that is down or answers errors keeps nothing', async () => {
    const write = () => {
      throw new Error('should not write')
    }
    expect(await keepPreviousAssets({ site: SITE, fetch: async () => { throw new Error('offline') }, has: () => false, write })).toEqual([])
    expect(await keepPreviousAssets({ site: SITE, fetch: async () => new Response('x', { status: 500 }), has: () => false, write })).toEqual([])
  })

  it('refuses oversized files and caps how many it keeps', async () => {
    const big = 'x'.repeat(6 * 1024 * 1024)
    const many = Array.from({ length: 200 }, (_, i) => `/assets/f-${i}.js`).join(' ')
    const written: string[] = []
    const kept = await keepPreviousAssets({
      site: SITE,
      fetch: async (url) => new Response(url === SITE ? many : url.endsWith('f-0.js') ? big : 'ok'),
      has: () => false,
      write: (f) => void written.push(f),
    })
    expect(written).not.toContain('assets/f-0.js')
    expect(kept.length).toBeLessThanOrEqual(80)
  })
})
