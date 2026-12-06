// Scroll progress (0..1) budget for the whole film. Chapter cuts happen under the smoke veil.
export const CUTS = [0.38, 0.6] // city | lighter | exhale

export const CITY = { travelFrom: 0.04, travelTo: 0.26 } // hero hold, then umbrella sweep, then about hold
export const IGNITE = 0.45 // lighter catches

export function chapterAt(p) {
  return p < CUTS[0] ? 'city' : p < CUTS[1] ? 'lighter' : 'exhale'
}

/** 0..1 smoke cover around each cut. */
export function veilAt(p) {
  let v = 0
  for (const c of CUTS) {
    const d = Math.abs(p - c)
    v = Math.max(v, 1 - Math.min(Math.max((d - 0.006) / 0.024, 0), 1))
  }
  return v
}
