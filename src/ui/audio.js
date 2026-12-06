import { content } from '../content'

// Single soundtrack element. Missing file is fine: the toggle just hides.
const el = typeof Audio !== 'undefined' ? new Audio() : null
const listeners = new Set()
export const audio = {
  available: false,
  playing: false,
  play() {
    if (!el || !this.available) return
    el.play().then(() => this.set(true)).catch(() => {})
  },
  pause() {
    el?.pause()
    this.set(false)
  },
  toggle() {
    this.playing ? this.pause() : this.play()
  },
  set(v) {
    this.playing = v
    listeners.forEach((f) => f())
  },
  subscribe(f) {
    listeners.add(f)
    return () => listeners.delete(f)
  },
}

if (el) {
  el.loop = true
  el.volume = 0.6
  el.preload = 'auto'
  el.addEventListener('canplay', () => {
    audio.available = true
    listeners.forEach((f) => f())
  })
  el.addEventListener('error', () => {
    audio.available = false
    listeners.forEach((f) => f())
  })
  el.src = content.audio
}
