import { useEffect, useRef, useState } from 'react'
import { audio } from './audio'
import { content } from '../content'
import { Decode } from './Decode'

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/**
 * Music player: a compact glass pill (no progress shown) that expands into a card
 * with a bigger cover, a scrubber and times. Click the cover / title or the chevron to expand.
 * Progress is written straight to the DOM from rAF, so the overlay never re-renders per frame.
 */
export function Player() {
  const [open, setOpen] = useState(false)
  const range = useRef()
  const now = useRef()
  const total = useRef()
  const dragging = useRef(false)
  const song = audio.song

  useEffect(() => {
    let raf
    const tick = () => {
      const d = audio.duration
      const f = d ? audio.time / d : 0
      if (range.current && !dragging.current) {
        range.current.value = f * 1000
        range.current.style.setProperty('--p', `${f * 100}%`)
      }
      if (now.current) now.current.textContent = fmt(audio.time)
      if (total.current) total.current.textContent = d ? fmt(d) : '–:––'
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [])

  const toggleOpen = () => setOpen((o) => !o)

  return (
    <div className={`player glass ${open ? 'player--open' : ''}`}>
      <button className="player__face" onClick={toggleOpen} aria-label={open ? 'Collapse player' : 'Expand player'} aria-expanded={open}>
        <img className="player__cover" src={song.cover} alt="" />
        <span className="player__meta">
          <span className="player__kicker">{audio.playing ? 'now playing' : 'paused'}</span>
          <Decode className="player__title" text={song.title} key={song.title} />
          <span className="player__credit">{content.songCredit}</span>
        </span>
      </button>

      <div className="player__ctrl">
        <button onClick={() => audio.prev()} aria-label="Previous">⏮</button>
        <button onClick={() => audio.toggle()} aria-label={audio.playing ? 'Pause' : 'Play'}>
          {audio.playing ? '❚❚' : '▶'}
        </button>
        <button onClick={() => audio.next()} aria-label="Next">⏭</button>
        <button className="player__chev" onClick={toggleOpen} aria-label={open ? 'Collapse player' : 'Expand player'}>
          {open ? '⌄' : '⌃'}
        </button>
      </div>

      {/* expanded: scrubber + times */}
      <div className="player__seek" aria-hidden={!open}>
        <input
          ref={range}
          className="player__range"
          type="range"
          min="0"
          max="1000"
          step="1"
          defaultValue="0"
          aria-label="Seek"
          tabIndex={open ? 0 : -1}
          onPointerDown={() => (dragging.current = true)}
          onPointerUp={() => (dragging.current = false)}
          onInput={(e) => {
            const f = e.target.value / 1000
            e.target.style.setProperty('--p', `${f * 100}%`)
            audio.seek(f)
          }}
        />
        <div className="player__times">
          <span ref={now}>0:00</span>
          <span ref={total}>–:––</span>
        </div>
      </div>
    </div>
  )
}
