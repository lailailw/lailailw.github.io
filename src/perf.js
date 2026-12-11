// Phone power profile. Desktop keeps the full-fat settings; phones trade a little fidelity for battery.
// Decided once at load (a touch screen whose short side is phone-sized), plus a live low-battery flag.
import { ui } from './ui/store'

const mm = (q) => typeof matchMedia !== 'undefined' && matchMedia(q).matches
const shortSide = typeof screen !== 'undefined' ? Math.min(screen.width, screen.height) : 1000

export const perf = {
  phone: (mm('(pointer: coarse)') && shortSide <= 500) || (import.meta.env.DEV && /[?&]phone\b/.test(location.search)), // dev: ?phone forces it
  reduced: mm('(prefers-reduced-motion: reduce)'),
  lowBattery: false, // Android Chrome only (Battery API); iOS never reports it
  lastInput: typeof performance !== 'undefined' ? performance.now() : 0,
}

const listeners = new Set()
export const subscribePerf = (f) => (listeners.add(f), () => listeners.delete(f))
export const perfKey = () => `${perf.phone}-${perf.lowBattery}`

if (import.meta.env.DEV && typeof window !== 'undefined') (window.__film ||= {}).perf = perf

if (perf.phone && typeof window !== 'undefined') {
  const touch = () => (perf.lastInput = performance.now())
  for (const e of ['scroll', 'touchstart', 'touchmove', 'pointerdown', 'keydown']) {
    window.addEventListener(e, touch, { passive: true, capture: true })
  }
  navigator.getBattery?.().then((b) => {
    const check = () => {
      const low = !b.charging && b.level <= 0.2
      if (low !== perf.lowBattery) {
        perf.lowBattery = low
        listeners.forEach((f) => f())
      }
    }
    check()
    b.addEventListener('levelchange', check)
    b.addEventListener('chargingchange', check)
  }).catch(() => {})
}

/** Render settings for the canvas: [min, max] device-pixel ratio. */
export const phoneDpr = () => (perf.lowBattery ? [1, 1] : [1, 1.25])

/**
 * Frames per second the phone should render right now (0 = hold the last frame):
 * - a Contact/Projects panel covers the scene: paused
 * - Reduce Motion: only while the visitor is scrolling/touching, otherwise a still frame
 * - idle for 20s (e.g. sitting in the AFK room): 10
 * - low battery: 20, otherwise 30
 */
export function phoneFps() {
  if (ui.panel) return 0
  const idle = performance.now() - perf.lastInput
  if (perf.reduced) return idle < 1200 ? 30 : 0
  if (idle > 20000) return 10
  return perf.lowBattery ? 20 : 30
}
