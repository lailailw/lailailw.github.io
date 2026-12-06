// World layout. A plate is (size * imageAspect) wide and size tall; image coord (u,v) maps to
// x = cx + (u - 0.5) * size * imageAspect, y = cy + (0.5 - v) * size.
// Coordinates below were measured on the square placeholder crops: re-measure
// uv points when hi-res plates with a different framing arrive.
// Each chapter lives at its own x offset so scenes never overlap; the smoke veil hides the cut.

export const uvToWorld = (plate, [u, v], lift = 0) => [
  plate.position[0] + (u - 0.5) * plate.size,
  plate.position[1] + (0.5 - v) * plate.size,
  plate.position[2] + lift,
]

// ---------- chapter 1: city → umbrella → about ----------
export const PLATE1 = {
  src: '/plates/shot01.jpg',
  depth: '/plates/shot01_depth.png',
  size: 16,
  depthScale: 2,
  position: [0, 0, 0],
  billboard: { position: [6.18, 3.68, 0.35] }, // billboard spans u 0.818-0.955, v 0.13-0.41
}

export const UMBRELLA = {
  position: [0.29, -0.3, -3], // rim height = y; apex = y + height
  radius: 2.4,
  height: 0.9,
}

export const PLATE3 = {
  src: '/plates/shot03.jpg', // Cyber-Noir panel 3 (face-on under umbrella)
  depth: '/plates/shot03_depth.png',
  size: 22,
  depthScale: 3,
  position: [-2.26, -0.4, -18], // puts his face left of frame, city bokeh right for text
  focus: [0.29, -0.6, -18],
}

// ---------- chapter 2: lighter ----------
export const PLATE4 = {
  src: '/plates/shot04.jpg',
  depth: '/plates/shot04_depth.png',
  size: 16,
  depthScale: 2,
  position: [100, 0, 0],
  flameUv: [0.68, 0.415], // centre of the painted flame (masked out; live flame replaces it)
  flameBaseUv: [0.677, 0.5], // lighter nozzle
}

// ---------- chapter 3: exhale ----------
export const PLATE5 = {
  src: '/plates/shot05.jpg',
  depth: '/plates/shot05_depth.png',
  size: 16,
  depthScale: 2.5,
  position: [200, 0, 0],
  mouthUv: [0.4, 0.36],
}

// ---------- chapter 4: desk / projects ----------
export const PLATE6 = {
  src: '/plates/shot06.jpg',
  depth: '/plates/shot06_depth.png',
  size: 16,
  depthScale: 2,
  edge: 0.02, // monitor touches the right edge of the placeholder crop
  position: [300, 0, 0],
  screen: { uv: [0.826, 0.247, 0.995, 0.458], depth: 0.3 }, // u0 v0 u1 v1, flat depth stamped in the depth map
  lampUv: [0.635, 0.31],
}

// ---------- chapter 5: AFK room ----------
export const PLATE8 = {
  src: '/plates/shot08.jpg',
  depth: '/plates/shot08_depth.png',
  size: 16,
  depthScale: 2,
  position: [400, 0, 0],
  screen: { uv: [0.874, 0.274, 0.984, 0.386], depth: 0.3 },
  lampUv: [0.79, 0.235],
  // hotspot anchors: [u, v, depth 0..1]
  hotspots: {
    monitor: [0.93, 0.33, 0.3],
    lamp: [0.8, 0.27, 0.35],
    window: [0.56, 0.3, 0.05],
    man: [0.33, 0.31, 0.55],
    music: [0.17, 0.36, 0.5],
    contact: [0.72, 0.42, 0.35],
  },
}

/** world rect for a uv box on a plate (lift = depth * depthScale + 0.04) */
export function screenRect(plate) {
  const [u0, v0, u1, v1] = plate.screen.uv
  const c = uvToWorld(plate, [(u0 + u1) / 2, (v0 + v1) / 2], plate.screen.depth * plate.depthScale + 0.04)
  return { position: c, width: (u1 - u0) * plate.size, height: (v1 - v0) * plate.size }
}
