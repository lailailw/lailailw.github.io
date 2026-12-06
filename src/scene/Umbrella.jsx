import * as THREE from 'three'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { UmbrellaWater } from './UmbrellaWater'

const R = 2.4 // canopy radius
const H = 0.9 // apex height above rim
const RIBS = 8
const SEG = (Math.PI * 2) / RIBS
const DROPLETS = 700

// Sag between ribs, stronger toward the rim. a = angle atan2(z,x), k = 0 apex..1 rim
function sagAt(a, k) {
  const local = (((a % SEG) + SEG) % SEG) / SEG
  return Math.sin(local * Math.PI) * k
}

function canopyPoint(a, k, out = new THREE.Vector3()) {
  const s = sagAt(a, k)
  const r = k * R * (1 - s * 0.06)
  return out.set(Math.cos(a) * r, H * (1 - k) - s * 0.12, Math.sin(a) * r)
}

function makeCanopy() {
  const g = new THREE.ConeGeometry(R, H, RIBS * 12, 20, true)
  g.translate(0, H / 2, 0)
  const pos = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const k = Math.hypot(v.x, v.z) / R
    canopyPoint(Math.atan2(v.z, v.x), k, v)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return g
}

// keep the front of the rim (-z, right in front of the about-shot camera) clear of run-off,
// otherwise a drop falls straight across the lens
const nearFront = (a) => Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.7

/** Procedural black umbrella: wet clearcoat canopy, ribs, beaded droplets; live impacts and run-off in UmbrellaWater. */
export function Umbrella({ visible = () => true, ...props }) {
  const group = useRef()
  const canopy = useMemo(makeCanopy, [])
  const droplets = useRef()

  const ribs = useMemo(
    () =>
      Array.from({ length: RIBS }, (_, i) => {
        const a = i * SEG
        const apex = new THREE.Vector3(0, H, 0)
        const tip = canopyPoint(a, 1)
        const mid = apex.clone().add(tip).multiplyScalar(0.5)
        const dir = tip.clone().sub(apex)
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
        return { mid, q, len: dir.length(), tip }
      }),
    [],
  )

  // The plates are transparent, so they render after opaque meshes; plate 2's depth relief would then
  // punch holes through the canopy's far rim (it tilts back into the plate). Put the umbrella in the
  // transparent pass after the plates (renderOrder -1) so it always draws on top of them.
  useLayoutEffect(() => {
    group.current.traverse((o) => {
      if (!o.isMesh || o.renderOrder >= 2) return // UmbrellaWater sets its own
      o.renderOrder = 1
      o.material.transparent = true
    })
  }, [])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (let i = 0; i < DROPLETS; i++) {
      const a = Math.random() * Math.PI * 2
      const k = 0.12 + Math.sqrt(Math.random()) * 0.88
      canopyPoint(a, k, p)
      p.y += 0.008
      const r = 0.008 + Math.random() ** 3 * 0.03
      s.set(r, r * 0.55, r)
      m.compose(p, q, s)
      droplets.current.setMatrixAt(i, m)
    }
    droplets.current.instanceMatrix.needsUpdate = true
  }, [])

  useFrame(() => {
    group.current.visible = visible()
  })

  return (
    <group ref={group} {...props}>
      <mesh geometry={canopy}>
        <meshPhysicalMaterial
          color="#030405"
          roughness={0.6}
          metalness={0}
          clearcoat={0.7}
          clearcoatRoughness={0.04}
          sheen={0.25}
          sheenColor="#2a3448"
          side={THREE.DoubleSide}
          envMapIntensity={0.45}
        />
      </mesh>
      {ribs.map((r, i) => (
        <group key={i}>
          <mesh position={r.mid} quaternion={r.q}>
            <cylinderGeometry args={[0.012, 0.012, r.len, 6]} />
            <meshStandardMaterial color="#0b0c10" roughness={0.4} metalness={0.6} />
          </mesh>
          <mesh position={r.tip}>
            <sphereGeometry args={[0.022, 8, 8]} />
            <meshStandardMaterial color="#1a1c22" roughness={0.2} metalness={0.8} />
          </mesh>
        </group>
      ))}
      {/* shaft + top ferrule */}
      <mesh position={[0, H / 2 - 0.8, 0]}>
        <cylinderGeometry args={[0.016, 0.016, H + 1.6, 8]} />
        <meshStandardMaterial color="#111216" roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[0, H + 0.1, 0]}>
        <cylinderGeometry args={[0.006, 0.02, 0.2, 8]} />
        <meshStandardMaterial color="#2a2c33" roughness={0.2} metalness={0.9} />
      </mesh>
      <instancedMesh ref={droplets} args={[null, null, DROPLETS]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshPhysicalMaterial color="#3a4458" roughness={0.02} clearcoat={1} envMapIntensity={3} />
      </instancedMesh>
      <UmbrellaWater canopyPoint={canopyPoint} ribs={RIBS} seg={SEG} valleysAvoid={nearFront} />
    </group>
  )
}
