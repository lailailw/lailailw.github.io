import { useEffect, useMemo, useRef } from 'react'

const rand = (a, b) => a + Math.random() * (b - a)
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Neon-tube text with an unreliable transformer.
 * - power-on: letters strike one by one, out of order, with a stutter
 * - then: random letters drop out for a few frames; one "faulty" letter buzzes more often;
 *   now and then the whole sign stutters.
 * Flicker is class toggling on per-letter spans (CSS does the glow), scheduled with timeouts.
 */
export function Neon({ text, as: Tag = 'span', className = '', on = true, faulty, intensity = 1 }) {
  const ref = useRef()
  const chars = useMemo(() => [...text], [text])
  // the letter with a loose wire (default: a visible letter roughly in the middle)
  const bad = useMemo(() => {
    if (faulty != null) return faulty
    const idx = chars.map((c, i) => (c.trim() ? i : -1)).filter((i) => i >= 0)
    return idx[Math.floor(idx.length * 0.6)]
  }, [chars, faulty])

  useEffect(() => {
    const el = ref.current
    if (!el || !on) return
    const spans = [...el.querySelectorAll('.neon__c')]
    const timers = new Set()
    const later = (fn, ms) => {
      const t = setTimeout(() => {
        timers.delete(t)
        fn()
      }, ms)
      timers.add(t)
    }
    const set = (s, lit) => s.classList.toggle('is-off', !lit)

    if (reduced()) {
      spans.forEach((s) => set(s, true))
      return
    }

    // ---- power-on ----
    spans.forEach((s) => set(s, false))
    const order = spans.map((_, i) => i).sort(() => Math.random() - 0.5)
    let t0 = 1400 // overlay fades in over ~2s after Enter: strike once it is visible
    order.forEach((i) => {
      const s = spans[i]
      // strike, die, strike again, hold
      later(() => set(s, true), t0)
      later(() => set(s, false), t0 + rand(40, 90))
      later(() => set(s, true), t0 + rand(120, 260))
      t0 += rand(50, 140)
    })

    // ---- unreliable afterwards ----
    const flicker = (s, bursts) => {
      let t = 0
      for (let b = 0; b < bursts; b++) {
        later(() => set(s, false), t)
        t += rand(30, 110)
        later(() => set(s, true), t)
        t += rand(30, 160)
      }
    }
    const tick = () => {
      const r = Math.random()
      if (r < 0.45 && bad != null) flicker(spans[bad], Math.ceil(rand(1, 4))) // loose wire
      else if (r < 0.88) flicker(spans[Math.floor(Math.random() * spans.length)], Math.ceil(rand(1, 3)))
      else {
        // whole sign browns out
        spans.forEach((s) => set(s, false))
        later(() => spans.forEach((s) => set(s, true)), rand(60, 140))
        if (Math.random() < 0.5) {
          later(() => spans.forEach((s) => set(s, false)), rand(200, 260))
          later(() => spans.forEach((s) => set(s, true)), rand(300, 420))
        }
      }
      later(tick, rand(500, 3200) / intensity)
    }
    later(tick, t0 + 900)

    return () => timers.forEach(clearTimeout)
  }, [on, bad, intensity, chars])

  return (
    <Tag ref={ref} className={`neon ${className}`} aria-label={text}>
      {chars.map((c, i) => (
        <span key={i} className="neon__c is-off" aria-hidden="true">
          {c === ' ' ? ' ' : c}
        </span>
      ))}
    </Tag>
  )
}
