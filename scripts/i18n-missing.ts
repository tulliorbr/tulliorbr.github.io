// Lists LinkedIn texts that have no { pt, en } pair in content/linkedin-i18n.json yet.
// Texts that read the same in both languages go in its "keep" list. Those texts still show up on the site, just in the language they were written on LinkedIn.
import { loadRawContent } from '../src/lib/content'
import { loadProfile } from '../src/lib/profile'
import { missingTranslations } from '../src/lib/translate'

const { pairs, keep } = loadRawContent()
const missing = missingTranslations(loadProfile(), pairs, keep)
if (!missing.length) console.log('Todos os textos do LinkedIn têm tradução.')
else {
  console.log(`${missing.length} texto(s) do LinkedIn sem par em content/linkedin-i18n.json:\n`)
  for (const m of missing) console.log(`  ${m.split('\n')[0]!.slice(0, 100)}`)
}
