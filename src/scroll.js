// Shared mutable state read inside render loops (never put per-frame values in React state).
export const scroll = { target: 0, current: 0 }

// Values the camera director publishes each frame for other scene parts.
export const director = { camZ: 100, t: 0, chapter: 'city', local: 0, veil: 0, rain: 1, contact: false }

export function initScroll() {
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    scroll.target = max > 0 ? window.scrollY / max : 0
  }
  update()
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', update)
  return () => {
    window.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
  }
}

if (import.meta.env.DEV) Object.assign((window.__film ||= {}), { scroll, director })
