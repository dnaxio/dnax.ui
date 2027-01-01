// globe — logique pure de `<q-globe>` : globe **orthographique** (projection + découpe à
// l'horizon), carte plate (equirectangular, naturalEarth, equalEarth, mercator),
// graticule, marqueurs et cadrage.
//
// Pur (aucun DOM) → testable hors navigateur, et rendu **SSR** possible (des `<path>`).
//
//   <q-globe :data="world" object="countries" :values="values" />
//   <q-globe :data="world" object="countries" view="flat" flat-projection="naturalEarth" />
import {
  geometryPath,
  aspectRatioValue,
  type ChoroplethFeature,
  type ChoroplethGeometry,
} from "./choropleth"

const DEG = Math.PI / 180
export const RAD = 180 / Math.PI

/** Vue : globe (sphère) ou carte plate */
export type GlobeView = "globe" | "flat"

/** Projection de la vue plate */
export type GlobeFlatProjection = "equirectangular" | "naturalEarth" | "equalEarth" | "mercator"

export const GLOBE_FLAT_PROJECTIONS: readonly GlobeFlatProjection[] = [
  "equirectangular",
  "naturalEarth",
  "equalEarth",
  "mercator",
]

/** Centre de la vue en degrés : `[longitude, latitude]` */
export type GlobeCenter = readonly [number, number]

export const GLOBE_DEFAULT_CENTER: GlobeCenter = [-10, -25]

/** Latitude maximale de Mercator (au-delà, y diverge) */
const MERCATOR_MAX_LAT = 85.05112878

/** Longitude ramenée dans [-180, 180) */
export function normalizeLon(lon: number): number {
  if (!Number.isFinite(lon)) return 0
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180
  return wrapped === 180 ? -180 : wrapped
}

/** Latitude bornée à [-90, 90] */
export function clampLat(lat: number): number {
  if (!Number.isFinite(lat)) return 0
  return Math.max(-90, Math.min(90, lat))
}

// — Projection orthographique ---------------------------------------------------

export interface GlobeVector {
  /** Abscisse (droite), sur la sphère unité */
  x: number
  /** Ordonnée (haut) */
  y: number
  /** Profondeur : ≥ 0 = face visible */
  z: number
}

/**
 * Position d'un point (lon, lat) dans le repère de la vue (sphère unité) :
 * `x` vers la droite, `y` vers le haut, `z` vers l'observateur.
 * `center` = le point `[lon, lat]` placé au milieu du disque.
 */
export function globeVector(lon: number, lat: number, center: GlobeCenter): GlobeVector {
  const l = (lon - center[0]) * DEG
  const p = clampLat(lat) * DEG
  const p0 = clampLat(center[1]) * DEG
  const cosP = Math.cos(p)
  const sinP = Math.sin(p)
  const cosP0 = Math.cos(p0)
  const sinP0 = Math.sin(p0)
  return {
    x: cosP * Math.sin(l),
    y: cosP0 * sinP - sinP0 * cosP * Math.cos(l),
    z: sinP0 * sinP + cosP0 * cosP * Math.cos(l),
  }
}

/** Point visible sur la face avant ? (`z ≥ 0`) */
export function isVisible(v: GlobeVector): boolean {
  return v.z >= 0
}

/** Cadre du globe dans le viewBox : rayon = `size` × côté court / 2, centré (+ décalage). */
export interface GlobeFrame {
  width: number
  height: number
  /** Rayon du disque (unités du viewBox) */
  radius: number
  /** Centre du disque */
  cx: number
  cy: number
}

export function globeFrame(
  width: number,
  height: number,
  options: { size?: number; offset?: readonly [number, number] } = {},
): GlobeFrame {
  const w = Math.max(1, width)
  const h = Math.max(1, height)
  const size = typeof options.size === "number" && options.size > 0 ? Math.min(2, options.size) : 0.9
  const radius = (Math.min(w, h) * size) / 2
  const offset = options.offset ?? [0, 0]
  return {
    width: w,
    height: h,
    radius,
    cx: w / 2 + (Number.isFinite(offset[0]) ? offset[0] : 0) * w,
    cy: h / 2 + (Number.isFinite(offset[1]) ? offset[1] : 0) * h,
  }
}

/** Point du globe (unité sphère) → coordonnées du cadre (`y` vers le bas, comme en SVG) */
export function globeToFrame(v: GlobeVector, frame: Pick<GlobeFrame, "radius" | "cx" | "cy">): [number, number] {
  return [frame.cx + v.x * frame.radius, frame.cy - v.y * frame.radius]
}

