import { useEffect, useRef } from 'react'

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=/<>?!0123456789'
const STAGGER = 45 // ms between letters, counted outward from the centre
const SCRAMBLE = 420 // ms each letter spends scrambling before it settles
const SWAP = 45 // ms between glyph swaps
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Text that scrambles on hover (or tap on touch screens): letters turn to random glyphs starting
 * from the middle and spreading out, then settle back left and right of centre.
 * Each letter's width is locked while it scrambles so the line never jiggles.
 */
export function ScrambleText({ text, as: Tag = 'span', className = '', ...rest }) {
  const root = useRef()
  const raf = useRef(0)
  const chars = [...text]
  const mid = (chars.length - 1) / 2

  const run = () => {
    if (reduced || raf.current) return
    const spans = [...root.current.querySelectorAll('.sc__c')]
    spans.forEach((s) => (s.style.width = `${s.getBoundingClientRect().width}px`))
    const t0 = performance.now()
    const last = new Array(spans.length).fill(-1)
    const step = (now) => {
      const t = now - t0
      let busy = false
      spans.forEach((s, i) => {
        const ch = chars[i]
        if (ch === ' ') return
        const start = Math.abs(i - mid) * STAGGER
        const local = t - start
        if (local < 0) { busy = true; return }
        if (local < SCRAMBLE) {
          busy = true
          const slot = Math.floor(local / SWAP)
          if (slot !== last[i]) {
            last[i] = slot
            s.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0]
            s.classList.add('is-scr')
          }
        } else if (last[i] !== Infinity) {
          last[i] = Infinity
          s.textContent = ch
          s.classList.remove('is-scr')
        }
      })
      if (busy) raf.current = requestAnimationFrame(step)
      else {
        raf.current = 0
        spans.forEach((s) => (s.style.width = ''))
      }
    }
    raf.current = requestAnimationFrame(step)
  }

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  return (
    <Tag
      ref={root}
      className={`sc ${className}`}
      aria-label={text}
      onPointerEnter={(e) => e.pointerType === 'mouse' && run()}
      onClick={run}
      {...rest}
    >
      {chars.map((c, i) => (
        <span key={i} className="sc__c" aria-hidden="true">
          {c}
        </span>
      ))}
    </Tag>
  )
}
