import { useEffect, useMemo, useRef } from 'react'

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=<>/\\|[]{}?!'
const pick = () => GLYPHS[(Math.random() * GLYPHS.length) | 0]
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Cipher-decode text: every letter cycles through random glyphs, then locks onto the real one,
 * left to right with a little jitter. The real letter stays in the layout (transparent) and the
 * glyph is drawn over it with ::after, so the line never changes width while it decodes.
 *
 * Trigger:
 *  - `on` given → plays when it becomes true
 *  - else inside a scroll window ([data-from]) → plays each time that window fades in (Overlay fires 'reveal')
 *  - else → plays on mount
 */
export function Decode({ text, as: Tag = 'span', className = '', on, delay = 0, speed = 1, ...rest }) {
  const ref = useRef()
  const chars = useMemo(() => [...String(text)], [text])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const spans = [...el.querySelectorAll('.dc__c')]
    let raf = 0
    let timer = 0

    const lock = (s) => {
      s.classList.remove('is-scr')
      s.removeAttribute('data-g')
    }
    const play = () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      if (reduced()) return spans.forEach(lock)
      const n = spans.length
      const spread = Math.min(900, 28 * n + 250) / speed // whole line resolves within ~1s
      const settle = spans.map((_, i) => 180 / speed + (i / Math.max(n - 1, 1)) * spread + Math.random() * 160)
      spans.forEach((s) => {
        if (!s.textContent.trim()) return
        s.classList.add('is-scr')
        s.dataset.g = pick()
      })
      let t0 = 0
      let last = 0
      const step = (now) => {
        if (!t0) t0 = now
        const t = now - t0
        const swap = now - last > 45 // glyphs tick at ~22 fps: readable flicker, not a blur
        if (swap) last = now
        let live = 0
        spans.forEach((s, i) => {
          if (!s.classList.contains('is-scr')) return
          if (t >= settle[i]) return lock(s)
          live++
          if (swap) s.dataset.g = pick()
        })
        if (live) raf = requestAnimationFrame(step)
      }
      timer = setTimeout(() => (raf = requestAnimationFrame(step)), delay)
    }

    let host = null
    if (on === undefined) {
      host = el.parentElement?.closest('[data-from]')
      if (host) host.addEventListener('reveal', play)
      else play()
    } else if (on) play()

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      host?.removeEventListener('reveal', play)
    }
  }, [chars, on, delay, speed])

  return (
    <Tag ref={ref} className={`dc ${className}`} aria-label={text} {...rest}>
      {chars.map((c, i) => (
        <span key={i} className="dc__c" aria-hidden="true">
          {c}
        </span>
      ))}
    </Tag>
  )
}