/** Projette un `[lon, lat]` sur le globe ; `visible: false` = face cachée. */
export function globeProject(
  lon: number,
  lat: number,
  center: GlobeCenter,
  frame: Pick<GlobeFrame, "radius" | "cx" | "cy">,
): { x: number; y: number; visible: boolean } {
  const v = globeVector(lon, lat, center)
  const [x, y] = globeToFrame(v, frame)
  return { x, y, visible: v.z >= 0 }
}

// — Découpe à l'horizon --------------------------------------------------------

/** Arc maximal (en degrés) avant de subdiviser un segment le long du grand cercle. */
export const GLOBE_MAX_ARC = 4

/** Distance angulaire (degrés) entre deux vecteurs unitaires. */
export function angularDistance(a: GlobeVector, b: GlobeVector): number {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z))
  return Math.acos(dot) * RAD
}

/** Point de l'arc a→b à la fraction `t` (interpolation linéaire normalisée). */
function arcPoint(a: GlobeVector, b: GlobeVector, t: number): GlobeVector {
  const x = a.x + (b.x - a.x) * t
  const y = a.y + (b.y - a.y) * t
  const z = a.z + (b.z - a.z) * t
  const len = Math.hypot(x, y, z) || 1
  return { x: x / len, y: y / len, z: z / len }
}

/** Point de l'horizon (z = 0) entre `a` (visible) et `b` (caché), par dichotomie. */
export function horizonCrossing(a: GlobeVector, b: GlobeVector): GlobeVector {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2
    if (arcPoint(a, b, mid).z >= 0) lo = mid
    else hi = mid
  }
  const p = arcPoint(a, b, lo)
  const len = Math.hypot(p.x, p.y) || 1
  // point de l'horizon : ramené sur le cercle unité, z = 0
  return { x: p.x / len, y: p.y / len, z: 0 }
}

/** Subdivise les segments trop longs (arcs > `maxArc` degrés) pour ne pas rater l'horizon. */
export function resampleArc(
  points: readonly GlobeVector[],
  closed: boolean,
  maxArc = GLOBE_MAX_ARC,
): GlobeVector[] {
  if (points.length < 2) return [...points]
  const out: GlobeVector[] = []
  const segments = closed ? points.length : points.length - 1
  for (let i = 0; i < segments; i++) {
    const a = points[i]!
    const b = points[(i + 1) % points.length]!
    out.push(a)
    const distance = angularDistance(a, b)
    if (distance > maxArc) {
      const steps = Math.ceil(distance / maxArc)
      for (let s = 1; s < steps; s++) out.push(arcPoint(a, b, s / steps))
    }
  }
  if (!closed) out.push(points[points.length - 1]!)
  return out
}

/** Un morceau visible d'un anneau ou d'une ligne, en coordonnées du cadre (`y` vers le bas). */
export interface GlobeRun {
  points: [number, number][]
  /** Le morceau commence et finit sur l'horizon (à refermer par un arc de limbe) */
  clipped: boolean
  /** Angles (radians, repère sphère) des extrémités sur l'horizon — pour l'arc de fermeture */
  startAngle?: number
  endAngle?: number
}

function toFrame(v: GlobeVector, frame: Pick<GlobeFrame, "radius" | "cx" | "cy">): [number, number] {
  return [frame.cx + v.x * frame.radius, frame.cy - v.y * frame.radius]
}

/**
 * Découpe une suite de vecteurs (anneau fermé ou ligne ouverte) à l'horizon `z ≥ 0` :
 * renvoie les morceaux visibles, avec les angles des points de franchissement (qui
 * servent à refermer le long du limbe).
 */
