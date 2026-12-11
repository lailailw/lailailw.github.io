import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Noise, Vignette, ChromaticAberration } from '@react-three/postprocessing'
import { Vector2, MathUtils } from 'three'
import { CameraRig } from './CameraRig'
import { DepthPlate } from './DepthPlate'
import { Umbrella } from './Umbrella'
import { Rain } from './Rain'
import { Flame } from './Flame'
import { Smoke } from './Smoke'
import { Veil } from './Veil'
import { Monitor } from './Monitor'
import { BillboardClock } from './BillboardClock'
import { RoomDriver, Hotspots, flashLevel, boltLevel } from './Room'
import { director } from '../scroll'
import { ui } from '../ui/store'
import { content } from '../content'
import { IGNITE } from './timeline'
import { perf } from '../perf'
import { PLATE1, PLATE2, UMBRELLA, PLATE3, PLATE4, PLATE5, PLATE6, PLATE7, PLATE8, PLATE9, uvToWorld, screenQuad } from './layout'

const { smoothstep } = MathUtils
const inCity = () => director.chapter === 'city'
// camera z drives the city dissolves: panel 1 → panel 2 (overhead) → black inside the canopy → panel 3
const plate1Opacity = () => (inCity() ? smoothstep(director.camZ, 1.8, 4.2) : 0)
const plate2Opacity = () => (inCity() ? (1 - smoothstep(director.camZ, 1.8, 4.2)) * smoothstep(director.camZ, -7.8, -6.2) : 0)
const plate3Opacity = () => (inCity() ? 1 - smoothstep(director.camZ, -9.6, -8.4) : 0)
// hide the umbrella once the camera is under the brim (its drips would fall across the lens)
const umbrellaVisible = () => inCity() && director.camZ > -10.1 && director.camZ < 3.4

// lighter: catches at IGNITE (lighter-local), flickers on
const flameLevel = () => (director.chapter === 'lighter' ? smoothstep(director.local, IGNITE - 0.02, IGNITE + 0.06) : 0)
const plate4Exposure = () => 0.32 + flameLevel() * 0.45

// flame sits on the nozzle; lift it off the depth-displaced plate surface
const flamePos = uvToWorld(PLATE4, PLATE4.flameBaseUv, 0.95 * PLATE4.depthScale + 0.1)
const mouthPos = uvToWorld(PLATE5, PLATE5.mouthUv, 0.76 * PLATE5.depthScale) // depth map value at the lips

