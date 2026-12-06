import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { Experience } from './scene/Experience'
import { Overlay } from './ui/Overlay'
import { EnterGate } from './ui/EnterGate'
import { initScroll } from './scroll'
import { ui } from './ui/store'
import { audio } from './ui/audio'

if (import.meta.env.DEV) Object.assign(window.__film || (window.__film = {}), { ui, audio })

export default function App() {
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
          dpr={[1, 1.75]}
          flat
          camera={{ fov: 40, near: 0.05, far: 100, position: [0, 1, 12] }}
          gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.NoToneMapping }}
        >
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
