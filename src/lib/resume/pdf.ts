import PDFDocument from 'pdfkit'
import { formatPeriod, formatSyncMonth } from '../dates'
import { groupExperience } from '../group'
import { summaryFor } from '../summaries'
import { pdfSafe } from '../text'
import type { Content } from '../content'
import type { Profile } from '../schema'
import type { Lang } from '../i18n'

const LABELS = {
  pt: {
    resume: 'Currículo', about: 'Sobre', experience: 'Experiência', education: 'Formação', certifications: 'Certificações',
    languages: 'Idiomas', technologies: 'Tecnologias', skills: 'Competências', locale: 'pt-BR',
    stamp: (d: string) => `Gerado automaticamente a partir do LinkedIn em ${d}.`, stampAuto: 'Gerado automaticamente a partir do LinkedIn.',
  },
  en: {
    resume: 'Resume', about: 'About', experience: 'Experience', education: 'Education', certifications: 'Certifications',
    languages: 'Languages', technologies: 'Technologies', skills: 'Skills', locale: 'en-US',
    stamp: (d: string) => `Generated automatically from LinkedIn in ${d}.`, stampAuto: 'Generated automatically from LinkedIn.',
  },
} satisfies Record<Lang, unknown>

const INK = '#16131f'
const SOFT = '#5b5668'
const ACCENT = '#c98a3d'
const M = 54

export type ResumeInput = Pick<Content, 'site' | 'technologies' | 'about' | 'summaries'> & { profile: Profile; photo?: Uint8Array | null; lang?: Lang }

export function renderResumePdf(input: ResumeInput, opts: { compress?: boolean } = {}): Promise<Buffer> {
  const { profile, site, technologies, photo } = input
  const lang = input.lang ?? 'pt'
  const L = LABELS[lang]
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: M, bottom: M, left: M, right: M },
    compress: opts.compress ?? true,
    info: { Title: pdfSafe(`${L.resume} ${profile.name}`), Author: pdfSafe(profile.name), Subject: pdfSafe(L.resume) },
  })
  const chunks: Buffer[] = []
  doc.on('data', (c: Buffer) => chunks.push(c))
  const done = new Promise<Buffer>((res, rej) => {
    doc.on('end', () => res(Buffer.concat(chunks)))
    doc.on('error', rej)
  })

  const W = doc.page.width - M * 2
  const t = (s: string) => pdfSafe(s)

  const heading = (label: string) => {
    if (doc.y > doc.page.height - M - 110) doc.addPage()
    doc.moveDown(1.1)
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ACCENT).text(t(label.toUpperCase()), M, doc.y, { characterSpacing: 1.6 })
    const y = doc.y + 3
    doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.6).strokeColor('#e4dccf').stroke()
    doc.y = y + 8
  }
  const body = (s: string, o: PDFKit.Mixins.TextOptions = {}) =>
    doc.font('Helvetica').fontSize(9.5).fillColor(SOFT).text(t(s), M, doc.y, { width: W, lineGap: 2, ...o })

  // Header
  const top = doc.y
  const textW = photo ? W - 86 : W
  doc.font('Helvetica-Bold').fontSize(24).fillColor(INK).text(t(profile.name), M, top, { width: textW })
  if (profile.headline) doc.font('Helvetica').fontSize(11).fillColor(SOFT).text(t(profile.headline), { width: textW, lineGap: 1 })
  const contact = [profile.location, site.email, profile.linkedinUrl.replace(/^https:\/\/(www\.)?/, '')].filter(Boolean).join('   •   ')
  doc.moveDown(0.4).font('Helvetica').fontSize(8.5).fillColor(ACCENT).text(t(contact), { width: textW })
  if (photo) {
    try {
      doc.save().circle(M + W - 36, top + 36, 36).clip().image(Buffer.from(photo), M + W - 72, top, { width: 72, height: 72 }).restore()
    } catch {
      doc.restore()
    }
    doc.y = Math.max(doc.y, top + 80)
  }

  // Only the short written about, never the LinkedIn text.
  if (input.about) {
    heading(L.about)
    body(input.about)
  }

  if (profile.experience.length) {
    heading(L.experience)
    for (const g of groupExperience(profile.experience)) {
      if (doc.y > doc.page.height - M - 70) doc.addPage()
      doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text(t(g.company), M, doc.y, { width: W })
      for (const r of g.roles) {
        const when = formatPeriod(r.start, r.end, r.current, lang)
        const meta = [when, r.employmentType, r.location].filter(Boolean).join('   •   ')
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor(INK).text(t(r.title), M + 10, doc.y + 2, { width: W - 10 })
        if (meta) doc.font('Helvetica').fontSize(8.5).fillColor(ACCENT).text(t(meta), { width: W - 10 })
        // Only the written summary, never the LinkedIn description.
        const summary = summaryFor(input.summaries, { company: g.company, start: r.start })
        if (summary) body(summary, { width: W - 10, indent: 0 }).x = M
        doc.x = M
        doc.moveDown(0.35)
      }
      doc.moveDown(0.3)
    }
  }

  if (profile.education.length) {
    heading(L.education)
    for (const e of profile.education) {
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(INK).text(t(e.school), M, doc.y, { width: W })
      const line = [[e.degree, e.field].filter(Boolean).join(', '), formatPeriod(e.start, e.end, false, lang)].filter(Boolean).join('   •   ')
      if (line) body(line)
      doc.moveDown(0.4)
    }
  }

  if (profile.certifications.length) {
    heading(L.certifications)
    for (const c of profile.certifications) body([c.name, c.issuer, c.issued].filter(Boolean).join('   •   '))
  }

  if (profile.languages.length) {
    heading(L.languages)
    body(profile.languages.map((l) => (l.proficiency ? `${l.name} (${l.proficiency})` : l.name)).join('     '))
  }

  const techNames = technologies.map((x) => x.name)
  if (techNames.length) {
    heading(L.technologies)
    body(techNames.join('   •   '))
  }
  if (profile.skills.length) {
    heading(L.skills)
    body(profile.skills.join('   •   '))
  }

  doc.moveDown(1.5)
  const month = formatSyncMonth(profile.syncedAt)
  const stamp = month ? L.stamp(month) : L.stampAuto
  doc.font('Helvetica-Oblique').fontSize(7.5).fillColor('#9a94a6').text(t(stamp), M, doc.y, { width: W })

  doc.end()
  return done
}
