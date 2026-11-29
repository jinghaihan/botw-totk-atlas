import type { CatalogPoint, GameSnapshot, PointAnnotation, PointStatus } from './game'
import type { ProfileView } from '@/storage/profiles'
import { createProgressReader } from './completion'

export interface ProgressRow {
  point: CatalogPoint
  automatic?: PointStatus
  status: PointStatus
  annotation?: PointAnnotation
  chests?: { total: number | null, opened: number | null, complete: boolean | undefined }
}

export function trackableRows(rows: ProgressRow[]) {
  // Plain map labels have no discovery event; do not count them as unexplored.
  return rows.filter(({ point }) => !point.interior && !(point.category === 'location' && point.rule === 'manual'))
}

export function categoryProgress(rows: ProgressRow[]) {
  const counts = new Map<string, { done: number, total: number }>()
  for (const { point, status } of trackableRows(rows)) {
    const count = counts.get(point.category) ?? { done: 0, total: 0 }
    count.total++
    count.done += Number(status === 'complete')
    counts.set(point.category, count)
  }
  return counts
}

export function resolveRows(snapshot: GameSnapshot | undefined, points: CatalogPoint[], annotations: PointAnnotation[]): ProgressRow[] {
  const reader = snapshot ? createProgressReader(snapshot) : undefined
  const annotationsByPoint = new Map(annotations.map(a => [a.pointId, a]))
  // Index children once; avoid scanning thousands of chests per shrine and filter update.
  const children = new Map<string, CatalogPoint[]>()
  for (const p of points) {
    if (p.parentId)
      children.set(p.parentId, [...children.get(p.parentId) ?? [], p])
  }
  const rows = points.map((point): ProgressRow => {
    const automatic = reader?.status(point)
    let annotation = annotationsByPoint.get(point.id)
    for (const id of point.alternateIds ?? []) {
      const alternate = annotationsByPoint.get(id)
      if (alternate && (!annotation || alternate.updatedAt > annotation.updatedAt))
        annotation = alternate
    }
    const status = annotation?.status ?? automatic ?? 'incomplete'
    return { point, automatic, status, annotation }
  })
  const byId = new Map(rows.map(row => [row.point.id, row]))
  for (const row of rows) {
    if (row.point.category !== 'shrine')
      continue
    const contents = children.get(row.point.id) ?? []
    if (contents.length) {
      const opened = contents.filter(point => byId.get(point.id)?.status === 'complete').length
      row.chests = { total: contents.length, opened, complete: opened === contents.length }
    }
    else if (reader) {
      row.chests = reader.shrineChests(row.point, [])
    }
  }
  return rows
}

export function filterRows(rows: ProgressRow[], view: Omit<ProfileView, 'profileId'>) {
  const query = view.search.trim().toLocaleLowerCase()
  return rows.filter((row) => {
    const p = row.point
    if (view.categories !== null && !view.categories.includes(p.category))
      return false
    if (p.interior || (p.at && (p.layer ?? 'surface') !== view.layer))
      return false
    if (query && !`${p.name} ${(p.aliases ?? []).join(' ')} ${p.id} ${p.detail ?? ''} ${p.region ?? ''}`.toLocaleLowerCase().includes(query))
      return false
    if (view.status === 'incomplete' && row.status === 'complete')
      return false
    return true
  })
}
