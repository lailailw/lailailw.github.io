import { useEffect, useRef, useSyncExternalStore } from 'react'
import { content } from '../content'
import { scroll } from '../scroll'
import { audio } from './audio'

const fade = (p, from, to, edge = 0.03) =>
  Math.min(Math.max((p - from) / edge, 0), 1) * Math.min(Math.max((to - p) / edge, 0), 1)

/** Fixed HTML layer. Opacity is driven from the damped scroll value in a rAF loop (no React re-render per frame). */
export function Overlay({ entered }) {
  const root = useRef()
  const audioState = useSyncExternalStore(
    (f) => audio.subscribe(f),
    () => `${audio.available}-${audio.playing}`,
  )

  useEffect(() => {
    let raf
    const tick = () => {
      const p = scroll.current
      root.current.querySelectorAll('[data-from]').forEach((el) => {
        const o = fade(p, +el.dataset.from, +el.dataset.to, +(el.dataset.edge || 0.03))
        el.style.opacity = o
        el.style.transform = `translateY(${(1 - o) * 12}px)`
        if (el.dataset.blur) el.style.filter = o < 1 ? `blur(${(1 - o) * 10}px)` : ''
        el.style.pointerEvents = o > 0.5 ? 'auto' : 'none'
      })
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  const [available, playing] = audioState.split('-').map((v) => v === 'true')

  return (
    <>
      <div ref={root} className={`overlay ${entered ? 'overlay--on' : ''}`}>
        <nav className="nav">
          <span className="nav__mark">{content.name}</span>
          <div className="nav__links">
            {content.resumeUrl && content.resumeUrl !== '#' && (
              <a href={content.resumeUrl} target="_blank" rel="noreferrer">Resume</a>
            )}
            <span className="nav__soon" title="coming in scene 6">Projects</span>
            {available && (
              <button className="nav__sound" onClick={() => audio.toggle()}>
                {playing ? 'Sound ◼' : 'Sound ▶'}
              </button>
            )}
          </div>
        </nav>

        <section className="hero" data-from="-1" data-to="0.035" data-edge="0.02">
          <p className="hero__kicker">{content.location}</p>
          <h1 className="hero__name">{content.name}</h1>
          <p className="hero__role">{content.role}</p>
          <p className="hero__scroll">scroll ↓</p>
        </section>

        {content.captions.map((c) => (
          <p key={c.text} className="caption" data-from={c.from} data-to={c.to} data-edge="0.012">
            {c.text}
          </p>
        ))}

        <section className="about" data-from={content.about.from} data-to={content.about.to} data-edge="0.015">
          <h2 className="about__heading">{content.about.heading}</h2>
          {content.about.lines.map((l) => (
            <p key={l} className="about__line">{l}</p>
          ))}
          <dl className="about__facts">
            {content.about.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <p className="xp-label" data-from="0.455" data-to="0.92" data-edge="0.01">
          Experience
        </p>
        {content.experience.map((x, i) => (
          <article key={x.company} className="xp" data-from={x.from} data-to={x.to} data-edge="0.015" data-blur="1">
            <p className="xp__index">
              {String(i + 1).padStart(2, '0')} / {String(content.experience.length).padStart(2, '0')}
            </p>
            <p className="xp__period">{x.period}</p>
            <h3 className="xp__role">{x.role}</h3>
            <p className="xp__company">{x.company}</p>
            <p className="xp__project">{x.project}</p>
            <ul className="xp__points">
              {x.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </article>
        ))}

        <section className="cta" data-from={content.resumeCta.from} data-to={content.resumeCta.to} data-edge="0.02" data-blur="1">
          <p className="cta__title">{content.resumeCta.title}</p>
          <a className="cta__button" href={content.resumeUrl} download>
            {content.resumeCta.button}
          </a>
        </section>
      </div>
      {/* scroll length: the film is driven by this spacer */}
      <div className="scroll-spacer" />
    </>
  )
}
