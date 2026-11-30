import type { Map as LeafletMap } from 'leaflet'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { attachMapWheelZoom } from '@/games/map-wheel-zoom'

let frames: Map<number, FrameRequestCallback>
let frameId: number

beforeEach(() => {
  frames = new Map()
  frameId = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback)
    return frameId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
})
afterEach(() => vi.unstubAllGlobals())

function advance() {
  const pending = [...frames.values()]
  frames.clear()
  for (const callback of pending)
    callback(16)
}
interface TestPoint {
  x: number
  y: number
  divideBy: (n: number) => TestPoint
  multiplyBy: (n: number) => TestPoint
  add: (p: { x: number, y: number }) => TestPoint
  subtract: (p: { x: number, y: number }) => TestPoint
}
function point(x: number, y: number): TestPoint {
  return {
    x,
    y,
    divideBy: (n: number) => point(x / n, y / n),
    multiplyBy: (n: number) => point(x * n, y * n),
    add: (p: { x: number, y: number }) => point(x + p.x, y + p.y),
    subtract: (p: { x: number, y: number }) => point(x - p.x, y - p.y),
  }
}
function fixture() {
  const container = new EventTarget()
  const events = new EventTarget()
  let zoom = 3.5
  const fly = vi.fn((_center: { lat: number, lng: number }, _zoom: number, _options: { animate: boolean, duration: number }) => events.dispatchEvent(new Event('movestart')))
  const map = {
    getContainer: () => container,
    getSize: () => point(1000, 800),
    getZoom: () => zoom,
    getMinZoom: () => 2,
    getMaxZoom: () => 9,
    getZoomScale: (target: number) => 2 ** (target - zoom),
    containerPointToLatLng: (p: { x: number, y: number }) => ({ lat: p.y, lng: p.x }),
    stop: vi.fn(),
    fire: vi.fn((name: string) => events.dispatchEvent(new Event(name))),
    flyTo: fly,
    mouseEventToContainerPoint: () => point(630, 310),
    on: (name: string, listener: EventListener) => events.addEventListener(name, listener),
    off: (name: string, listener: EventListener) => events.removeEventListener(name, listener),
  }
  const remove = attachMapWheelZoom(map as unknown as LeafletMap)
  function wheel(deltaY: number, deltaMode = 0, ctrlKey = false) {
    const event = new Event('wheel', { cancelable: true })
    Object.assign(event, { deltaY, deltaMode, ctrlKey })
    container.dispatchEvent(event)
    return event
  }
  return {
    map,
    container,
    events,
    remove,
    wheel,
    fly,
    setZoom: (value: number) => {
      zoom = value
    },
  }
}

describe('map wheel interaction', () => {
  it('handles pinch scale independently of ordinary scrolling and event rate', () => {
    const pinch = fixture()
    const continuousPinch = fixture()
    const scroll = fixture()
    const delta = -100 * Math.log(2)
    pinch.wheel(delta, 0, true)
    for (let i = 0; i < 10; i++) {
      continuousPinch.wheel(delta / 10, 0, true)
      advance()
    }
    scroll.wheel(delta)
    advance()
    for (const f of [pinch, continuousPinch])
      expect(f.fly.mock.calls.at(-1)?.[1]).toBeCloseTo(4.5, 5)
    expect(scroll.fly.mock.calls.at(-1)?.[1]).toBeCloseTo(3.5 - delta / 200, 5)
  })
  it('gives the same target for equal scroll distances across wheel event rates and units', () => {
    const mouse = fixture()
    const trackpad = fixture()
    const lines = fixture()
    mouse.wheel(-160)
    for (let i = 0; i < 20; i++) {
      trackpad.wheel(-8)
      advance()
    }
    lines.wheel(-10, 1)
    advance()
    for (const f of [mouse, trackpad, lines])
      expect(f.fly.mock.calls.at(-1)?.[1]).toBeCloseTo(4.3, 5)
  })
  it('coalesces input into a continuous animation around the pointer and reverses from the current view', () => {
    const f = fixture()
    expect(f.wheel(-120).defaultPrevented).toBe(true)
    expect(f.fly).not.toHaveBeenCalled()
    advance()
    const scale = 2 ** 0.6
    expect(f.fly).toHaveBeenLastCalledWith({ lat: expect.closeTo(400 - 90 * (1 - 1 / scale), 8), lng: expect.closeTo(500 + 130 * (1 - 1 / scale), 8) }, 4.1, { animate: true, duration: 0.14 })
    f.setZoom(3.7)
    f.wheel(80)
    advance()
    expect(f.fly.mock.calls.at(-1)?.[1]).toBeCloseTo(3.3, 5)
  })
  it('cancels queued wheel zoom and stops animation when a marker is pressed', () => {
    const f = fixture()
    f.wheel(-200)
    f.container.dispatchEvent(new Event('pointerdown'))
    advance()
    expect(f.fly).not.toHaveBeenCalled()
    expect(f.map.stop).not.toHaveBeenCalled()
    f.wheel(-200)
    f.events.dispatchEvent(new Event('movestart'))
    advance()
    expect(f.fly).not.toHaveBeenCalled()
    f.wheel(-200)
    advance()
    f.container.dispatchEvent(new Event('pointerdown'))
    expect(f.map.stop).toHaveBeenCalledOnce()
  })
  it('settles an interrupted fractional zoom before a pan refreshes clusters', () => {
    const f = fixture()
    let clusterZoom = 4
    const refresh = vi.fn(() => {
      expect(clusterZoom).toBe(Math.round(f.map.getZoom()))
      expect(f.map.stop).toHaveBeenCalledOnce()
    })
    f.events.addEventListener('zoomend', () => {
      clusterZoom = Math.round(f.map.getZoom())
    })
    f.events.addEventListener('moveend', refresh)
    f.wheel(300)
    advance()
    f.setZoom(2.8)
    f.container.dispatchEvent(new Event('pointerdown'))
    expect(refresh).toHaveBeenCalledOnce()
    f.events.dispatchEvent(new Event('moveend'))
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(clusterZoom).toBe(3)
    expect(f.map.fire.mock.calls.map(([name]) => name)).toEqual(['zoomend', 'moveend'])
  })
  it('synchronizes clusters when another pan interrupts a zoom without pointer input', () => {
    const f = fixture()
    let clusterZoom = 4
    f.events.addEventListener('zoomend', () => {
      clusterZoom = Math.round(f.map.getZoom())
    })
    const refresh = vi.fn(() => expect(clusterZoom).toBe(Math.round(f.map.getZoom())))
    f.events.addEventListener('moveend', refresh)
    f.wheel(300)
    advance()
    f.setZoom(2.8)
    f.events.dispatchEvent(new Event('movestart'))
    f.events.dispatchEvent(new Event('moveend'))
    expect(refresh).toHaveBeenCalledOnce()
    expect(clusterZoom).toBe(3)
    expect(f.map.fire).toHaveBeenCalledExactlyOnceWith('zoomend')
  })
  it('respects map limits, synchronizes after animation, and releases listeners on unmount', () => {
    const f = fixture()
    f.wheel(-100000)
    advance()
    expect(f.fly.mock.calls.at(-1)?.[1]).toBe(9)
    f.setZoom(9)
    f.events.dispatchEvent(new Event('moveend'))
    f.wheel(100000)
    advance()
    expect(f.fly.mock.calls.at(-1)?.[1]).toBe(2)
    f.wheel(-100)
    f.remove()
    advance()
    expect(f.wheel(-100).defaultPrevented).toBe(false)
    expect(f.fly).toHaveBeenCalledTimes(2)
  })
})
