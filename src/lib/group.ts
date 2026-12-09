import type { Experience } from './schema'

export type CompanyGroup = { company: string; companyUrl: string | null; roles: Experience[] }

export function groupExperience(list: Experience[]): CompanyGroup[] {
  const out: CompanyGroup[] = []
  const key = (s: string) => s.trim().toLowerCase()
  for (const e of list) {
    const last = out.at(-1)
    if (last && key(last.company) === key(e.company)) {
      last.roles.push(e)
      last.companyUrl ??= e.companyUrl
    } else out.push({ company: e.company.trim(), companyUrl: e.companyUrl, roles: [e] })
  }
  return out
}