// desk: monitor types the project in view
const isDesk = () => director.chapter === 'desk'
// he's drinking: a few slow, small swallows after the scene opens, then still. Restarts each visit.
const GULPS = [1.2, 3.6, 7.5] // seconds after the desk scene appears
const GULP_T = 1.7 // each swallow: the throat lifts slightly, then settles
let deskSince = null
const swallowLevel = () => {
  if (!isDesk()) {
    deskSince = null
    return 0
  }
  const now = performance.now() / 1000
  if (deskSince === null) deskSince = now
  const t = now - deskSince
  for (const g of GULPS) {
    const x = (t - g) / GULP_T
    if (x >= 0 && x < 1) return Math.sin(x * Math.PI) ** 2 * 0.45 // eased in and out, low-key
  }
  return 0
}
const deskProjects = content.projects.filter((pr) => pr.ch === 'desk')
const deskProject = () => {
  const list = deskProjects
  let i = 0
  for (let k = 0; k < list.length; k++) if (director.local >= list[k].from - 0.02) i = k
  return list[i]
}
const deskScreen = () => {
  const pr = deskProject()
  return { key: pr.name, title: `~/projects/${pr.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, lines: pr.code }
}

// room: lamp toggles, lightning flashes, idle terminal
const isRoom = () => director.chapter === 'room'
const lampTarget = { v: 1 }
const lampLevel = () => {
  lampTarget.v += ((ui.lamp ? 1 : 0) - lampTarget.v) * 0.12
  return lampTarget.v * (0.92 + Math.sin(performance.now() * 0.0021) * 0.03)
}
const roomScreen = () => ({
  key: 'afk',
  title: '~ zsh — afk',
  lines: ['$ git commit -m "one more fix"', '$ npm run build', '✓ built in 0.3s', '$ sleep', 'zsh: command not found: sleep', '$ _'],
})

export function Experience() {
  return (
    <>
      <color attach="background" args={['#030406']} />
      <CameraRig />

      {/* local env for wet reflections (no network HDR) */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={1.2} color="#a9bddc" position={[0, 6, -4]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} />
        <Lightformer intensity={2.0} color="#ffffff" position={[-5, 2, 2]} rotation-y={Math.PI / 2} scale={[2, 6, 1]} />
        <Lightformer intensity={0.8} color="#6c86b8" position={[6, 1, -2]} rotation-y={-Math.PI / 2} scale={[3, 3, 1]} />
        <Lightformer form="ring" intensity={3} color="#ffd9a8" position={[3, 3, 4]} scale={0.6} />
      </Environment>

      <ambientLight intensity={0.04} />
      <spotLight position={[2, 6, 1]} angle={0.5} penumbra={0.8} intensity={30} color="#c8d6ff" />
      <pointLight position={[-3, 1, -6]} intensity={6} color="#4a6aa8" />

      {/* chapter 1 — city */}
      <DepthPlate {...PLATE1} opacity={plate1Opacity} ripple={() => director.rain} />
      <BillboardClock {...screenQuad({ ...PLATE1, screen: PLATE1.billboard })} opacity={plate1Opacity} />
      <DepthPlate {...PLATE2} opacity={plate2Opacity} />
      <Umbrella position={UMBRELLA.position} rotation={UMBRELLA.rotation} visible={umbrellaVisible} />
      <DepthPlate {...PLATE3} opacity={plate3Opacity} />

      {/* contact outro (Contact opens it from anywhere) */}
      <DepthPlate {...PLATE9} opacity={() => (director.contact ? 1 : 0)} exposure={() => 1.05} />

      {/* chapter 2 — lighter */}
      <DepthPlate
        {...PLATE4}
        lightUv={PLATE4.flameUv}
        lightMask={PLATE4.flameMask}
        maskPainted
        opacity={() => (director.chapter === 'lighter' ? 1 : 0)}
        exposure={plate4Exposure}
        light={flameLevel}
      />
      <Flame position={flamePos} height={3.1} level={flameLevel} />

      {/* chapter 3 — exhale */}
      <DepthPlate {...PLATE5} opacity={() => (director.chapter === 'exhale' ? 1 : 0)} exposure={() => 0.9} />
      <Smoke position={mouthPos} opacity={() => (director.chapter === 'exhale' ? 1 : 0)} />

      {/* chapter 4 — desk / projects */}
      <DepthPlate
        {...PLATE6}
        opacity={() => (isDesk() ? 1 : 0)}
        exposure={() => 0.95}
        swallow={swallowLevel}
        swallowUv={PLATE6.throatUv}
        swallowR={PLATE6.throatR}
      />
      <Monitor {...screenQuad(PLATE6)} getScreen={deskScreen} opacity={() => (isDesk() ? 1 : 0)} />

      {/* chapter 5 — still life / projects 03-04 */}
      <DepthPlate {...PLATE7} opacity={() => (director.chapter === 'still' ? 1 : 0)} exposure={() => 1.0} />

      {/* chapter 6 — AFK room */}
      <DepthPlate
        {...PLATE8}
        lightUv={PLATE8.lampUv}
        lightMask={PLATE8.lampMask}
        lightUv2={PLATE8.lamp2Uv}
        lightMask2={PLATE8.lamp2Mask}
        lightColor="#ffcf96"
        maskPainted={() => (1 - lampTarget.v) * 0.85}
        opacity={() => (isRoom() ? 1 : 0)}
        exposure={() => 0.55 + lampLevel() * 0.4}
        light={() => lampLevel() * 0.8}
        flash={flashLevel}
        bolt={boltLevel}
        windowMask="/plates/shot08_window.png"
      />
      <Monitor {...screenQuad(PLATE8)} getScreen={roomScreen} opacity={() => (isRoom() ? 1 : 0)} />
      <Hotspots />
      <RoomDriver />

      {/* phones: a lighter shower, drawn a touch brighter so it still reads */}
      <Rain {...(perf.phone ? { count: perf.lowBattery ? 2000 : 3500, intensity: 0.45 } : {})} />
      <Veil />

      {perf.phone ? (
        // phones: shallower bloom (none on low battery), no chromatic aberration
        perf.lowBattery ? (
          <EffectComposer multisampling={0}>
            <Noise opacity={0.06} />
            <Vignette offset={0.25} darkness={0.85} />
          </EffectComposer>
        ) : (
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur levels={4} intensity={0.8} luminanceThreshold={0.45} luminanceSmoothing={0.3} />
            <Noise opacity={0.06} />
            <Vignette offset={0.25} darkness={0.85} />
          </EffectComposer>
        )
      ) : (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.45} luminanceSmoothing={0.3} />
          <ChromaticAberration offset={new Vector2(0.0006, 0.0004)} radialModulation modulationOffset={0.4} />
          <Noise opacity={0.06} />
          <Vignette offset={0.25} darkness={0.85} />
        </EffectComposer>
      )}
    </>
  )
}