export function clipVectorsToHorizon(
  vecs: readonly GlobeVector[],
  frame: Pick<GlobeFrame, "radius" | "cx" | "cy">,
  closed: boolean,
  maxArc = GLOBE_MAX_ARC,
): GlobeRun[] {
  if (vecs.length === 0) return []
  const points = resampleArc(vecs, closed, maxArc)
  const visible = points.map(isVisible)
  if (!visible.some(Boolean)) return []
  if (visible.every(Boolean)) {
    return [{ points: points.map((v) => toFrame(v, frame)), clipped: false }]
  }

  const runs: GlobeVector[][] = []
  let current: GlobeVector[] = []
  const flush = () => {
    if (current.length >= 2) runs.push(current)
    current = []
  }

  const segments = closed ? points.length : points.length - 1
  for (let i = 0; i < segments; i++) {
    const a = points[i]!
    const b = points[(i + 1) % points.length]!
    const va = isVisible(a)
    const vb = isVisible(b)
    if (va && vb) {
      if (current.length === 0) current.push(a)
      current.push(b)
    } else if (va && !vb) {
      if (current.length === 0) current.push(a)
      current.push(horizonCrossing(a, b))
      flush()
    } else if (!va && vb) {
      flush()
      current = [horizonCrossing(a, b), b]
    }
  }
  flush()

  // Anneau : un morceau peut être coupé entre la fin et le début de la liste → on recolle
  // (le premier point du morceau de tête est déjà la fin du morceau de queue).
  if (closed && runs.length >= 2 && visible[0] && visible[points.length - 1]) {
    const head = runs.shift()!
    const tail = runs[runs.length - 1]!
    tail.push(...head.slice(1))
  }

  return runs.map((run) => {
    const out: GlobeRun = { points: run.map((v) => toFrame(v, frame)), clipped: false }
    const first = run[0]!
    const last = run[run.length - 1]!
    if (Math.abs(first.z) < 1e-9 && Math.abs(last.z) < 1e-9) {
      out.clipped = true
      out.startAngle = Math.atan2(first.y, first.x)
      out.endAngle = Math.atan2(last.y, last.x)
    }
    return out
  })
}

/** Chemin SVG d'un morceau de ligne (graticule) — sans fermeture */
function openRunPath(run: GlobeRun): string {
  let d = ""
  for (let i = 0; i < run.points.length; i++) {
    const [x, y] = run.points[i]!
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    d += `${i === 0 ? "M" : "L"}${round2(x)} ${round2(y)}`
  }
  return d
}

const round2 = (n: number): number => Math.round(n * 100) / 100

/** Arc de limbe de `atan2` start → end, en direction du plus court chemin. */
function limbArc(
  from: { angle: number; point: [number, number] },
  to: { angle: number; point: [number, number] },
  radius: number,
): string {
  let delta = to.angle - from.angle
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  // SVG : sweep=1 tourne dans le sens des aigus à l'écran ; notre angle croît à l'inverse (y haut)
  const sweep = delta < 0 ? 1 : 0
  const large = Math.abs(delta) > Math.PI ? 1 : 0
  return `A${round2(radius)} ${round2(radius)} 0 ${large} ${sweep} ${round2(to.point[0])} ${round2(to.point[1])}`
}

/**
 * Chemin SVG d'une géométrie sur le globe, découpée à l'horizon. Un morceau visible
 * qui touche l'horizon est refermé par un arc de limbe (rayon du globe).
 */
export function globeGeometryPath(
  geometry: ChoroplethGeometry | null | undefined,
  center: GlobeCenter,
  frame: Pick<GlobeFrame, "radius" | "cx" | "cy">,
  maxArc = GLOBE_MAX_ARC,
): string {
  if (!geometry) return ""
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates as number[][][]]
      : (geometry.coordinates as number[][][][])
  let d = ""
  for (const rings of polygons) {
    if (!Array.isArray(rings)) continue
    for (const ring of rings) {
      if (!Array.isArray(ring) || ring.length < 3) continue
      const vecs: GlobeVector[] = ring.map((p) => globeVector(p[0]!, p[1]!, center))
      const runs = clipVectorsToHorizon(vecs, frame, true, maxArc)
      for (const run of runs) {
        if (run.points.length < 2) continue
        let chunk = ""
        for (let i = 0; i < run.points.length; i++) {
          const [x, y] = run.points[i]!
          chunk += `${i === 0 ? "M" : "L"}${round2(x)} ${round2(y)}`
        }
        if (run.clipped && run.startAngle !== undefined && run.endAngle !== undefined) {
          const last = run.points[run.points.length - 1]!
          const first = run.points[0]!
          chunk += limbArc(
            { angle: run.endAngle, point: last },
            { angle: run.startAngle, point: first },
            frame.radius,
          )
        }
        d += `${chunk}Z`
      }
    }
  }
  return d
}

