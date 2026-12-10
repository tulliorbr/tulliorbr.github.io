// Writes, with Claude, the resume summaries that are missing or out of date with LinkedIn.
// Usage: ANTHROPIC_API_KEY=... npm run summarize [-- --all]
// Without changes it calls nothing and needs no key. On any failure nothing is written.
import Anthropic from '@anthropic-ai/sdk'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { loadProfile } from '../src/lib/profile'
import { ExperienceSummariesSchema } from '../src/lib/schema'
import { updateSummaries } from '../src/lib/resume/autosummary'
import { createClaudeGenerator } from '../src/lib/resume/claude'

const file = join(import.meta.dirname, '..', 'content', 'experience-summaries.json')

try {
  const current = ExperienceSummariesSchema.parse(JSON.parse(await readFile(file, 'utf8')))
  const r = await updateSummaries({
    profile: loadProfile(),
    file: current,
    all: process.argv.includes('--all'),
    // The client is only built when something has to be written.
    generate: (req) => createClaudeGenerator(new Anthropic())(req),
  })
  if (r.changed) await writeFile(file, JSON.stringify(r.file, null, 2) + '\n')
  if (r.generated) console.log(`Claude escreveu ${r.generated} resumo(s) para o currículo.`)
  else console.log(r.changed ? 'Resumos escritos à mão registrados.' : 'Resumos do currículo em dia.')
} catch (e) {
  console.error(`Falha ao gerar os resumos, arquivo mantido: ${(e as Error).message}`)
  process.exit(1)
}
