import { z } from 'zod'
import { hasDash } from './text'
import { safeHttpsUrl } from './url'

const text = (max: number) => z.string().max(max)
const noDash = (max: number) =>
  z.string().max(max).refine((s) => !hasDash(s), { message: 'Não use travessões no conteúdo' })
const httpsUrl = z.string().refine((u) => safeHttpsUrl(u) !== null, { message: 'URL precisa ser https válida' })
const slug = z.string().regex(/^[a-z0-9][a-z0-9.+#]*(?:-[a-z0-9.+#]+)*$/, 'id inválido').max(40)

const YearMonthSchema = z.object({
  year: z.number().int().min(1900).max(2100),
  month: z.number().int().min(1).max(12).nullable(),
})

const ExperienceSchema = z.object({
  title: text(200),
  company: text(200),
  companyUrl: httpsUrl.nullable(),
  location: text(200),
  employmentType: text(80),
  start: YearMonthSchema.nullable(),
  end: YearMonthSchema.nullable(),
  current: z.boolean(),
  description: text(4000),
  skills: z.array(text(80)).max(50),
})

const EducationSchema = z.object({
  school: text(200),
  schoolUrl: httpsUrl.nullable(),
  degree: text(200),
  field: text(200),
  start: YearMonthSchema.nullable(),
  end: YearMonthSchema.nullable(),
  description: text(2000),
})

export const ProfileSchema = z.object({
  name: z.string().min(1).max(120),
  headline: text(300),
  about: text(4000),
  location: text(200),
  linkedinUrl: httpsUrl,
  photo: z.object({ file: z.string().regex(/^profile\.(jpg|png)$/), hash: z.string().regex(/^[a-f0-9]{12}$/) }).nullable(),
  experience: z.array(ExperienceSchema).max(60),
  education: z.array(EducationSchema).max(30),
  certifications: z
    .array(z.object({ name: text(200), issuer: text(200), issued: text(60), url: httpsUrl.nullable() }))
    .max(60),
  languages: z.array(z.object({ name: text(80), proficiency: text(120) })).max(20),
  skills: z.array(text(80)).max(100),
  syncedAt: z.string().datetime().nullable(),
})

export const SiteSchema = z.object({
  phrase: noDash(140),
  phraseHighlight: noDash(60),
  intro: noDash(400),
  mascotName: noDash(30),
  email: z.string().email().max(120).nullable(),
  linkedinUrl: httpsUrl,
  links: z.array(z.object({ label: noDash(40), url: httpsUrl })).max(10),
})

const TechnologySchema = z.object({
  id: slug,
  name: noDash(40),
  group: noDash(40),
  links: z.array(slug).max(20),
  note: noDash(160).optional(),
})
export const TechnologiesFileSchema = z.object({ technologies: z.array(TechnologySchema).max(120) })

const ProjectSchema = z.object({
  name: noDash(80),
  year: z.number().int().min(1990).max(2100).optional(),
  summary: noDash(240),
  description: noDash(1500).optional(),
  url: httpsUrl.optional(),
  repo: httpsUrl.optional(),
  technologies: z.array(slug).max(20),
})
export const ProjectsFileSchema = z.object({ projects: z.array(ProjectSchema).max(40) })

export type Experience = z.infer<typeof ExperienceSchema>
export type Education = z.infer<typeof EducationSchema>
export type Profile = z.infer<typeof ProfileSchema>
export type Site = z.infer<typeof SiteSchema>
export type Technology = z.infer<typeof TechnologySchema>
export type Project = z.infer<typeof ProjectSchema>
