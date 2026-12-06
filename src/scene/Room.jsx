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

/** Lightning envelope: a bright strike and a weaker after-flash. */
export function flashLevel() {
  const dt = now() - ui.flashAt
  if (dt < 0 || dt > 2) return 0
  return Math.exp(-dt * 9) * 1.0 + (dt > 0.16 ? Math.exp(-(dt - 0.16) * 5) * 0.6 : 0)
}

let lineIndex = -1
function sayLine() {
  lineIndex = (lineIndex + 1) % content.room.lines.length
  setUI({ line: { text: content.room.lines[lineIndex], at: now() } })
}

const actions = {
  monitor: () => setUI({ panel: 'projects' }),
  lamp: () => setUI({ lamp: !ui.lamp }),
  window: () => setUI({ flashAt: now() }),
  man: sayLine,
  music: () => audio.toggle(),
  contact: () => setUI({ panel: 'contact' }),
}

/** Drives AFK-room state: interactive switch, auto music, random lightning. */
export function RoomDriver() {
  const nextStrike = useRef(now() + 10)
  useFrame(() => {
    const active = director.chapter === 'room' && director.local >= ROOM_INTERACTIVE
    if (active !== ui.interactive) {
      setUI({ interactive: active, ...(active ? {} : { panel: null }) })
      if (active && !audio.playing && !audio.userPaused) audio.play({ fade: 3000 })
    }
    if (active && now() > nextStrike.current) {
      setUI({ flashAt: now() })
      nextStrike.current = now() + 14 + Math.random() * 16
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
