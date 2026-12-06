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
