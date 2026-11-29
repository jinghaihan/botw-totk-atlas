import type { CatalogPoint, PointAnnotation } from '@/domain/game'
import { expect, it } from 'vitest'
import { planProgressImport } from '@/domain/import-progress'
import { snapshot } from './helpers/snapshot'

it('previews the same overwrite rules used by import, preserving unreadable marks', () => {
  const catalog: CatalogPoint[] = [
    { id: 'korok:1', category: 'korok', name: 'Korok', key: 1 },
    { id: 'chest:1', category: 'chest', name: 'Chest', key: 2 },
    { id: 'lynel:1', category: 'lynel', name: 'Lynel', rule: 'manual' },
  ]
  const annotations: PointAnnotation[] = [
    { profileId: 'p', pointId: 'korok:1', status: 'complete', updatedAt: '2026-11-29T00:00:00Z' },
    { profileId: 'p', pointId: 'lynel:1', status: 'complete', updatedAt: '2026-11-29T00:00:00Z' },
  ]
  const plan = planProgressImport(snapshot({ scalars: { 1: 0, 2: 1 } }), catalog, annotations)
  expect(plan).toEqual({ removed: ['korok:1'], completed: 1, incomplete: 1, replaced: 1, preserved: 1 })
})
