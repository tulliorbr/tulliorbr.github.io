type TechLike = { id: string; name: string; group: string; note?: string }
type ProjectLike = { name: string; technologies: string[] }

export type SearchHit = { index: number; why?: string }

// Lowercase without accents, so "construi" finds "construí" and "dados" finds "Dados".
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Searches everything a technology carries: name, area, note and the projects that use it.
 * Plain substring matching (never a RegExp), ranked: name prefix, name, area, note, project.
 */
export function searchTechs(techs: TechLike[], projects: ProjectLike[], query: string): SearchHit[] {
  const q = fold(query.trim())
  if (!q) return []
  const hits: (SearchHit & { rank: number })[] = []
  techs.forEach((t, index) => {
    const name = fold(t.name)
    const usedIn = projects.find((p) => p.technologies.includes(t.id) && fold(p.name).includes(q))
    if (name.startsWith(q)) hits.push({ index, rank: 0 })
    else if (name.includes(q) || fold(t.id).includes(q)) hits.push({ index, rank: 1 })
    else if (fold(t.group).includes(q)) hits.push({ index, rank: 2, why: t.group })
    else if (t.note && fold(t.note).includes(q)) hits.push({ index, rank: 3, why: t.note })
    else if (usedIn) hits.push({ index, rank: 4, why: usedIn.name })
  })
  return hits.sort((a, b) => a.rank - b.rank || a.index - b.index).map(({ index, why }) => (why ? { index, why } : { index }))
}
