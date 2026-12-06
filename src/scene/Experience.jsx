import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Noise, Vignette, ChromaticAberration } from '@react-three/postprocessing'
import { Vector2, MathUtils } from 'three'
import { CameraRig } from './CameraRig'
import { DepthPlate } from './DepthPlate'
import { Umbrella } from './Umbrella'
import { Rain } from './Rain'
import { Billboard } from './Billboard'
import { Flame } from './Flame'
import { Smoke } from './Smoke'
import { Veil } from './Veil'
import { director, scroll } from '../scroll'
import { IGNITE } from './timeline'
import { PLATE1, UMBRELLA, PLATE3, PLATE4, PLATE5, uvToWorld } from './layout'

const { smoothstep } = MathUtils
const inCity = () => director.chapter === 'city'
const plate1Opacity = () => (inCity() ? smoothstep(director.camZ, 1.6, 3.4) : 0)
const plate3Opacity = () => (inCity() ? smoothstep(director.t, 0.55, 0.8) : 0)

// lighter: catches at IGNITE, flickers on
const flameLevel = () => (director.chapter === 'lighter' ? smoothstep(scroll.current, IGNITE - 0.004, IGNITE + 0.012) : 0)
const plate4Exposure = () => 0.32 + flameLevel() * 0.45

// flame sits on the nozzle; lift it off the depth-displaced plate surface
const flamePos = uvToWorld(PLATE4, PLATE4.flameBaseUv, 0.95 * PLATE4.depthScale + 0.1)
const mouthPos = uvToWorld(PLATE5, PLATE5.mouthUv, 0.8 * PLATE5.depthScale + 0.2)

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
      <DepthPlate {...PLATE1} opacity={plate1Opacity} />
      <Billboard position={PLATE1.billboard.position} opacity={plate1Opacity} />
      <Umbrella position={UMBRELLA.position} />
      <DepthPlate {...PLATE3} opacity={plate3Opacity} />

      {/* chapter 2 — lighter */}
      <DepthPlate
        {...PLATE4}
        lightUv={PLATE4.flameUv}
        opacity={() => (director.chapter === 'lighter' ? 1 : 0)}
        exposure={plate4Exposure}
        light={flameLevel}
      />
      <Flame position={flamePos} height={2.3} level={flameLevel} />

      {/* chapter 3 — exhale */}
      <DepthPlate {...PLATE5} opacity={() => (director.chapter === 'exhale' ? 1 : 0)} exposure={() => 0.9} />
      <Smoke position={mouthPos} count={140} size={1.25} speed={1.3} puff={5} color="#c9d0dc" opacity={() => (director.chapter === 'exhale' ? 1 : 0)} />

      <Rain />
      <Veil />

      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.45} luminanceSmoothing={0.3} />
        <ChromaticAberration offset={new Vector2(0.0006, 0.0004)} radialModulation modulationOffset={0.4} />
        <Noise opacity={0.06} />
        <Vignette offset={0.25} darkness={0.85} />
      </EffectComposer>
    </>
  )
}
