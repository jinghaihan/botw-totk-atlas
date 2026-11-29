import type { CatalogPoint, GameSnapshot, PointAnnotation } from './game'
import { createProgressReader } from './completion'
import { resolveRows } from './exploration'

export function planProgressImport(snapshot: GameSnapshot, catalog: CatalogPoint[], annotations: PointAnnotation[], previous?: GameSnapshot) {
  const points = new Map(catalog.flatMap(point => [point.id, ...point.alternateIds ?? []].map(id => [id, point] as const)))
  const reader = createProgressReader(snapshot)
  const replaced = annotations.filter((annotation) => {
    const point = points.get(annotation.pointId)
    return point && reader.status(point) !== undefined
  })
  const removed = new Set(replaced.map(annotation => annotation.pointId))
  const retained = annotations.filter(annotation => !removed.has(annotation.pointId))
  const before = new Map(resolveRows(previous, catalog, annotations).map(row => [row.point.id, row.status]))
  const after = resolveRows(snapshot, catalog, retained)
  return {
    removed: [...removed],
    completed: after.filter(row => row.status === 'complete' && before.get(row.point.id) !== 'complete').length,
    incomplete: after.filter(row => row.status === 'incomplete' && before.get(row.point.id) === 'complete').length,
    replaced: replaced.length,
    preserved: retained.length,
  }
}
