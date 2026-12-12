// Run after the build: copies into dist/ the live version's assets the new build no longer has.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { keepPreviousAssets } from '../src/lib/keep-assets'

const SITE = 'https://tulliorauber.com/'
const dist = join(import.meta.dirname, '..', 'dist')

const kept = await keepPreviousAssets({
  site: SITE,
  fetch: (url, init) => fetch(url, init),
  has: (f) => existsSync(join(dist, f)),
  write: (f, data) => {
    mkdirSync(dirname(join(dist, f)), { recursive: true })
    writeFileSync(join(dist, f), data)
  },
})
console.log(kept.length ? `Mantidos da versão anterior: ${kept.join(', ')}` : 'Nada a manter da versão anterior.')
