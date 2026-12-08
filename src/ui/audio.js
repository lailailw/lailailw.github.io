import { content } from '../content'

// Playlist for the AI songs. Must be unlocked by a user gesture (the enter gate) before it can play.
const el = typeof Audio !== 'undefined' ? new Audio() : null
const listeners = new Set()
const emit = () => listeners.forEach((f) => f())
let fadeRaf
// analyser for the sound orb. Created in the unlock gesture and only wired in once the context is
// running: routing the element through a suspended context would silence it.
let actx = null
let analyser = null
let bins = null

export const audio = {
  available: false,
  playing: false,
  userPaused: false, // never auto-start again once the visitor paused
  picked: false, // the visitor skipped a track: from then on the playlist runs; until then song 1 loops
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
    try {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC || actx) return
      actx = new AC()
      actx.resume().then(() => {
        if (actx.state !== 'running' || analyser) return
        const src = actx.createMediaElementSource(el)
        analyser = actx.createAnalyser()
        analyser.fftSize = 256
        analyser.smoothingTimeConstant = 0.75
        bins = new Uint8Array(analyser.frequencyBinCount)
        src.connect(analyser)
        analyser.connect(actx.destination)
      }).catch(() => {})
    } catch { /* no analyser: the orb falls back to a synthetic pulse */ }
  },
  // 0..1 loudness of the bass/mids right now, or -1 when there is no analyser
  get level() {
    if (!analyser || !this.playing) return analyser ? 0 : -1
    analyser.getByteFrequencyData(bins)
    let sum = 0
    const n = 24 // low end of 128 bins: kick, bass, voice
    for (let i = 1; i <= n; i++) sum += bins[i]
    return Math.min(1, sum / n / 200)
  },
  play({ fade = 0 } = {}) {
    if (!el) return
    cancelAnimationFrame(fadeRaf)
    const target = 0.6
    if (actx && actx.state !== 'running') actx.resume().catch(() => {})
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
    this.picked = true
    if (el) el.loop = false
    const was = this.playing
    this.load(this.index + 1)
    if (was) this.play()
  },
  prev() {
    this.picked = true
    if (el) el.loop = false
    const was = this.playing
    this.load(this.index - 1)
    if (was) this.play()
  },
  // playback position (read every frame by the player's progress bar, never pushed through emit)
  get time() {
    return el ? el.currentTime : 0
  },
  get duration() {
    return el && isFinite(el.duration) ? el.duration : 0
  },
  seek(frac) {
    if (el && this.duration) el.currentTime = Math.min(Math.max(frac, 0), 1) * this.duration
  },
  subscribe(f) {
    listeners.add(f)
    return () => listeners.delete(f)
  },
}

if (el) {
  el.preload = 'auto'
  el.loop = true // default: "Black in the Smoke" on repeat until the visitor picks another song
  el.addEventListener('canplay', () => {
    audio.available = true
    emit()
  })
  el.addEventListener('ended', () => audio.next())
  audio.load(0)
}