/** Boîte `[minX, minY, maxX, maxY]` des morceaux visibles d'une géométrie sur le globe */
export function globeGeometryBox(
  geometry: ChoroplethGeometry | null | undefined,
  center: GlobeCenter,
  frame: Pick<GlobeFrame, "radius" | "cx" | "cy">,
  maxArc = GLOBE_MAX_ARC,
): [number, number, number, number] | null {
  if (!geometry) return null
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates as number[][][]]
      : (geometry.coordinates as number[][][][])
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  let any = false
  for (const rings of polygons) {
    if (!Array.isArray(rings)) continue
    for (const ring of rings) {
      if (!Array.isArray(ring) || ring.length < 3) continue
      const vecs: GlobeVector[] = ring.map((p) => globeVector(p[0]!, p[1]!, center))
      for (const run of clipVectorsToHorizon(vecs, frame, true, maxArc)) {
        for (const [x, y] of run.points) {
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue
          any = true
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }
  }
  return any ? [minX, minY, maxX, maxY] : null
}

// — Projections de la vue plate ------------------------------------------------

function radians(value: number): number {
  return value * DEG
}

/** Coordonnées brutes (radians) d'un point dans une projection plate. */
export function flatRaw(lon: number, lat: number, projection: GlobeFlatProjection): [number, number] {
  // Bord de la carte à ±180° : `normalizeLon` ramènerait 180 à -180 (boucle du globe) —
  // sur la carte plate on borne, sinon le bord droit du monde disparaît.
  const lambda = radians(Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : 0)))
  // Mercator diverge aux pôles (borné à ±85.05°) ; les autres projection vont à ±90°
  const maxLat = projection === "mercator" ? MERCATOR_MAX_LAT : 90
  const phi = radians(Math.max(-maxLat, Math.min(maxLat, clampLat(lat))))
  switch (projection) {
    case "mercator":
      return [lambda, Math.log(Math.tan(Math.PI / 4 + phi / 2))]
    case "naturalEarth": {
      const phi2 = phi * phi
      const phi4 = phi2 * phi2
      return [
        lambda * (0.8707 - 0.131979 * phi2 + phi4 * (-0.013791 + phi4 * (0.003971 * phi2 - 0.001529 * phi4))),
        phi * (1.007226 + phi2 * (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4))),
      ]
    }
    case "equalEarth": {
      const A1 = 1.340264
      const A2 = -0.081106
      const A3 = 0.000893
      const A4 = 0.003796
      const M = Math.sqrt(3) / 2
      const theta = Math.asin(M * Math.sin(phi))
      const theta2 = theta * theta
      const theta6 = theta2 * theta2 * theta2
      return [
        (lambda * Math.cos(theta)) / (M * (A1 + 3 * A2 * theta2 + theta6 * (7 * A3 + 9 * A4 * theta2))),
        theta * (A1 + A2 * theta2 + theta6 * (A3 + A4 * theta2)),
      ]
    }
    default:
      return [lambda, phi]
  }
}

export interface GlobeFlatFit {
  /** Pixels (unités du viewBox) par radian */
  scale: number
  /** Translation `[x, y]` */
  tx: number
  ty: number
  /** Emprise brute de la projection (radians) */
  bounds: { minX: number; maxX: number; minY: number; maxY: number }
}

