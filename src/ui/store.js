// Tiny UI store shared by the DOM overlay and the 3D scene (read in render loops without re-rendering).
const listeners = new Set()
export const ui = {
  panel: null, // 'projects' | 'contact' | null
  lamp: true,
  flashAt: -100, // seconds (clock time) of the last lightning strike
  flashPower: 1, // 1 = full strike with a bolt, < 0.5 = distant flicker
  line: null, // { text, at }
  interactive: false,
  afk: false,
  heavyRain: false,
}
export function setUI(patch) {
  Object.assign(ui, patch)
  version++
  listeners.forEach((f) => f())
}
let version = 0
export const subscribeUI = (f) => (listeners.add(f), () => listeners.delete(f))
export const uiVersion = () => version
