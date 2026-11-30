import type { Map, Point } from 'leaflet'

// Wheel deltas are CSS pixels, independent of screen density and operating system.
const pixelsPerLevel = 200
// Browser pinch gestures arrive as Ctrl+wheel with smaller, logarithmic deltas.
const pinchPixelsPerLevel = 100 * Math.LN2

export function attachMapWheelZoom(map: Map) {
  const container = map.getContainer()
  let frame: number | undefined
  let target = map.getZoom()
  let anchor: Point
  let direction = 0
  let flying = false
  let applying = false
  let settledZoom = map.getZoom()

  function cancel() {
    if (applying)
      return
    if (frame !== undefined)
      cancelAnimationFrame(frame)
    frame = undefined
    direction = 0
    flying = false
    target = map.getZoom()
  }
  function finish() {
    // An interrupted flyTo can end a pan without emitting zoomend.
    if (map.getZoom() !== settledZoom)
      map.fire('zoomend')
    flying = false
    direction = 0
  }
  function zoomEnd() {
    settledZoom = map.getZoom()
  }
  function pointerDown() {
    const animating = flying || map.getZoom() !== settledZoom
    cancel()
    if (animating) {
      map.stop()
      // Settle cluster levels before dragging or refreshing markers.
      finish()
      map.fire('moveend')
    }
  }
  function draw() {
    frame = undefined
    const scale = map.getZoomScale(target)
    const half = map.getSize().divideBy(2)
    const offset = anchor.subtract(half).multiplyBy(1 - 1 / scale)
    const center = map.containerPointToLatLng(half.add(offset))
    flying = true
    applying = true
    // flyTo transforms existing tiles during motion and settles clusters once.
    // Repeated setZoomAround calls end a zoom and rebuild clusters on every frame.
    map.flyTo(center, target, { animate: true, duration: 0.14 })
    applying = false
  }
  function wheel(event: WheelEvent) {
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? map.getSize().y : 1)
    if (!pixels || !Number.isFinite(pixels))
      return
    event.preventDefault()
    event.stopPropagation()
    if (!flying && frame === undefined)
      target = map.getZoom()
    const nextDirection = Math.sign(pixels)
    // Reverse immediately instead of finishing the previous scroll direction first.
    if (direction && direction !== nextDirection)
      target = map.getZoom()
    direction = nextDirection
    const sensitivity = event.ctrlKey ? pinchPixelsPerLevel : pixelsPerLevel
    target = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), target - pixels / sensitivity))
    anchor = map.mouseEventToContainerPoint(event)
    if (frame === undefined)
      frame = requestAnimationFrame(draw)
  }

  container.addEventListener('wheel', wheel, { passive: false })
  // Run before Leaflet's drag handler can stop the animation.
  container.addEventListener('pointerdown', pointerDown, { capture: true })
  map.on('movestart', cancel)
  map.on('zoomend', zoomEnd)
  map.on('moveend', finish)
  return () => {
    cancel()
    container.removeEventListener('wheel', wheel)
    container.removeEventListener('pointerdown', pointerDown, { capture: true })
    map.off('movestart', cancel)
    map.off('zoomend', zoomEnd)
    map.off('moveend', finish)
  }
}
