import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { PLATE8, uvToWorld } from './layout'
import { ROOM_INTERACTIVE } from './timeline'
import { director } from '../scroll'
import { ui, setUI, subscribeUI, uiVersion } from '../ui/store'
import { audio } from '../ui/audio'
import { content } from '../content'

export const now = () => performance.now() / 1000

/** Lightning envelope: a bright strike and a weaker after-flash, scaled by the strike's power. */
export function flashLevel() {
  const dt = now() - ui.flashAt
  if (dt < 0 || dt > 2) return 0
  const p = ui.flashPower ?? 1
  return (Math.exp(-dt * 9) * 1.0 + (dt > 0.16 ? Math.exp(-(dt - 0.16) * 5) * 0.6 : 0)) * p
}

// uv x positions where the sky is open from the top down to the skyline (see shot08_window.png)
const BOLT_X = [0.29, 0.49, 0.53, 0.6, 0.64, 0.95]

/** The bolt for the room's window: [x uv, seed, strength]. Only full strikes draw one. */
export function boltLevel() {
  const dt = now() - ui.flashAt
  const p = ui.flashPower ?? 1
  if (dt < 0 || dt > 0.45 || p < 0.7) return [0.5, 0, 0]
  const seed = (ui.flashAt * 7.13) % 100
  const r = (Math.sin(seed * 12.9898) * 43758.5453) % 1
  const x = BOLT_X[Math.floor(Math.abs(r) * BOLT_X.length)] // an open stretch of glass
  // strike, flicker off, re-strike, fade
  const s = dt < 0.06 ? 1 : dt < 0.1 ? 0.15 : dt < 0.16 ? 0.9 : Math.exp(-(dt - 0.16) * 14)
  return [x, seed, s]
}

const strike = (power = 1) => setUI({ flashAt: now(), flashPower: power })

let lineIndex = -1
function sayLine() {
  lineIndex = (lineIndex + 1) % content.room.lines.length
  setUI({ line: { text: content.room.lines[lineIndex], at: now() } })
}

const actions = {
  monitor: () => setUI({ panel: 'projects' }),
  lamp: () => setUI({ lamp: !ui.lamp }),
  window: () => strike(1),
  man: sayLine,
  music: () => audio.toggle(),
  contact: () => setUI({ panel: 'contact' }),
}

/** Drives AFK-room state: interactive switch, auto music, random lightning (full strikes + distant flicker). */
export function RoomDriver() {
  const nextStrike = useRef(now() + 6)
  const nextFlicker = useRef(now() + 3)
  useFrame(() => {
    const active = director.chapter === 'room' && director.local >= ROOM_INTERACTIVE
    if (active !== ui.interactive) {
      setUI({ interactive: active, ...(active ? {} : { panel: null }) })
      if (active && !audio.playing && !audio.userPaused) audio.play({ fade: 3000 })
    }
    const room = director.chapter === 'room'
    if (room && now() > nextStrike.current) {
      strike(1)
      nextStrike.current = now() + 9 + Math.random() * 12
    } else if (room && now() > nextFlicker.current && now() - ui.flashAt > 1.5) {
      strike(0.2 + Math.random() * 0.25) // distant sheet lightning, no bolt
      nextFlicker.current = now() + 3 + Math.random() * 5
    }
  })
  return null
}

/** Clickable points of interest, anchored in 3D so they ride the parallax. */
export function Hotspots() {
  useSyncExternalStore(subscribeUI, uiVersion)
  useSyncExternalStore((f) => audio.subscribe(f), () => audio.playing)
  const show = ui.interactive && !ui.afk && !ui.panel
  const labels = content.room.hotspots

  return Object.entries(PLATE8.hotspots).map(([id, [u, v, d]]) => (
    <Html key={id} position={uvToWorld(PLATE8, [u, v], d * PLATE8.depthScale + 0.1)} center zIndexRange={[5, 0]}>
      <button
        className={`hotspot ${show ? 'hotspot--on' : ''} ${id === 'lamp' && !ui.lamp ? 'hotspot--off' : ''}`}
        onClick={actions[id]}
        tabIndex={show ? 0 : -1}
        aria-label={labels[id]}
      >
        <span className="hotspot__dot" />
        <span className="hotspot__label">
          {id === 'music' ? (audio.playing ? `${labels.music} ◼` : `${labels.music} ▶`) : id === 'lamp' ? `${labels.lamp} ${ui.lamp ? 'off' : 'on'}` : labels[id]}
        </span>
      </button>
    </Html>
  ))
}

/** Clears his subtitle line after a few seconds. */
export function useLineTimeout() {
  useSyncExternalStore(subscribeUI, uiVersion)
  useEffect(() => {
    if (!ui.line) return
    const id = setTimeout(() => setUI({ line: null }), 4200)
    return () => clearTimeout(id)
  }, [ui.line])
}
