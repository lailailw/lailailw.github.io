import { Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Experience } from './scene/Experience'
import { Overlay } from './ui/Overlay'
import { EnterGate } from './ui/EnterGate'
import { initScroll } from './scroll'
import { ui } from './ui/store'
import { audio } from './ui/audio'
import { perf, perfKey, phoneDpr, phoneFps, subscribePerf } from './perf'

if (import.meta.env.DEV) Object.assign(window.__film || (window.__film = {}), { ui, audio })

/** Phones: render on demand at phoneFps() instead of every display refresh. */
function PhoneFrameDriver() {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    let raf
    let last = 0
    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      const fps = phoneFps()
      if (fps > 0 && t - last >= 1000 / fps - 4) {
        last = t
        invalidate()
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [invalidate])
  return null
}

// dev only: count rendered frames (window.__film.gl.info.render.frame) to measure the phone profile
function DevStats() {
  const gl = useThree((s) => s.gl)
  useEffect(() => void ((window.__film ||= {}).gl = gl), [gl])
  return null
}

export default function App() {
  useSyncExternalStore(subscribePerf, perfKey) // low-battery flips re-render the canvas settings
  const [entered, setEntered] = useState(false)

  useEffect(() => initScroll(), [])
  useEffect(() => {
    document.documentElement.classList.toggle('locked', !entered)
    if (!entered) window.scrollTo(0, 0)
  }, [entered])

  return (
    <>
      <div className="canvas-wrap">
        <Canvas
          dpr={perf.phone ? phoneDpr() : [1, 1.75]}
          frameloop={perf.phone ? 'demand' : 'always'}
          flat
          camera={{ fov: 40, near: 0.05, far: 100, position: [0, 1, 12] }}
          gl={{ antialias: false, powerPreference: perf.phone ? 'default' : 'high-performance', toneMapping: THREE.NoToneMapping }}
        >
          {perf.phone && <PhoneFrameDriver />}
          {import.meta.env.DEV && <DevStats />}
          <Suspense fallback={null}>
            <Experience />
          </Suspense>
        </Canvas>
      </div>
      <Overlay entered={entered} />
      <EnterGate entered={entered} onEnter={() => setEntered(true)} />
    </>
  )
}
