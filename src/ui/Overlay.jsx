import { useEffect, useRef, useSyncExternalStore } from 'react'
import { content } from '../content'
import { scroll, director } from '../scroll'
import { g, gLen } from '../scene/timeline'
import { audio } from './audio'
import { ui, setUI, subscribeUI, uiVersion } from './store'
import { useLineTimeout } from '../scene/Room'
import { Neon } from './Neon'
import { Decode } from './Decode'
import { Player } from './Player'
import { SoundOrb } from './SoundOrb'
import { ScrambleText } from './ScrambleText'

const fade = (p, from, to, edge = 0.03) =>
  Math.min(Math.max((p - from) / edge, 0), 1) * Math.min(Math.max((to - p) / edge, 0), 1)

// chapter-local window → data attributes (global progress). edge is chapter-local too,
// so fades keep their proportion when a chapter is resized.
const win = (w, edge = 0.04) => ({
  'data-from': w.from < 0 ? -1 : g(w.ch, w.from),
  'data-to': g(w.ch, w.to),
  'data-edge': gLen(w.ch, edge),
})

const AFK_AFTER = 25000

/** Fixed HTML layer. Opacity is driven from the damped scroll value in a rAF loop (no React re-render per frame). */
export function Overlay({ entered }) {
  const root = useRef()
  useSyncExternalStore((f) => audio.subscribe(f), () => `${audio.available}-${audio.playing}-${audio.index}`)
  useSyncExternalStore(subscribeUI, uiVersion)
  useLineTimeout()

  useEffect(() => {
    let raf
    const tick = () => {
      const p = scroll.current
      // the smoke veil is drawn in the canvas, under this HTML layer: hide the copy while it covers a cut
      const clear = 1 - director.veil
      root.current.querySelectorAll('[data-from]').forEach((el) => {
        const o = fade(p, +el.dataset.from, +el.dataset.to, +(el.dataset.edge || 0.03)) * clear
        el.style.opacity = o
        // fading in from hidden → let Decode text inside replay
        if (o > 0.02 && !(el._shown > 0.02)) el.dispatchEvent(new Event('reveal'))
        el._shown = o
        el.style.transform = `translateY(${(1 - o) * 12}px)`
        el.style.pointerEvents = o > 0.5 ? 'auto' : 'none'
        if (el.dataset.blur) el.style.filter = o < 1 ? `blur(${(1 - o) * 10}px)` : ''
      })
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  // AFK: no input for a while in the room → hide UI, let the camera drift
  useEffect(() => {
    let last = performance.now()
    const wake = () => {
      last = performance.now()
      if (ui.afk) setUI({ afk: false })
    }
    const id = setInterval(() => {
      if (ui.interactive && !ui.panel && !ui.afk && performance.now() - last > AFK_AFTER) setUI({ afk: true })
    }, 1000)
    const evs = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart', 'scroll']
    evs.forEach((e) => window.addEventListener(e, wake, { passive: true }))
    return () => {
      clearInterval(id)
      evs.forEach((e) => window.removeEventListener(e, wake))
    }
  }, [])

  // Contact / Projects open: freeze the page scroll so the film stays where the visitor left it
  // (wheel, touch and keys would otherwise move it to another chapter behind the panel)
  useEffect(() => {
    if (!ui.panel) return
    const html = document.documentElement
    html.classList.add('scroll-locked')
    return () => html.classList.remove('scroll-locked')
  }, [ui.panel])

  // Esc closes panels
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && ui.panel && setUI({ panel: null })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const xpLabel = content.experienceLabel
  const song = audio.song

  return (
    <>
      {/* liquid-glass refraction: a slow, low-frequency warp of what is behind the glass (Chromium only, see .lg-refract) */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="lg-refract" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="2" seed="7" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale="46" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div ref={root} className={`overlay ${entered ? 'overlay--on' : ''} ${ui.afk ? 'overlay--afk' : ''} ${ui.panel === 'contact' ? 'overlay--contact' : ''}`}>
        <nav className="nav">
          <ScrambleText className="nav__mark" text={content.name} />
          <div className="nav__links">
            <a href={content.resumeUrl} target="_blank" rel="noreferrer">Resume</a>
            <button className="nav__sound" onClick={() => setUI({ panel: 'projects' })}>Projects</button>
            <button className="nav__sound" onClick={() => setUI({ panel: 'contact' })}>Contact</button>
            {audio.available && (
              <button
                className={`sound-pill ${audio.playing ? 'is-on' : 'is-off'}`}
                title={audio.playing ? 'Sound on' : 'Sound off'}
                onClick={() => audio.toggle()}
                aria-label={audio.playing ? 'Mute sound' : 'Play sound'}
                aria-pressed={audio.playing}
              >
                {/* muted: soft rings pulse out of the orb to say "there is sound here" */}
                <span className="sound-pill__ring" aria-hidden="true" />
                <span className="sound-pill__ring" aria-hidden="true" />
                <SoundOrb playing={audio.playing} size={38} />
              </button>
            )}
          </div>
        </nav>

        {/* city */}
        <section className="hero" {...win(content.hero, 0.07)}>
          <Decode as="p" className="hero__kicker" text={content.location} on={entered} delay={2200} />
          <Neon as="h1" className="hero__name" text={content.name} on={entered} />
          <Neon as="p" className="hero__role" text={content.role} on={entered} intensity={0.5} />
        </section>
        <p className="scroll-hint" {...win(content.hero, 0.07)}>scroll ↓</p>
        {content.captions.map((c) => (
          <p key={c.text} className="caption" {...win(c)}>
            {c.text}
          </p>
        ))}
        <section className="about" {...win(content.about, 0.045)}>
          <Decode as="h2" className="about__heading" text={content.about.heading} />
          {content.about.lines.map((l) => (
            <p key={l} className="about__line">{l}</p>
          ))}
          <dl className="about__facts">
            {content.about.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <Decode as="dd" text={v} delay={250} />
              </div>
            ))}
          </dl>
        </section>

        {/* lighter + exhale */}
        <p className="xp-label" data-from={g(...xpLabel.from)} data-to={g(...xpLabel.to)} data-edge="0.01">
          <Decode text="Experience" />
        </p>
        {content.experience.map((x, i) => (
          <article key={x.company} className="xp" {...win(x)} data-blur="1">
            <Decode as="p" className="xp__index" text={`${String(i + 1).padStart(2, '0')} / ${String(content.experience.length).padStart(2, '0')}`} />
            <Decode as="p" className="xp__period" text={x.period} delay={120} />
            <Decode as="h3" className="xp__role" text={x.role} delay={200} />
            <Decode as="p" className="xp__company" text={x.company} delay={380} />
            <p className="xp__project">{x.project}</p>
            <ul className="xp__points">
              {x.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </article>
        ))}
        <section className="cta" {...win(content.resumeCta, 0.03)} data-blur="1">
          <Decode as="p" className="cta__title" text={content.resumeCta.title} />
          <a className="cta__button glass" href={content.resumeUrl} download>
            {content.resumeCta.button}
          </a>
        </section>

        {/* desk: projects */}
        {content.projectsLabels.map((l) => (
          <p key={l.ch} className="xp-label" {...win(l, 0.03)}><Decode text="Selected work" /></p>
        ))}
        {content.projects.map((pr, i) => (
          <article key={pr.name} className="xp project" {...win(pr)} data-blur="1">
            <Decode as="p" className="xp__index" text={`${String(i + 1).padStart(2, '0')} / ${String(content.projects.length).padStart(2, '0')}`} />
            <Decode as="p" className="xp__period" text={pr.kind} delay={120} />
            <Decode as="h3" className="xp__role" text={pr.name} delay={200} />
            <p className="xp__project">{pr.stack}</p>
            <p className="project__blurb">{pr.blurb}</p>
            <ProjectLink url={pr.url} />
          </article>
        ))}

        {/* room: AFK space */}
        {ui.interactive && !ui.afk && <p className="room-hint"><span className="room-hint__breath">{content.room.hint}</span></p>}
        {ui.line && (
          <p key={ui.line.at} className="caption caption--line">
            {ui.line.text}
          </p>
        )}
        {ui.interactive && audio.available && (
          <Player />
        )}
        {ui.afk && <p className="afk-mark">afk · move to wake</p>}
      </div>

      {ui.panel === 'projects' && <Panel />}
      {ui.panel === 'contact' && <Contact />}

      {/* scroll length: the film is driven by this spacer */}
      <div className="scroll-spacer" />
    </>
  )
}

function ProjectLink({ url }) {
  if (url === null) return <p className="project__private">Private · NDA</p>
  if (url === '#') return <p className="project__private">Demo link coming soon</p>
  return (
    <a className="project__link" href={url} target="_blank" rel="noreferrer">
      Open project ↗
    </a>
  )
}

/** Projects grid (modal). */
function Panel() {
  const close = () => setUI({ panel: null })
  return (
    <div className="panel" role="dialog" aria-modal="true" onClick={close}>
      <div className="panel__card glass" onClick={(e) => e.stopPropagation()}>
        <button className="panel__close" onClick={close} aria-label="Close">✕</button>
        <Decode as="h2" className="panel__title" text="Selected work" />
            <div className="panel__grid">
              {content.projects.map((pr) => (
                <article key={pr.name} className="panel__item">
                  <p className="xp__period">{pr.kind}</p>
                  <Decode as="h3" text={pr.name} delay={150} />
                  <p className="xp__project">{pr.stack}</p>
                  <p className="project__blurb">{pr.blurb}</p>
                  <ProjectLink url={pr.url} />
                </article>
              ))}
            </div>
      </div>
    </div>
  )
}

/** Contact outro: the scene cuts (behind smoke) to him looking into the camera; details sit on the left. */
function Contact() {
  const close = () => setUI({ panel: null })
  return (
    <section className="contact" role="dialog" aria-modal="true" aria-label="Contact">
      <button className="contact__close" onClick={close} aria-label="Close">← back</button>
      <div className="contact__body">
        <Decode as="p" className="contact__kicker" text={content.location} />
        <Decode as="h2" className="contact__title" text="Say hello." delay={150} />
        <p className="contact__line">{content.contactLine}</p>
        <ul className="contact__list">
          {content.contact.map((c) => (
            <li key={c.label}>
              <span>{c.label}</span>
              <a href={c.href} target="_blank" rel="noreferrer">{c.value}</a>
            </li>
          ))}
          <li>
            <span>Résumé</span>
            <a href={content.resumeUrl} download>Download PDF</a>
          </li>
        </ul>
      </div>
    </section>
  )
}
