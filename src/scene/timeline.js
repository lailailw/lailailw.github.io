// Scroll progress (0..1) budget for the whole film. Each chapter owns a slice;
// content windows are written chapter-local (0..1) and mapped here.
// Chapter cuts happen under the smoke veil.
export const CHAPTERS = [
  { id: 'city', from: 0, to: 0.27 }, //    shots 01-03: hero, umbrella, about
  { id: 'lighter', from: 0.27, to: 0.42 }, // shot 04: flame → experience 01
  { id: 'exhale', from: 0.42, to: 0.64 }, //  shot 05: smoke → experience 02-04, résumé
  { id: 'desk', from: 0.64, to: 0.85 }, //    shot 06: monitor → projects
  { id: 'room', from: 0.85, to: 1 }, //       shot 08: AFK space (interactive)
]
const byId = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]))
export const CUTS = CHAPTERS.slice(1).map((c) => c.from)

// chapter-local beats
export const CITY = { travelFrom: 0.105, travelTo: 0.684 } // hero hold → umbrella sweep → about hold
export const IGNITE = 0.318 // lighter catches (lighter-local)
export const ROOM_INTERACTIVE = 0.32 // room-local: hotspots + music switch on

/** chapter-local → global progress */
export const g = (id, local) => {
  const c = byId[id]
  return c.from + (c.to - c.from) * local
}

export function chapterAt(p) {
  for (const c of CHAPTERS) if (p < c.to) return c
  return CHAPTERS[CHAPTERS.length - 1]
}

export const localIn = (c, p) => Math.min(Math.max((p - c.from) / (c.to - c.from), 0), 1)

/** 0..1 smoke cover around each cut. */
export function veilAt(p) {
  let v = 0
  for (const c of CUTS) {
    const d = Math.abs(p - c)
    v = Math.max(v, 1 - Math.min(Math.max((d - 0.006) / 0.024, 0), 1))
  }
  return v
}
