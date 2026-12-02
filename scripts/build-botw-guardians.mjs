import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'

const revision = '68d8be79cdb703ad54e378e96e7d940f6eb2d6bd'
const source = `https://github.com/zeldamods/radar/tree/${revision}/content/map/MainField`
const argument = name => process.argv[process.argv.indexOf(name) + 1]
if (!process.argv.includes('--source-dir') || !process.argv.includes('--tower-map'))
  throw new Error('Provide --source-dir with the MainField JSON files and --tower-map with MapTower.beco from the pinned radar revision.')
const directory = argument('--source-dir')
const towerData = await readFile(argument('--tower-map'))
if (towerData.readUInt32LE(0) !== 0x00112233)
  throw new Error('Invalid MapTower.beco header')
const rows = towerData.readUInt32LE(4)
const divisor = towerData.readUInt32LE(8)
const offset = 16 + rows * 4
const towers = ['Hebra', 'Tabantha', 'Gerudo', 'Wasteland', 'Woodland', 'Central', 'Great Plateau', 'Dueling Peaks', 'Lake', 'Eldin', 'Akkala', 'Lanayru', 'Hateno', 'Faron', 'Ridgeland']
function region(x, z) {
  const row = Math.max(0, Math.min(rows - 1, Math.trunc((Math.max(-4000, Math.min(4000, z)) + 4000.5) / divisor)))
  x = Math.trunc(Math.max(-5000, Math.min(4999, x)) + 5000.5) / (divisor === 10 ? 10 : 1)
  const start = offset + towerData.readUInt32LE(16 + row * 4) * 2
  const end = row + 1 < rows ? offset + towerData.readUInt32LE(20 + row * 4) * 2 : towerData.length
  let length = 0
  for (let position = start; position < end; position += 4) {
    length += towerData.readUInt16LE(position + 2)
    if (x < length) {
      const name = towers[towerData.readUInt16LE(position)]
      if (!name)
        throw new Error('Unknown Guardian tower region')
      return `${name} Tower`
    }
  }
  throw new Error('Guardian outside the tower map')
}
const labels = JSON.parse(await readFile('public/labels/botw-en-US.json', 'utf8')).ids
const sources = []
const points = []
for (const column of 'ABCDEFGHIJ') {
  for (let row = 1; row <= 8; row++) {
    for (const kind of ['Static', 'Dynamic']) {
      const tile = `${column}-${row}`
      const filename = `${tile}_${kind}.json`
      const text = await readFile(resolve(directory, filename), 'utf8')
      const objects = JSON.parse(text).Objs
      sources.push({ path: `${tile}/${filename}`, sha256: createHash('sha256').update(text).digest('hex') })
      for (const object of objects) {
        const actor = object.UnitConfigName
        if (!/^Enemy_Guardian_[ABC](?:_|$)/.test(actor))
          continue
        const variant = actor.startsWith('Enemy_Guardian_A_Fixed') ? 'decayed' : actor.startsWith('Enemy_Guardian_A') ? 'stalker' : actor.startsWith('Enemy_Guardian_B') ? 'turret' : 'skywatcher'
        const name = labels[variant === 'decayed' ? 'Enemy_Guardian_A_Fixed_Moss' : `Enemy_Guardian_${{ stalker: 'A', turret: 'B', skywatcher: 'C' }[variant]}`]
        const [x, , z] = object.Translate
        const parameters = object['!Parameters'] ?? {}
        points.push({
          id: `guardian:${object.HashId}`,
          category: `guardian-${variant}`,
          name,
          at: [Math.round(x * 10) / 10, Math.round(z * 10) / 10],
          layer: 'surface',
          region: region(x, z),
          rule: 'manual',
          ...parameters.IsHardModeActor ? { mode: 'master' } : {},
          ...actor.endsWith('_Clean') || parameters.IsIchigekiActor ? { detail: 'The Champions\' Ballad' } : {},
        })
      }
    }
  }
}
points.sort((a, b) => a.id.localeCompare(b.id))
if (new Set(points.map(point => point.id)).size !== points.length)
  throw new Error('Duplicate Guardian actor IDs')
await writeFile('scripts/botw-guardians.json', `${JSON.stringify({ source, revision, sources, towerMap: { path: 'content/ecosystem/MapTower.beco', sha256: createHash('sha256').update(towerData).digest('hex') }, points }, null, 2)}\n`)
console.log(`${points.length} Guardian placements from ${sources.length} map files`)
