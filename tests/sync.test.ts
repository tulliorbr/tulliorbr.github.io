import { describe, expect, it, vi } from 'vitest'
import fixture from './fixtures/apify-profile.json'
import { runSync } from '../src/lib/linkedin/sync'
import type { Profile } from '../src/lib/schema'

const TOKEN = 'apify_api_SUPERSECRET123'
const PROFILE_URL = 'https://www.linkedin.com/in/tulliorrauber/'
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function setup(opts: { current?: Profile | null; apify?: () => Response | Promise<Response>; photo?: () => Response } = {}) {
  const calls: { url: string; init?: RequestInit }[] = []
  const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, init })
    if (url.startsWith('https://api.apify.com/')) return (opts.apify ?? (() => jsonResponse(fixture)))()
    if (url.startsWith('https://media.licdn.com/'))
      return (opts.photo ?? (() => new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } })))()
    throw new Error('unexpected url ' + url)
  }) as unknown as typeof fetch
  const written: Profile[] = []
  const photos: Uint8Array[] = []
  const logs: string[] = []
  const deps = {
    token: TOKEN,
    profileUrl: PROFILE_URL,
    fetchImpl,
    readCurrent: async () => opts.current ?? null,
    write: async (p: Profile) => void written.push(p),
    writePhoto: async (b: Uint8Array) => void photos.push(b),
    now: () => new Date('2026-12-09T10:00:00Z'),
    log: (m: string) => void logs.push(m),
  }
  return { deps, calls, written, photos, logs }
}

describe('runSync', () => {
  it('fetches, normalizes and writes a new profile with timestamp', async () => {
    const s = setup()
    const r = await runSync(s.deps)
    expect(r.status).toBe('updated')
    expect(s.written).toHaveLength(1)
    expect(s.written[0]?.name).toBe('Tullio Rohers Rauber')
    expect(s.written[0]?.syncedAt).toBe('2026-12-09T10:00:00.000Z')
    expect(s.written[0]?.photo).toMatchObject({ file: 'profile.jpg' })
    expect(s.photos).toHaveLength(1)
  })

  it('sends the token in a header, never in the URL', async () => {
    const s = setup()
    await runSync(s.deps)
    const apiCall = s.calls.find((c) => c.url.includes('api.apify.com'))!
    expect(apiCall.url).not.toContain(TOKEN)
    expect(new Headers(apiCall.init?.headers).get('authorization')).toBe(`Bearer ${TOKEN}`)
    expect(apiCall.init?.method).toBe('POST')
    expect(JSON.parse(String(apiCall.init?.body)).queries).toEqual([PROFILE_URL])
  })

  it('never leaks the token in logs or errors', async () => {
    const s = setup({ apify: () => new Response(`bad token ${TOKEN}`, { status: 401 }) })
    const err = await runSync(s.deps).catch((e: Error) => e)
    expect(err).toBeInstanceOf(Error)
    expect(String((err as Error).message)).not.toContain(TOKEN)
    expect(s.logs.join('\n')).not.toContain(TOKEN)
  })

  it('refuses to run without a token and writes nothing', async () => {
    const s = setup()
    await expect(runSync({ ...s.deps, token: '' })).rejects.toThrow(/APIFY_TOKEN/)
    expect(s.calls).toHaveLength(0)
    expect(s.written).toHaveLength(0)
  })

  it('rejects a profile URL that is not a LinkedIn profile', async () => {
    const s = setup()
    await expect(runSync({ ...s.deps, profileUrl: 'https://evil.com/in/x' })).rejects.toThrow()
    expect(s.calls).toHaveLength(0)
  })

  it.each([
    ['http error', () => new Response('boom', { status: 500 })],
    ['empty dataset', () => jsonResponse([])],
    ['not json', () => new Response('<html>', { status: 200 })],
    ['scraper failure status', () => jsonResponse([{ status: 404, firstName: 'X' }])],
    ['no name', () => jsonResponse([{ headline: 'x' }])],
  ])('keeps the last good data on %s', async (_n, apify) => {
    const s = setup({ apify })
    await expect(runSync(s.deps)).rejects.toThrow()
    expect(s.written).toHaveLength(0)
  })

  it('refuses a suspicious wipe of experiences unless forced', async () => {
    const first = setup()
    await runSync(first.deps)
    const current = first.written[0]!
    const s = setup({ current, apify: () => jsonResponse([{ firstName: 'Tullio', lastName: 'Rohers Rauber', status: 200 }]) })
    await expect(runSync(s.deps)).rejects.toThrow(/experi/i)
    expect(s.written).toHaveLength(0)
    const forced = setup({ current, apify: () => jsonResponse([{ firstName: 'Tullio', lastName: 'Rohers Rauber', status: 200 }]) })
    await expect(runSync({ ...forced.deps, force: true })).resolves.toMatchObject({ status: 'updated' })
  })

  it('does not rewrite when nothing changed', async () => {
    const first = setup()
    await runSync(first.deps)
    const s = setup({ current: first.written[0]! })
    const r = await runSync(s.deps)
    expect(r.status).toBe('unchanged')
    expect(s.written).toHaveLength(0)
    expect(s.photos).toHaveLength(0)
  })

  it('keeps the previous photo when the download fails', async () => {
    const first = setup()
    await runSync(first.deps)
    const current = { ...first.written[0]!, headline: 'antigo' }
    const s = setup({ current, photo: () => new Response('nope', { status: 403 }) })
    const r = await runSync(s.deps)
    expect(r.status).toBe('updated')
    expect(s.written[0]?.photo).toEqual(current.photo)
  })

  it('rejects photos that are not images or are too large', async () => {
    const html = setup({ photo: () => new Response('<svg onload=alert(1)>', { headers: { 'content-type': 'image/svg+xml' } }) })
    await runSync(html.deps)
    expect(html.written[0]?.photo).toBeNull()
    const big = setup({ photo: () => new Response(new Uint8Array(3 * 1024 * 1024), { headers: { 'content-type': 'image/jpeg' } }) })
    await runSync(big.deps)
    expect(big.written[0]?.photo).toBeNull()
  })

  it('rejects images whose bytes do not match the declared type', async () => {
    const s = setup({ photo: () => new Response(new TextEncoder().encode('<html>'), { headers: { 'content-type': 'image/jpeg' } }) })
    await runSync(s.deps)
    expect(s.written[0]?.photo).toBeNull()
  })

  it('aborts a hanging request', async () => {
    const s = setup({ apify: () => new Promise<Response>(() => {}) })
    const fetchImpl = vi.fn((_u: unknown, init?: RequestInit) =>
      new Promise<Response>((_, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('aborted')))),
    ) as unknown as typeof fetch
    await expect(runSync({ ...s.deps, fetchImpl, timeoutMs: 20 })).rejects.toThrow()
    expect(s.written).toHaveLength(0)
  })
})
