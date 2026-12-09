// Builds public/curriculo.pdf from data/linkedin.json + manual content. Runs before every dev/build.
import { readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { loadContent } from '../src/lib/content'
import { loadProfile } from '../src/lib/profile'
import { renderResumePdf } from '../src/lib/resume/pdf'

const root = join(import.meta.dirname, '..')
const profile = loadProfile()
const content = loadContent()
const photoPath = profile.photo ? join(root, 'public', profile.photo.file) : null
const photo = photoPath && existsSync(photoPath) ? await readFile(photoPath) : null
const pdf = await renderResumePdf({ profile, ...content, photo })
await writeFile(join(root, 'public', 'curriculo.pdf'), pdf)
console.log(`Currículo gerado (${(pdf.length / 1024).toFixed(0)} KB).`)