/** Emprise brute de la carte du monde dans une projection (échantillonnage de l'outline). */
export function flatBounds(projection: GlobeFlatProjection): {
  minX: number
  maxX: number
  minY: number
  maxY: number
} {
  const maxLat = projection === "mercator" ? MERCATOR_MAX_LAT : 90
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  const lats = [-maxLat, -maxLat / 2, 0, maxLat / 2, maxLat]
  // indices entiers : `lon += 5` accumule des flottants et ratait le bord à 180°
  for (let i = 0; i <= 72; i++) {
    const lon = -180 + i * 5
    for (const lat of lats) {
      const [x, y] = flatRaw(lon, lat, projection)
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
  }
  return { minX, maxX, minY, maxY }
}

/** Cadrage de la carte plate : l'emprise du monde remplit le cadre (moins `margin`). */
export function flatFit(
  width: number,
  height: number,
  projection: GlobeFlatProjection,
  margin = 0,
): GlobeFlatFit {
  const w = Math.max(1, width)
  const h = Math.max(1, height)
  const bounds = flatBounds(projection)
  const spanX = Math.max(1e-9, bounds.maxX - bounds.minX)
  const spanY = Math.max(1e-9, bounds.maxY - bounds.minY)
  const m = Math.max(0, Number.isFinite(margin) ? margin : 0)
  const scale = Math.min((w - 2 * m) / spanX, (h - 2 * m) / spanY)
  const tx = (w - spanX * scale) / 2 - bounds.minX * scale
  const ty = (h - spanY * scale) / 2 + bounds.maxY * scale
  return { scale, tx, ty, bounds }
}

/** Point écran d'un `[lon, lat]` dans la vue plate. */
export function flatProject(
  lon: number,
  lat: number,
  projection: GlobeFlatProjection,
  fit: GlobeFlatFit,
): [number, number] {
  const [x, y] = flatRaw(lon, lat, projection)
  return [x * fit.scale + fit.tx, fit.ty - y * fit.scale]
}

/** Chemin SVG d'une géométrie dans la vue plate. */
export function flatGeometryPath(
  geometry: ChoroplethGeometry | null | undefined,
  projection: GlobeFlatProjection,
  fit: GlobeFlatFit,
): string {
  return geometryPath(geometry, (lon, lat) => flatProject(lon, lat, projection, fit))
}

// — Graticule ------------------------------------------------------------------

/**
 * Graticule (méridiens et parallèles) en `[lon, lat]` : des lignes ouvertes à projeter.
 * `step` = `[pas longitude, pas latitude]` en degrés (défaut `[10, 10]`).
 */
export function graticuleLines(step: readonly [number, number] = [10, 10]): [number, number][][] {
  const stepLon = step[0] > 0 ? step[0] : 10
  const stepLat = step[1] > 0 ? step[1] : 10
  const lines: [number, number][][] = []
  for (let lon = -180; lon < 180; lon += stepLon) {
    const line: [number, number][] = []
    for (let lat = -85; lat <= 85; lat += 2) line.push([lon, lat])
    lines.push(line)
  }
  for (let lat = -90 + stepLat; lat < 90; lat += stepLat) {
    if (Math.abs(lat) > 85) continue
    const line: [number, number][] = []
    for (let lon = -180; lon <= 180; lon += 2) line.push([lon, lat])
    lines.push(line)
  }
  return lines
}

/** Chemins SVG du graticule sur le globe (découpé à l'horizon). */
export function globeGraticulePaths(
  center: GlobeCenter,
  frame: Pick<GlobeFrame, "radius" | "cx" | "cy">,
  step: readonly [number, number] = [10, 10],
): string[] {
  const out: string[] = []
  for (const line of graticuleLines(step)) {
    const vecs = line.map(([lon, lat]) => globeVector(lon, lat, center))
    for (const run of clipVectorsToHorizon(vecs, frame, false)) {
      const d = openRunPath(run)
      if (d) out.push(d)
    }
  }
  return out
}

/** Chemins SVG du graticule dans la vue plate. */
export function flatGraticulePaths(
  projection: GlobeFlatProjection,
  fit: GlobeFlatFit,
  step: readonly [number, number] = [10, 10],
): string[] {
  const out: string[] = []
  for (const line of graticuleLines(step)) {
    let d = ""
    for (let i = 0; i < line.length; i++) {
      const point = line[i]!
      const [x, y] = flatProject(point[0], point[1], projection, fit)
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue
      d += `${d ? "L" : "M"}${round2(x)} ${round2(y)}`
    }
    if (d) out.push(d)
  }
  return out
}

// — Marqueurs ------------------------------------------------------------------

/** Projette un marqueur `[lon, lat]` ; `visible: false` = face cachée du globe. */
export function globeMarkerPosition(
  lon: number,
  lat: number,
  center: GlobeCenter,
  frame: Pick<GlobeFrame, "radius" | "cx" | "cy">,
): { x: number; y: number; visible: boolean } {
  return globeProject(lon, lat, center, frame)
}

// — Zoom / cadrage -------------------------------------------------------------

/** Zoome autour du centre du cadre : nouvelle échelle et décalage. */
export function zoomAroundCenter(
  zoom: number,
  factor: number,
  min = 1,
  max = 8,
): number {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1
  const f = Number.isFinite(factor) && factor > 0 ? factor : 1
  const lo = Math.max(0.1, min)
  return Math.min(Math.max(z * f, lo), Math.max(lo, max))
}

/** Transform SVG du groupe caméra : zoom autour du centre du cadre + déplacement. */
export function cameraTransform(
  zoom: number,
  pan: readonly [number, number],
  cx: number,
  cy: number,
): string {
  const k = Number.isFinite(zoom) && zoom > 0 ? zoom : 1
  const px = Number.isFinite(pan[0]) ? pan[0] : 0
  const py = Number.isFinite(pan[1]) ? pan[1] : 0
  return `translate(${round2(cx + px)} ${round2(cy + py)}) scale(${round2(k)}) translate(${round2(-cx)} ${round2(-cy)})`
}

/** Rotation appliquée à un glisser : delta de centre `[lon, lat]` pour un déplacement écran. */
export function dragRotation(
  center: GlobeCenter,
  dx: number,
  dy: number,
  radius: number,
): [number, number] {
  const r = Math.max(1, radius)
  const degPerPx = RAD / r
  const lon = normalizeLon(center[0] - dx * degPerPx)
  const lat = clampLat(center[1] + dy * degPerPx)
  return [lon, lat]
}

// — Réexport utilitaire --------------------------------------------------------

/** Rapport d'aspect (partagé avec `QChoropleth`) */
export { aspectRatioValue }
export type { ChoroplethFeature }
