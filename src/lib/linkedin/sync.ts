import { createHash } from 'node:crypto'
import { normalizeApifyProfile } from './normalize'
import { ProfileSchema, type Profile } from '../schema'
import { isLinkedinImage, isLinkedinProfileUrl } from '../url'

const ACTOR = 'harvestapi~linkedin-profile-scraper'
const ENDPOINT = `https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items`
const DEFAULT_MODE = 'Profile details no email ($4 per 1k)'
const MAX_PHOTO_BYTES = 2 * 1024 * 1024

export type SyncDeps = {
  token: string
  profileUrl: string
  fetchImpl?: typeof fetch
  readCurrent: () => Promise<Profile | null>
  write: (p: Profile) => Promise<void>
  writePhoto: (bytes: Uint8Array, file: string) => Promise<void>
  now?: () => Date
  log?: (m: string) => void
  force?: boolean
  timeoutMs?: number
  mode?: string
}

async function withTimeout<T>(ms: number, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ctrl = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, rej) => {
    timer = setTimeout(() => {
      ctrl.abort()
      rej(new Error(`Tempo esgotado após ${ms} ms`))
    }, ms)
  })
  try {
    return await Promise.race([run(ctrl.signal), timeout])
  } finally {
    clearTimeout(timer)
  }
}

async function fetchProfile(d: SyncDeps, f: typeof fetch): Promise<unknown> {
  const res = await withTimeout(d.timeoutMs ?? 290_000, (signal) =>
    f(ENDPOINT, {
      method: 'POST',
      signal,
      headers: { authorization: `Bearer ${d.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ profileScraperMode: d.mode ?? DEFAULT_MODE, queries: [d.profileUrl] }),
    }),
  )
  // The body is never echoed: it may reflect the token back.
  if (!res.ok) throw new Error(`Apify respondeu HTTP ${res.status}`)
  let items: unknown
  try {
    items = await res.json()
  } catch {
    throw new Error('Apify retornou um corpo que não é JSON')
  }
  if (!Array.isArray(items) || items.length === 0) throw new Error('Apify não retornou nenhum perfil')
  const item = items[0] as { status?: unknown }
  if (item && typeof item === 'object' && typeof item.status === 'number' && item.status !== 200)
    throw new Error(`O scraper falhou ao ler o perfil (status ${item.status})`)
  return item
}

function sniffImage(b: Uint8Array): 'jpg' | 'png' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png'
  return null
}

async function downloadPhoto(url: string, f: typeof fetch, timeoutMs: number) {
  if (!isLinkedinImage(url)) throw new Error('Foto fora do CDN do LinkedIn')
  const res = await withTimeout(timeoutMs, (signal) => f(url, { signal, redirect: 'error' }))
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const type = res.headers.get('content-type') ?? ''
  if (!/^image\/(jpeg|png)\b/.test(type)) throw new Error(`Tipo de imagem não aceito: ${type}`)
  const declared = Number(res.headers.get('content-length') ?? 0)
  if (declared > MAX_PHOTO_BYTES) throw new Error('Foto grande demais')
  const bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes.byteLength > MAX_PHOTO_BYTES) throw new Error('Foto grande demais')
  const ext = sniffImage(bytes)
  if (!ext) throw new Error('Conteúdo da foto não é uma imagem válida')
  return { bytes, ext }
}

const comparable = (p: Profile) => JSON.stringify({ ...p, syncedAt: null })

export async function runSync(d: SyncDeps): Promise<{ status: 'updated' | 'unchanged'; profile: Profile }> {
  const log = d.log ?? (() => {})
  if (!d.token) throw new Error('Defina a variável APIFY_TOKEN para sincronizar com o LinkedIn')
  if (!isLinkedinProfileUrl(d.profileUrl)) throw new Error('URL de perfil do LinkedIn inválida')
  const f = d.fetchImpl ?? fetch

  const raw = await fetchProfile(d, f)
  const { profile, photoUrl } = normalizeApifyProfile(raw, d.profileUrl)
  if (!profile.name) throw new Error('Perfil sem nome: resposta incompleta, mantendo dados atuais')
  const current = await d.readCurrent()

  if (current && current.experience.length > 0 && profile.experience.length === 0 && !d.force)
    throw new Error('Nova leitura veio sem experiências. Parece uma falha do scraper; use --force se for intencional.')

  profile.photo = current?.photo ?? null
  let photoBytes: { bytes: Uint8Array; file: string } | null = null
  if (photoUrl) {
    try {
      const { bytes, ext } = await downloadPhoto(photoUrl, f, Math.min(d.timeoutMs ?? 30_000, 30_000))
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
      const file = `profile.${ext}`
      if (current?.photo?.hash !== hash || current.photo.file !== file) photoBytes = { bytes, file }
      profile.photo = { file, hash }
    } catch (e) {
      log(`Aviso: foto não atualizada (${(e as Error).message})`)
    }
  }

  const next = ProfileSchema.parse(profile)
  if (current && comparable(current) === comparable(next) && !photoBytes) {
    log('LinkedIn sem alterações.')
    return { status: 'unchanged', profile: current }
  }
  if (photoBytes) await d.writePhoto(photoBytes.bytes, photoBytes.file)
  const final = { ...next, syncedAt: (d.now ?? (() => new Date()))().toISOString() }
  await d.write(final)
  log(`Perfil atualizado: ${final.experience.length} experiências, ${final.education.length} formações.`)
  return { status: 'updated', profile: final }
}
