<script setup lang="ts">
import type { CatalogPoint, PointAnnotation } from '@/domain/game'
import type { HeroPath } from '@/games/hero-path'
import type { SaveProfile } from '@/storage/profiles'
import { liveQuery } from 'dexie'
import * as L from 'leaflet'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import HeroPathPlayer from '@/components/hero-path-player.vue'
import { useHeroPathPlayback } from '@/composables/hero-path-playback'
import { tileUrl, worldToMap } from '@/domain/coordinates'
import { resolveRows } from '@/domain/exploration'
import { explorationIcons, pointIconName } from '@/games/category-icons'
import { HeroPathLayer } from '@/games/hero-path-layer'
import { attachMapWheelZoom } from '@/games/map-wheel-zoom'
import { createProfile, listAnnotations, listProfiles, putAnnotation } from '@/storage/profiles'
import { routeGeometry } from './geometry'
import copy from './i18n/zh-CN.json'
import route from './ordered.json'
import 'leaflet/dist/leaflet.css'

const host = ref<HTMLElement>()
const stops = ref<HTMLElement>()
const catalog = shallowRef<CatalogPoint[]>([])
const labels = ref<{ english: Record<string, string> }>({ english: {} })
const profiles = shallowRef<SaveProfile[]>([])
const profileId = ref('')
const annotations = shallowRef<PointAnnotation[]>([])
const selected = ref(0)
const showControls = ref(false)
const lineVisible = ref(true)
const busy = ref(false)
const error = ref(false)
const profile = computed(() => profiles.value.find(profile => profile.id === profileId.value))
const byId = computed(() => new Map(catalog.value.map(point => [point.id, point])))
const points = computed(() => route.items.map(item => byId.value.get(item.pointId)).filter((point): point is CatalogPoint => !!point))
const rows = computed(() => resolveRows(profile.value?.snapshot, points.value, annotations.value))
const done = computed(() => rows.value.filter(row => row.status === 'complete').length)
const name = (point: CatalogPoint) => point.category === 'korok' ? `${labels.value.english.Korok ?? 'Korok'} ${point.id.split(':')[1]}` : labels.value.english[point.name] ?? labels.value.english[point.name.replaceAll('\'', '’')] ?? point.name
const position = (point: CatalogPoint): [number, number] => (point.at ?? byId.value.get(point.parentId ?? '')?.at ?? [0, 0]) as [number, number]
const anchors = computed(() => points.value.map(position))
const jumps = new Set(route.items.flatMap((item, index) => 'jumpBefore' in item && item.jumpBefore ? [index] : []))
const geometry = computed(() => routeGeometry(anchors.value, jumps))
const path = computed<HeroPath>(() => ({ segments: geometry.value.segments }))
const offsets = computed(() => geometry.value.offsets)
const playback = useHeroPathPlayback(() => path.value, () => showControls.value)
const { progress, playing, direction, speed } = playback
let map: L.Map | undefined
let trail: HeroPathLayer | undefined
const outline = L.layerGroup()
const routeLegs: L.Polyline[] = []
let detach: (() => void) | undefined
let unsubscribe: (() => void) | undefined
const markers = L.layerGroup()
function fit() {
  if (anchors.value.length)
    map?.fitBounds(L.latLngBounds(anchors.value.map(worldToMap)), { paddingTopLeft: [400, 120], paddingBottomRight: [80, 110], animate: false })
}
function choose(index: number) {
  selected.value = index
  playback.pause()
  drawMarkers()
  const point = points.value[index]
  if (point)
    map?.panInside(worldToMap(position(point)), { paddingTopLeft: [380, 110], paddingBottomRight: [70, 100], animate: false })
  nextTick(() => stops.value?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' }))
}
async function refreshProfiles() {
  profiles.value = (await listProfiles()).filter(profile => profile.game === 'botw')
}
async function toggle(index: number) {
  const row = rows.value[index]
  if (!row || busy.value)
    return
  busy.value = true
  error.value = false
  try {
    let id = profileId.value
    if (!id) {
      const created = await createProfile('botw', labels.value.english['Breath of the Wild'] ?? copy.profileName, 'normal')
      await refreshProfiles()
      id = profileId.value = created.id
    }
    const status = row.status === 'incomplete' ? 'complete' : row.automatic === 'complete' ? 'incomplete' : undefined
    await putAnnotation({ profileId: id, pointId: row.point.id, status, updatedAt: new Date().toISOString() })
    annotations.value = await listAnnotations(id)
  }
  catch { error.value = true }
  finally { busy.value = false }
}
watch(profileId, (id) => {
  unsubscribe?.()
  annotations.value = []
  if (!id)
    return
  localStorage.setItem('wilds-atlas:active-profile', id)
  const subscription = liveQuery(() => listAnnotations(id)).subscribe({
    next: (value) => { annotations.value = value },
    error: () => { error.value = true },
  })
  unsubscribe = () => subscription.unsubscribe()
})
function drawMarkers() {
  if (!map)
    return
  markers.clearLayers()
  const groups: { at: [number, number], indices: number[] }[] = []
  anchors.value.forEach((at, index) => {
    const group = groups.find(group => Math.hypot(group.at[0] - at[0], group.at[1] - at[1]) < 35)
    if (group)
      group.indices.push(index)
    else groups.push({ at, indices: [index] })
  })
  for (const group of groups) {
    const active = group.indices.includes(selected.value)
    const index = active ? selected.value : group.indices.find(index => rows.value[index].status !== 'complete') ?? group.indices[0]
    const point = points.value[index]
    const allDone = group.indices.every(index => rows.value[index].status === 'complete')
    const digits = group.indices.map(index => index + 1)
    const contiguous = digits.every((digit, index) => index === 0 || digit === digits[index - 1] + 1)
    const compact = digits.length > 2 && contiguous ? `${digits[0]}–${digits.at(-1)}` : digits.join('/')
    const body = explorationIcons.icons[pointIconName('botw', point)].body
    const html = `<span class="ordered-marker-icon"><svg viewBox="0 0 30 34"><path d="M15 1 28 8v16l-13 8L2 24V8Z" fill="#24282b" stroke="currentColor" stroke-width="1.5"/><g transform="translate(4.44 5.44) scale(.88)">${body}</g></svg></span><b class="ordered-marker-order">${compact}${allDone ? ' ✓' : ''}</b>`
    const marker = L.marker(worldToMap(group.at), { icon: L.divIcon({ className: `ordered-marker ${active ? 'active' : ''} ${allDone ? 'complete' : ''}`, html, iconSize: [30, 34], iconAnchor: [15, 17] }), title: group.indices.map(index => name(points.value[index])).join(' · ') })
    marker.on('click', () => choose(index))
    marker.addTo(markers)
  }
}
function drawCompletion() {
  geometry.value.legs.forEach((leg, index) => {
    const complete = rows.value[leg.from]?.status === 'complete' && rows.value[leg.to]?.status === 'complete'
    const line = routeLegs[index]
    line?.setStyle({ dashArray: complete ? '' : '7 8', opacity: complete ? 0.95 : 0.65 })
    const element = line?.getElement()
    element?.classList.toggle('route-leg-complete', complete)
    element?.classList.toggle('route-leg-pending', !complete)
  })
}
function playRoute() {
  showControls.value = true
  playback.seek(0)
  playback.play(1)
}
function drawPlayback() {
  if (!map || !showControls.value) {
    trail?.remove()
    return
  }
  if (!trail)
    trail = new HeroPathLayer(playback.index.value)
  if (!map.hasLayer(trail))
    trail.addTo(map)
  trail.setPosition(playback.position.value)
}
watch(playback.position, () => {
  drawPlayback()
  if (!showControls.value)
    return
  const next = offsets.value.findIndex(offset => offset >= playback.position.value)
  const index = next < 0 ? points.value.length - 1 : next
  if (selected.value !== index) {
    selected.value = index
    drawMarkers()
  }
})
watch(playback.warp, value => trail?.setWarp(value))
watch(showControls, drawPlayback)
watch(rows, () => {
  drawMarkers()
  drawCompletion()
})
watch(lineVisible, (value) => {
  if (map && value)
    outline.addTo(map)
  else outline.remove()
})
onMounted(async () => {
  const [data, words] = await Promise.all([fetch('/catalogs/botw.json').then(response => response.json()), fetch('/labels/botw-zh-CN.json').then(response => response.json())])
  catalog.value = data
  labels.value = words
  await refreshProfiles()
  const active = localStorage.getItem('wilds-atlas:active-profile')
  profileId.value = profiles.value.find(profile => profile.id === active)?.id ?? profiles.value[0]?.id ?? ''
  await nextTick()
  const crs = { ...L.CRS.Simple, transformation: new L.Transformation(1 / 64, 93.75, -1 / 64, 78.125) }
  map = L.map(host.value!, { crs, center: [-1750, -850], zoom: 6, zoomSnap: 0, zoomAnimation: false, scrollWheelZoom: false, minZoom: 2, maxZoom: 9, zoomControl: false })
  map.createPane('study-background').style.zIndex = '150'
  map.createPane('hero-path').style.zIndex = '450'
  L.imageOverlay('https://objmap.zeldamods.org/game_files/maptex/base.png', [[-5000, -6000], [5000, 6000]], { pane: 'study-background', interactive: false }).addTo(map)
  L.tileLayer(tileUrl('botw', 'surface'), { maxZoom: 9, maxNativeZoom: 7, noWrap: true, attribution: 'Map imagery © Nintendo · ZeldaMods' }).addTo(map)
  for (const leg of geometry.value.legs) routeLegs.push(L.polyline(leg.points.map(worldToMap), { className: 'ordered-route-leg', color: '#94e8b0', weight: 3, opacity: 0.65, dashArray: '7 8', lineCap: 'round', lineJoin: 'round', smoothFactor: 0.2, interactive: false }).addTo(outline))
  outline.addTo(map)
  drawCompletion()
  markers.addTo(map)
  detach = attachMapWheelZoom(map)
  fit()
  drawMarkers()
  playback.seek(0)
  window.addEventListener('resize', fit)
  window.addEventListener('focus', refreshProfiles)
})
onBeforeUnmount(() => {
  unsubscribe?.()
  detach?.()
  map?.remove()
  window.removeEventListener('resize', fit)
  window.removeEventListener('focus', refreshProfiles)
})
</script>

<template>
  <main class="study-app">
    <div ref="host" class="study-map" />
    <header class="study-header">
      <div><span class="i-lucide:route" /><strong>{{ copy.title }}</strong></div>
      <div class="study-tools">
        <button class="button" @click="fit">
          <span class="i-lucide:scan" />{{ copy.fit }}
        </button><button class="button" @click="playRoute">
          <span class="i-lucide:play" />{{ copy.play }}
        </button>
      </div>
    </header>
    <aside class="study-sidebar ordered-sidebar">
      <div class="study-intro">
        <span class="study-eyebrow">{{ copy.chapter }}</span><h1>{{ copy.subtitle }}</h1><p>{{ copy.hint }}</p>
        <label class="ordered-profile"><span class="sr-only">{{ copy.profile }}</span><select v-model="profileId"><option value="">{{ copy.noProfile }}</option><option v-for="availableProfile in profiles" :key="availableProfile.id" :value="availableProfile.id">{{ availableProfile.name }}</option></select></label>
        <div class="study-summary">
          <span><b>{{ done }} / {{ rows.length }}</b> {{ copy.done }}</span>
        </div><div class="study-progress">
          <i :style="{ width: `${done / Math.max(1, rows.length) * 100}%` }" />
        </div><small>{{ copy.synced }}</small>
      </div>
      <p v-if="error" role="alert" class="error-message">
        {{ copy.failure }}
      </p>
      <ol ref="stops" class="study-stops ordered-stops">
        <li v-for="(row, index) in rows" :key="row.point.id" class="ordered-row" :class="{ selected: selected === index, completed: row.status === 'complete' }" :data-point-id="row.point.id" :data-status="row.status">
          <button class="ordered-point" @click="choose(index)">
            <span class="step-number">{{ index + 1 }}</span><svg class="ordered-point-icon" viewBox="0 0 24 24" aria-hidden="true" v-html="explorationIcons.icons[pointIconName('botw', row.point)].body" /><span class="step-copy"><strong>{{ name(row.point) }}</strong><small v-if="row.point.interior || row.status === 'complete'"><span v-if="row.point.interior">{{ copy.shrineChest }}</span><span v-else-if="row.status === 'complete'">{{ row.annotation?.status ? copy.manual : copy.imported }}</span></small></span>
          </button>
          <button class="icon-button ordered-toggle" :disabled="busy" :title="copy.toggle" :aria-label="`${row.status === 'complete' ? copy.undoPoint : copy.markPoint} · ${name(row.point)}`" @click="toggle(index)">
            <span :class="row.status === 'complete' ? 'i-lucide:undo-2' : 'i-lucide:check'" />
          </button>
        </li>
      </ol>
      <div class="ordered-navigation">
        <button class="button" :disabled="selected === 0" @click="choose(selected - 1)">
          ← {{ copy.previous }}
        </button><button class="button" :disabled="selected === rows.length - 1" @click="choose(selected + 1)">
          {{ copy.next }} →
        </button>
      </div>
    </aside>
    <HeroPathPlayer v-if="showControls" :progress="progress" :playing="playing" :direction="direction" :speed="speed" :points-visible="lineVisible" @play="playback.play($event)" @pause="playback.pause()" @seek="playback.seek($event)" @speed="speed = (speed + 1) % 3" @points="lineVisible = !lineVisible" @close="showControls = false" />
  </main>
</template>

<style>
.study-app {
  height: 100dvh;
  overflow: hidden;
  background: #191d20;
  color: #e9e7dc;
  font:
    14px/1.5 -apple-system,
    BlinkMacSystemFont,
    'PingFang SC',
    sans-serif;
}
.study-map {
  position: absolute;
  inset: 0;
}
.study-header {
  position: absolute;
  z-index: 600;
  left: 20px;
  right: 20px;
  top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}
.study-header > div {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #202429f5;
  border: 1px solid #b6b28a42;
  border-radius: 10px;
  padding: 12px 16px;
  pointer-events: auto;
}
.study-header > div > span {
  font-size: 20px;
  color: #d2bd8a;
}
.study-header strong {
  font-size: 15px;
  font-weight: 600;
}
.study-header small {
  font-size: 11px;
  border: 1px solid #92856b5c;
  color: #d2bd8a;
  border-radius: 4px;
  padding: 2px 7px;
}
.study-header .study-tools {
  padding: 7px;
  gap: 6px;
}
.study-header .button {
  font-size: 12px;
  min-height: 30px;
  padding: 5px 10px;
}
.study-sidebar {
  position: absolute;
  z-index: 600;
  top: 90px;
  left: 20px;
  bottom: 22px;
  width: 336px;
  background: #202429f7;
  border: 1px solid #b6b28a42;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 20px #0003;
}
.study-intro {
  padding: 22px 22px 15px;
  border-bottom: 1px solid #8f958d24;
}
.study-eyebrow {
  font-size: 11px;
  letter-spacing: 2px;
  color: #bcb294;
}
.study-intro h1 {
  font-size: 23px;
  line-height: 1.4;
  margin: 9px 0 8px;
  letter-spacing: -0.7px;
  color: #eeeadc;
}
.study-intro p {
  font-size: 12px;
  color: #a8afb4;
  margin: 0 0 16px;
}
.study-summary {
  display: flex;
  gap: 20px;
  align-items: center;
  font-size: 12px;
  color: #a8afb4;
}
.study-summary b {
  font-size: 18px;
  font-weight: 500;
  color: #e2decc;
}
.study-progress {
  height: 3px;
  background: #5057506b;
  border-radius: 3px;
  overflow: hidden;
  margin: 14px 0 7px;
}
.study-progress i {
  display: block;
  height: 100%;
  background: #d2bd8a;
}
.study-intro > small {
  font-size: 11px;
  color: #919aa2;
}
.study-stops {
  list-style: none;
  margin: 0;
  padding: 10px;
  overflow: auto;
  flex: 1;
}
.study-stops li {
  margin: 0 0 3px;
}
.study-stops button {
  width: 100%;
  display: flex;
  gap: 12px;
  text-align: left;
  align-items: center;
  padding: 12px 10px;
  border-radius: 7px;
  background: transparent;
  color: #cbd0ce;
  border: 1px solid transparent;
}
.study-stops button.selected {
  border-color: #d2bd8a55;
  background: #d2bd8a13;
}
.step-number {
  width: 25px;
  height: 25px;
  display: grid;
  place-items: center;
  border: 1px solid #626b6680;
  border-radius: 50%;
  font-size: 11px;
  color: #a9b0ad;
  flex: none;
}
.selected .step-number {
  background: #d2bd8a;
  color: #282b29;
  border-color: #d2bd8a;
}
.completed .step-number {
  border-color: #a3d2ac;
  color: #a3d2ac;
}
.step-copy {
  flex: 1;
}
.step-copy strong {
  font-size: 13px;
  font-weight: 500;
}
.step-copy small {
  display: flex;
  gap: 12px;
  margin-top: 3px;
  color: #929b9f;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.study-app .hero-path-player {
  transform: none;
  position: absolute;
  z-index: 650;
  bottom: 84px;
  left: 390px;
  right: 350px;
  width: auto;
  max-width: none;
}
.study-app .leaflet-control-attribution {
  font-size: 10px;
  background: #202429d9;
  color: #b7beb1;
}
.study-app .leaflet-control-attribution a {
  color: #d5d4b8;
}
@media (max-width: 1000px) {
  .study-sidebar {
    width: 285px;
  }
  .study-header strong {
    font-size: 13px;
  }
  .study-header small {
    display: none;
  }
}
@media (max-width: 760px) {
  .study-sidebar {
    display: none;
  }
  .study-header {
    left: 12px;
    right: 12px;
    top: 12px;
  }
  .study-header .study-tools {
    display: none;
  }
  .study-header > div {
    width: 100%;
  }
  .study-app .hero-path-player {
    left: 12px;
    right: 12px;
    bottom: auto;
    top: 75px;
  }
}
.study-app .hero-path-player {
  left: calc(50% + 170px);
  right: auto;
  transform: translateX(-50%);
  width: min(460px, calc(100% - 420px));
}
.ordered-profile {
  display: block;
  margin: 0 0 16px;
}
.ordered-profile select {
  width: 100%;
  font: inherit;
  font-size: 12px;
  min-height: 32px;
  background: #1a1e22;
  border: 1px solid #b6b28a42;
  border-radius: 5px;
  padding: 4px 8px;
  color: #d4d6cb;
}
.ordered-sidebar .study-intro > small {
  font-size: 10px;
}
.ordered-stops .ordered-row {
  display: flex;
  align-items: center;
  border: 1px solid transparent;
  border-radius: 7px;
  padding: 3px 4px;
  margin-bottom: 3px;
}
.ordered-stops .ordered-row.selected {
  border-color: #d2bd8a55;
  background: #d2bd8a13;
}
.ordered-stops .ordered-point {
  padding: 8px 5px;
  gap: 9px;
  flex: 1;
  min-width: 0;
}
.ordered-point-icon {
  width: 21px;
  height: 21px;
  color: #d2bd8a;
  flex: none;
}
.ordered-stops .step-number {
  width: 20px;
  height: 20px;
  font-size: 10px;
}
.ordered-stops .step-copy strong {
  font-size: 12px;
}
.ordered-stops .step-copy small {
  font-size: 10px;
}
.ordered-stops .ordered-toggle {
  width: 28px;
  height: 28px;
  min-width: 28px;
  justify-content: center;
  padding: 3px;
  border: 1px solid #8a948133;
  flex: none;
  border-radius: 5px;
}
.ordered-stops .completed .ordered-point {
  opacity: 0.5;
}
.ordered-stops .completed .ordered-toggle {
  color: #d2bd8a;
}
.ordered-navigation {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid #8f958d24;
}
.ordered-navigation .button {
  font-size: 12px;
  min-height: 30px;
  padding: 4px 8px;
}
.ordered-navigation a {
  font-size: 10px;
  color: #b7ae93;
}
.ordered-marker {
  color: #d8bd7f;
  background: transparent !important;
}
.ordered-marker-icon > svg {
  width: 30px;
  height: 34px;
  overflow: visible;
  filter: drop-shadow(0 2px 3px #0006);
}
.ordered-marker-order {
  position: absolute;
  left: 21px;
  top: -8px;
  border-radius: 12px;
  padding: 1px 5px;
  border: 1px solid #d2bd8a99;
  background: #24282b;
  white-space: nowrap;
  color: #eee3c4;
  font:
    600 10px/16px -apple-system,
    sans-serif;
}
.ordered-marker.complete {
  opacity: 0.5;
}
.ordered-marker.active .ordered-marker-icon {
  display: block;
  border-radius: 50%;
  outline: 2px solid #f3dca0;
  outline-offset: 4px;
}
.ordered-marker.active .ordered-marker-order {
  background: #d2bd8a;
  color: #262a29;
}
@media (max-width: 760px) {
  .ordered-sidebar {
    display: flex;
    top: 78px;
    left: 12px;
    width: 290px;
    bottom: 70px;
  }
  .study-app .hero-path-player {
    left: 12px;
    right: 12px;
    width: auto;
    transform: none;
  }
}
</style>
