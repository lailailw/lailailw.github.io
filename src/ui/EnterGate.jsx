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
        className="gate__enter"
        disabled={!ready}
        onClick={() => {
          audio.play()
          onEnter()
        }}
      >
        {ready ? 'Enter — sound on' : `Loading ${Math.round(progress)}%`}
      </button>
      <p className="gate__hint">best with headphones · scroll to move</p>
    </div>
  )
}
