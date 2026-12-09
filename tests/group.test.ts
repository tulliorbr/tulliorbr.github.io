import { describe, expect, it } from 'vitest'
import { groupExperience } from '../src/lib/group'
import type { Experience } from '../src/lib/schema'

const exp = (company: string, title: string): Experience => ({
  title, company, companyUrl: null, location: '', employmentType: '', start: null, end: null, current: false, description: '', skills: [],
})

describe('groupExperience', () => {
  it('groups consecutive roles in the same company', () => {
    const g = groupExperience([exp('Acme', 'Sr'), exp('acme ', 'Jr'), exp('Beta', 'Dev'), exp('Acme', 'Old')])
    expect(g.map((x) => [x.company, x.roles.length])).toEqual([['Acme', 2], ['Beta', 1], ['Acme', 1]])
  })
  it('handles empty', () => {
    expect(groupExperience([])).toEqual([])
  })
})
