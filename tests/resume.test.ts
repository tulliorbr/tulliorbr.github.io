import { describe, expect, it } from 'vitest'
import fixture from './fixtures/apify-profile.json'
import { normalizeApifyProfile } from '../src/lib/linkedin/normalize'
import { renderResumePdf } from '../src/lib/resume/pdf'
import { loadContent } from '../src/lib/content'

const { profile } = normalizeApifyProfile(fixture[0], 'https://www.linkedin.com/in/tulliorrauber/')
const content = loadContent()

// pdfkit writes standard font text as hex strings, split by kerning. Decode and join them.
function pdfText(buf: Buffer): string {
  const raw = buf.toString('latin1')
  return [...raw.matchAll(/\[([^\]]*)\] TJ/g)]
    .map((m) => [...m[1]!.matchAll(/<([0-9a-f]+)>/g)].map((h) => Buffer.from(h[1]!, 'hex').toString('latin1')).join(''))
    .join('\n')
}

describe('renderResumePdf', () => {
  it('produces a PDF with the LinkedIn data', async () => {
    const buf = await renderResumePdf({ profile: { ...profile, syncedAt: null }, ...content }, { compress: false })
    expect(buf.toString('latin1').startsWith('%PDF-')).toBe(true)
    const text = pdfText(buf)
    expect(text).toContain('Rohers Rauber')
    expect(text).toContain('Engenheiro de Dados')
    expect(text).toContain('Universidade Federal')
    expect(text).toContain('jan 2024 até hoje')
    expect(text).not.toMatch(/[\u2013\u2014]/)
  })

  it('shows only the written summary of each experience, never the LinkedIn text', async () => {
    const summaries = [{ company: 'Data4Company', start: '2024-01', summary: 'Resumo curto do cargo.' }]
    const text = pdfText(await renderResumePdf({ profile: { ...profile, syncedAt: null }, ...content, summaries }, { compress: false }))
    expect(text).toContain('Resumo curto do cargo.')
    expect(text).not.toContain('Pipelines em Python')
    expect(text).not.toContain('Modelagem dimensional')
    // The other role has no summary yet: it shows title and period, and no description at all.
    expect(text).toContain('Analista de BI')
    expect(text).not.toContain('onerror')
  })

  it('uses the short written about, never the LinkedIn about', async () => {
    const linkedinAbout = 'Texto longo copiado do LinkedIn sobre mim.'
    const site = { ...content.site, resumeAbout: 'Resumo curto sobre mim.' }
    const text = pdfText(await renderResumePdf({ profile: { ...profile, about: linkedinAbout, syncedAt: null }, ...content, site }, { compress: false }))
    expect(text).toContain('Resumo curto sobre mim.')
    expect(text).not.toContain('copiado do LinkedIn')
  })

  it('has an English version', async () => {
    const buf = await renderResumePdf({ profile: { ...profile, syncedAt: null }, ...loadContent('en'), lang: 'en' }, { compress: false })
    const text = pdfText(buf)
    expect(text).toContain('EXPERIENCE')
    expect(text).toContain('Jan 2024 to present')
    expect(text).toContain('Generated automatically from LinkedIn.')
  })

  it('works with an almost empty profile', async () => {
    const empty = { ...profile, headline: '', about: '', experience: [], education: [], certifications: [], languages: [], skills: [] }
    const buf = await renderResumePdf({ profile: empty, ...content }, { compress: false })
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-')
  })

  it('does not crash with characters outside the PDF font', async () => {
    const weird = { ...profile, about: 'Oi 🐶 漢字' }
    await expect(renderResumePdf({ profile: weird, ...content })).resolves.toBeInstanceOf(Buffer)
  })
})
