import { useProgress } from '@react-three/drei'
import { content } from '../content'
import { audio } from './audio'

/** Title card. Also the click browsers require before audio can play. */
export function EnterGate({ entered, onEnter }) {
  const { progress, active } = useProgress()
  const ready = !active && progress >= 100

  return (
    <div className={`gate ${entered ? 'gate--gone' : ''}`}>
      <p className="gate__kicker">a short film by</p>
      <h1 className="gate__title">{content.name}</h1>
      <p className="gate__sub">After the Rain</p>
      <button
        className={`gate__enter glass ${ready ? 'is-ready' : ''}`}
        disabled={!ready}
        onClick={() => {
          audio.unlock()
          onEnter()
        }}
      >
        {/* once loaded, slow ripples invite the click that also unlocks the audio */}
        <span className="gate__ring" aria-hidden="true" />
        <span className="gate__ring" aria-hidden="true" />
        {ready ? 'Enter' : `Loading ${Math.round(progress)}%`}
      </button>
      <p className="gate__hint">
        {/* headphones with sound waves pulsing out of them: this film has a soundtrack */}
        <svg className="gate__phones" viewBox="0 0 40 24" aria-hidden="true">
          <path className="gate__wave gate__wave--1" d="M7 8 Q4 12 7 16" />
          <path className="gate__wave gate__wave--2" d="M4 5 Q-1 12 4 19" />
          <path className="gate__wave gate__wave--1" d="M33 8 Q36 12 33 16" />
          <path className="gate__wave gate__wave--2" d="M36 5 Q41 12 36 19" />
          <path d="M12 15 V12 a8 8 0 0 1 16 0 V15" />
          <rect x="10.5" y="13.5" width="4" height="7" rx="1.6" />
          <rect x="25.5" y="13.5" width="4" height="7" rx="1.6" />
        </svg>
        <span className="gate__hint-strong">best with headphones</span> · scroll to move
      </p>
    </div>
  )
}
