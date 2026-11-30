import { describe, expect, it } from 'vitest'
import { pointGuideUrl } from '@/games/guide'

describe('point guide links', () => {
  it('opens BOTW guide URLs and resolves TOTK wiki titles', () => {
    expect(pointGuideUrl('https://www.zeldadungeon.net/wiki/To_Quomo_Shrine')).toBe('https://www.zeldadungeon.net/wiki/To_Quomo_Shrine')
    expect(pointGuideUrl('Tajikats Shrine')).toBe('https://www.zeldadungeon.net/wiki/Tajikats_Shrine')
    expect(pointGuideUrl('Link\'s Awakening')).toBe('https://www.zeldadungeon.net/wiki/Link\'s_Awakening')
  })
  it('omits absent guides, invalid URLs and executable or insecure links', () => {
    for (const value of [undefined, '', '  ', 'javascript:alert(1)', 'data:text/html,hello', 'http://example.com', 'https://', '//example.com', 'https://user:password@example.com'])
      expect(pointGuideUrl(value)).toBeUndefined()
  })
})
