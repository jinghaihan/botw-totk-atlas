import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'

const source = 'https://radar.zeldamods.org/objs/CDungeon/?q=actor%3A%5E%22TBox_%22&withMapNames=true&limit=-1'
const response = await fetch(source)
if (!response.ok)
  throw new Error(`Shrine chest source returned ${response.status}`)
const text = await response.text()
const objects = JSON.parse(text)
const catalog = JSON.parse(await readFile('public/catalogs/botw.json', 'utf8'))
const labels = JSON.parse(await readFile('public/labels/botw-en-US.json', 'utf8')).ids
const shrines = new Map(catalog.filter(point => point.category === 'shrine').map(point => [String(point.key).match(/Dungeon\d+/)?.[0], point.id]))
const points = objects.map((object) => {
  const parentId = shrines.get(object.map_name)
  const item = object.drop?.[1]
  if (!parentId || !labels[item])
    throw new Error(`Unmapped shrine chest: ${object.map_name} ${object.hash_id} ${item}`)
  return {
    id: `chest:${object.map_name}:${object.hash_id}`,
    category: 'chest',
    name: labels[item],
    key: `CDungeon_${object.name}_${object.hash_id}`,
    interior: true,
    parentId,
    rule: 'boolean',
  }
}).sort((a, b) => a.id.localeCompare(b.id))
if (new Set(points.map(point => point.id)).size !== points.length || new Set(points.map(point => point.parentId)).size !== 136)
  throw new Error('Incomplete or duplicated BOTW shrine chest data')
await writeFile('scripts/botw-shrine-chests.json', `${JSON.stringify({ source, sha256: createHash('sha256').update(text).digest('hex'), points }, null, 2)}\n`)
console.log(`${points.length} chests in ${shrines.size} shrines`)
