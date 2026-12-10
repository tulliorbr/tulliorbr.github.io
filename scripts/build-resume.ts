// Builds public/curriculo.pdf (pt) and public/resume.pdf (en) from data/linkedin.json + manual content.
// Runs before every dev/build.
import { readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { loadRawContent, localizeContent } from '../src/lib/content'
import { loadProfile } from '../src/lib/profile'
import { renderResumePdf } from '../src/lib/resume/pdf'
import { translateProfile } from '../src/lib/translate'
import { UI } from '../src/i18n/ui'
import { LANGS } from '../src/lib/i18n'

const root = join(import.meta.dirname, '..')
const profile = loadProfile()
const raw = loadRawContent()
const photoPath = profile.photo ? join(root, 'public', profile.photo.file) : null
const photo = photoPath && existsSync(photoPath) ? await readFile(photoPath) : null
for (const lang of LANGS) {
  const pdf = await renderResumePdf({ profile: translateProfile(profile, raw.pairs, lang), ...localizeContent(raw, lang), photo, lang })
  await writeFile(join(root, 'public', UI[lang].resumeFile), pdf)
  console.log(`${UI[lang].resumeFile} gerado (${(pdf.length / 1024).toFixed(0)} KB).`)
}
