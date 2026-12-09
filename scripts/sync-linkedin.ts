// Pulls the public LinkedIn profile through Apify and rewrites data/linkedin.json when something changed.
// Usage: APIFY_TOKEN=... npm run sync [-- --force]
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { runSync } from '../src/lib/linkedin/sync'
import { ProfileSchema } from '../src/lib/schema'
import { loadContent } from '../src/lib/content'

const root = join(import.meta.dirname, '..')
const dataFile = join(root, 'data', 'linkedin.json')

try {
  const { status } = await runSync({
    token: process.env.APIFY_TOKEN ?? '',
    profileUrl: process.env.LINKEDIN_PROFILE_URL ?? loadContent().site.linkedinUrl,
    mode: process.env.APIFY_PROFILE_MODE || undefined,
    force: process.argv.includes('--force'),
    readCurrent: async () => {
      try {
        return ProfileSchema.parse(JSON.parse(await readFile(dataFile, 'utf8')))
      } catch {
        return null
      }
    },
    write: (p) => writeFile(dataFile, JSON.stringify(p, null, 2) + '\n'),
    writePhoto: (bytes, file) => writeFile(join(root, 'public', file), bytes),
    log: (m) => console.log(m),
  })
  console.log(status === 'updated' ? 'data/linkedin.json atualizado.' : 'Nada mudou.')
} catch (e) {
  console.error(`Falha no sync, dados anteriores mantidos: ${(e as Error).message}`)
  process.exit(1)
}
