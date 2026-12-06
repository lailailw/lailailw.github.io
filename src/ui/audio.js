import { content } from '../content'

// Playlist for the AI songs. Must be unlocked by a user gesture (the enter gate) before it can play.
const el = typeof Audio !== 'undefined' ? new Audio() : null
const listeners = new Set()
const emit = () => listeners.forEach((f) => f())
let fadeRaf

export const audio = {
  available: false,
  playing: false,
  userPaused: false, // never auto-start again once the visitor paused
  index: 0,
  get song() {
    return content.songs[this.index]
  },
  load(i) {
    if (!el) return
    this.index = (i + content.songs.length) % content.songs.length
    el.src = this.song.src
    emit()
  },
  unlock() {
    // a muted play inside the click handler lets later programmatic play() calls through
    if (!el) return
    el.muted = true
    el.play().then(() => { el.pause(); el.muted = false }).catch(() => { el.muted = false })
  },
  play({ fade = 0 } = {}) {
    if (!el) return
    cancelAnimationFrame(fadeRaf)
    const target = 0.6
    el.volume = fade ? 0 : target
    el.play()
      .then(() => {
        this.playing = true
        this.userPaused = false
        emit()
        if (fade) {
          const t0 = performance.now()
          const step = () => {
            el.volume = Math.min(target, ((performance.now() - t0) / fade) * target)
            if (el.volume < target) fadeRaf = requestAnimationFrame(step)
          }
          step()
        }
      })
      .catch(() => {})
  },
  pause() {
    el?.pause()
    this.playing = false
    this.userPaused = true
    emit()
  },
  toggle() {
    this.playing ? this.pause() : this.play()
  },
  next() {
    const was = this.playing
    this.load(this.index + 1)
    if (was) this.play()
  },
  prev() {
    const was = this.playing
    this.load(this.index - 1)
    if (was) this.play()
  },
  subscribe(f) {
    listeners.add(f)
    return () => listeners.delete(f)
  },
}

if (el) {
  el.preload = 'auto'
  el.addEventListener('canplay', () => {
    audio.available = true
    emit()
  })
  el.addEventListener('ended', () => audio.next())
  audio.load(0)
}
