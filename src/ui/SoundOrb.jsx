import { useEffect, useRef } from 'react'
import { audio } from './audio'
import { perf } from '../perf'

const N = 110 // particles on the sphere
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// evenly spread points on a unit sphere (Fibonacci lattice), each with its own wobble phase/speed
const POINTS = Array.from({ length: N }, (_, i) => {
  const y = 1 - (i / (N - 1)) * 2
  const r = Math.sqrt(1 - y * y)
  const a = i * Math.PI * (3 - Math.sqrt(5))
  return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, ph: Math.random() * 6.283, f: 3 + Math.random() * 5 }
})

/**
 * Sound toggle as a particle orb around a speaker. Music off: the sphere sits still and turns slowly.
 * Music on: it spins faster and the particles jump outwards with the music (Web Audio analyser;
 * a synthetic beat if the analyser is unavailable). Colour follows the button's `color`.
 */
export function SoundOrb({ size = 34, playing }) {
  const canvas = useRef()
  const on = useRef(playing)
  on.current = playing

  useEffect(() => {
    const cv = canvas.current
    const ctx = cv.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    cv.width = size * dpr
    cv.height = size * dpr
    ctx.scale(dpr, dpr)
    const R = size * 0.36
    let raf
    let amp = 0 // eased 0..1: how "awake" the orb is
    let rot = 0
    let last = performance.now()
    let lvl = 0

    const frame = (now) => {
      if (perf.phone && now - last < 30) { raf = requestAnimationFrame(frame); return } // phones: ~30fps
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now / 1000
      amp += ((on.current ? 1 : 0) - amp) * Math.min(1, dt * 3)
      rot += dt * (0.35 + amp * 0.9)
      let level = audio.level
      if (level < 0) level = on.current ? 0.35 + 0.35 * Math.max(0, Math.sin(t * 7.5)) ** 6 : 0 // fallback beat
      lvl += (level - lvl) * Math.min(1, dt * 12)

      const color = getComputedStyle(cv).color
      ctx.clearRect(0, 0, size, size)
      ctx.fillStyle = color
      const cy = Math.cos(rot)
      const sy = Math.sin(rot)
      const tilt = 0.42
      const ct = Math.cos(tilt)
      const st = Math.sin(tilt)
      for (const p of POINTS) {
        // spin about y, then tilt toward the viewer so the poles read as a sphere
        const x1 = p.x * cy + p.z * sy
        const z1 = -p.x * sy + p.z * cy
        const y2 = p.y * ct - z1 * st
        const z2 = p.y * st + z1 * ct
        const jump = amp * (0.06 + lvl * 0.55) * (0.5 + 0.5 * Math.sin(t * p.f + p.ph))
        const r = R * (1 + jump)
        const depth = (z2 + 1) / 2 // 0 back .. 1 front
        ctx.globalAlpha = 0.18 + depth * 0.7
        const s = 0.5 + depth * 0.8 + amp * lvl * 0.5
        ctx.beginPath()
        ctx.arc(size / 2 + x1 * r, size / 2 + y2 * r, s, 0, 6.283)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (!reduced) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [size])

  return (
    <span className="orb" style={{ width: size, height: size }} aria-hidden="true">
      <canvas ref={canvas} style={{ width: size, height: size }} />
      <svg className="orb__speaker" viewBox="0 0 24 24" width={size * 0.42} height={size * 0.42}>
        <path d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z" fill="currentColor" />
        {playing ? (
          <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M14.5 9.5a3.5 3.5 0 0 1 0 5" />
            <path d="M16.8 7.4a6.5 6.5 0 0 1 0 9.2" />
          </g>
        ) : (
          <path d="M15 10l4 4m0-4l-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        )}
      </svg>
    </span>
  )
}
