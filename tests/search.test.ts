import { describe, expect, it } from 'vitest'
import { searchTechs } from '../src/lib/search'

const techs = [
  { id: 'react', name: 'React', group: 'Front-end', links: [], note: 'Onde mais construí interfaces' },
  { id: 'next.js', name: 'Next.js', group: 'Front-end', links: [] },
  { id: 'postgresql', name: 'PostgreSQL', group: 'Dados', links: [] },
  { id: 'redis', name: 'Redis', group: 'Dados', links: [], note: 'Filas e cache' },
  { id: 'prisma', name: 'Prisma', group: 'Back-end', links: [] },
]
const projects = [{ name: 'Psycat', summary: '', technologies: ['next.js', 'prisma'], links: [], images: [] }]
const names = (q: string) => searchTechs(techs, projects, q).map((r) => techs[r.index]!.name)

describe('searchTechs', () => {
  it('finds a technology by name, ignoring case and accents', () => {
    expect(names('react')[0]).toBe('React')
    expect(names('POSTGRE')[0]).toBe('PostgreSQL')
  })

  it('ranks names that start with the query first', () => {
    expect(names('re')).toEqual(['React', 'Redis', 'PostgreSQL'])
  })

  it('finds every technology of an area', () => {
    expect(names('dados')).toEqual(['PostgreSQL', 'Redis'])
  })

  it('finds by the note and says why it matched', () => {
    const [hit] = searchTechs(techs, projects, 'filas')
    expect(techs[hit!.index]!.name).toBe('Redis')
    expect(hit!.why).toBe('Filas e cache')
  })

  it('finds the technologies used in a project', () => {
    const hits = searchTechs(techs, projects, 'psycat')
    expect(hits.map((r) => techs[r.index]!.name)).toEqual(['Next.js', 'Prisma'])
    expect(hits[0]!.why).toBe('Psycat')
  })

  it('matches accented text from plain typing', () => {
    expect(names('construi')).toEqual(['React'])
  })

  it('returns nothing for an empty or unknown query', () => {
    expect(names('')).toEqual([])
    expect(names('   ')).toEqual([])
    expect(names('cobol')).toEqual([])
  })

  it('treats the query as plain text, never as a pattern', () => {
    expect(() => names('.*(')).not.toThrow()
    expect(names('.*(')).toEqual([])
  })
})
