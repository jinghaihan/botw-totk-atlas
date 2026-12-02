import type { CatalogPoint, GameId } from '@/domain/game'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { categoryIcon, explorationIcons, pointIconName } from '@/games/category-icons'

const catalog = (game: GameId): CatalogPoint[] => JSON.parse(readFileSync(`public/catalogs/${game}.json`, 'utf8'))

describe('game-asset exploration icons', () => {
  it('distinguishes each Guardian variant in category filters and map markers', () => {
    for (const variant of ['stalker', 'skywatcher', 'turret', 'decayed']) {
      const category = `guardian-${variant}`
      expect(categoryIcon('botw', category)).toBe(`i-hyrule:${category}`)
      const points = catalog('botw').filter(point => point.category === category)
      expect(points.length).toBeGreaterThan(0)
      expect(points.every(point => pointIconName('botw', point) === category)).toBe(true)
    }
  })
  it('uses a different game icon for each Divine Beast and temple', () => {
    for (const [game, count] of [['botw', 4], ['totk', 5]] as const) {
      const names = catalog(game).filter(point => point.category === 'temple').map(point => pointIconName(game, point))
      expect(new Set(names).size).toBe(count)
      expect(names.every(name => Object.hasOwn(explorationIcons.icons, name))).toBe(true)
    }
    expect(pointIconName('botw', { id: 'temple:Water_Relic', category: 'temple' })).toBe('divine-elephant')
    expect(pointIconName('totk', { id: 'temple:SageOfGerudo', category: 'temple' })).toBe('lightning-temple')
  })

  it('distinguishes all 100 carry Koroks from the 800 hidden Koroks', () => {
    const koroks = catalog('totk').filter(point => point.category === 'korok')
    expect(koroks.filter(point => pointIconName('totk', point) === 'korok-carry')).toHaveLength(100)
    expect(koroks.filter(point => pointIconName('totk', point) === 'korok')).toHaveLength(800)
    expect(catalog('botw').filter(point => point.category === 'korok').every(point => pointIconName('botw', point) === 'sheikah-korok')).toBe(true)
  })

  it('uses each game’s shrine and quest markers', () => {
    expect(categoryIcon('botw', 'shrine')).toBe('i-hyrule:sheikah-shrine')
    expect(categoryIcon('totk', 'shrine')).toBe('i-hyrule:zonai-shrine')
    expect(categoryIcon('botw', 'quest')).toBe('i-hyrule:sheikah-side-quest')
    expect(categoryIcon('totk', 'quest')).toBe('i-hyrule:side-quest')
    expect(categoryIcon('botw', 'shrine-quest')).toBe('i-hyrule:sheikah-shrine-quest')
    expect(categoryIcon('totk', 'shrine-quest')).toBe('i-hyrule:shrine-quest')
  })
})
