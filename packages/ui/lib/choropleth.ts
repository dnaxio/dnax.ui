// choropleth — logique pure de `<q-choropleth>` (carte choroplèthe SVG) :
// lectures GeoJSON **ou** TopoJSON (décodage des arcs, sans dépendance), projection de
// Mercator ajustée au cadre, chemins SVG des régions, graticule, paliers de couleur,
// géométrie des marqueurs.
//
// Pur (aucun DOM) → testable hors navigateur, et rendu **SSR** possible (ce sont des
// `<path>`, pas un canvas).
//
//   <q-choropleth :data="topology" object="countries" :values="{ France: 42 }" />
//   <q-choropleth :data="geojson" :values="valeurs" color-theme="yellow" zoom />
import { heatmapPalette, type HeatmapColorTheme, type HeatmapPalette, type HeatmapPaletteOptions } from "./heatmap"

/** Position géographique : `[longitude, latitude]` (degrés) */
export type ChoroplethPosition = [number, number]

/** Géométrie supportée d'une région : polygone simple ou multi-polygone */
export interface ChoroplethGeometry {
  type: "Polygon" | "MultiPolygon"
  coordinates: number[][][] | number[][][][]
}

/** Feature GeoJSON (un pays, une région…) */
export interface ChoroplethFeature {
  type?: string
  id?: string | number
  properties?: Record<string, unknown> | null
  geometry?: ChoroplethGeometry | null
}

export interface ChoroplethFeatureCollection {
  type: "FeatureCollection"
  features: ChoroplethFeature[]
}

/** Géométrie TopoJSON (arcs non décodés) */
export interface ChoroplethTopoGeometry {
  type: string
  id?: string | number
  properties?: Record<string, unknown> | null
  arcs?: unknown
  geometries?: ChoroplethTopoGeometry[]
}

/** Topologie TopoJSON (world-atlas, france-geojson, etc.) */
export interface ChoroplethTopology {
  type: "Topology"
  arcs: number[][][]
  objects: Record<string, ChoroplethTopoGeometry>
  /** Quantification : les arcs sont alors des deltas entiers à décoder */
  transform?: { scale: [number, number]; translate: [number, number] }
}

export type ChoroplethInput =
  | ChoroplethFeatureCollection
  | ChoroplethTopology
  | ChoroplethFeature[]
  | null
  | undefined

export interface ChoroplethOptions {
  /** Nom de l'objet TopoJSON à lire (défaut : le premier de `objects`) */
  object?: string
}

/** Limite de latitude de la projection de Mercator (lat ≈ ±85,05°) */
export const MERCATOR_LIMIT = 85.05112878

const isRecord = (v: unknown): v is Record<string, any> => !!v && typeof v === "object"

/** La donnée est-elle une topologie TopoJSON ? */
export function isChoroplethTopology(data: unknown): data is ChoroplethTopology {
  return isRecord(data) && data.type === "Topology" && isRecord(data.objects)
}

/** La donnée est-elle une FeatureCollection GeoJSON ? */
export function isChoroplethFeatureCollection(data: unknown): data is ChoroplethFeatureCollection {
  return isRecord(data) && data.type === "FeatureCollection" && Array.isArray(data.features)
}

// — TopoJSON → features --------------------------------------------------------

/**
 * Décode les arcs d'une topologie en coordonnées `[lon, lat]` absolues.
 * Avec `transform`, les arcs sont des **deltas entiers quantifiés** (ils s'additionnent
 * le long de l'arc, puis `× scale + translate`) ; sans, ce sont déjà des degrés.
 */
export function decodeTopologyArcs(topology: ChoroplethTopology): number[][][] {
  const arcs = Array.isArray(topology.arcs) ? topology.arcs : []
  const transform = topology.transform
  if (!transform) return arcs.map((arc) => (arc ?? []).map((p) => [p[0]!, p[1]!]))
  const [sx, sy] = transform.scale
  const [tx, ty] = transform.translate
  return arcs.map((arc) => {
    let x = 0
    let y = 0
    return (arc ?? []).map((p) => {
      x += p[0]!
      y += p[1]!
      return [x * sx + tx, y * sy + ty]
    })
  })
}

/** Anneau d'un polygone TopoJSON : la concaténation de ses arcs (index négatif = inversé). */
function ringFromArcs(indexes: unknown, arcs: number[][][]): number[][] {
  const ring: number[][] = []
  if (!Array.isArray(indexes)) return ring
  for (const raw of indexes) {
    if (typeof raw !== "number") continue
    const arc = arcs[raw < 0 ? ~raw : raw]
    if (!arc) continue
    const points = raw < 0 ? [...arc].reverse() : arc
    // le 1er point d'un arc est déjà le dernier de l'arc précédent → on le saute
    for (let i = ring.length ? 1 : 0; i < points.length; i++) ring.push(points[i]!)
  }
  return ring
}

/** Géométrie TopoJSON (Polygon / MultiPolygon) → géométrie GeoJSON, `null` si ignorée. */
function featureGeometryFromTopo(
  geometry: ChoroplethTopoGeometry,
  arcs: number[][][],
): ChoroplethGeometry | null {
  if (!isRecord(geometry)) return null
  if (geometry.type === "Polygon" && Array.isArray(geometry.arcs)) {
    return {
      type: "Polygon",
      coordinates: (geometry.arcs as unknown[]).map((ring) => ringFromArcs(ring, arcs)),
    }
  }
  if (geometry.type === "MultiPolygon" && Array.isArray(geometry.arcs)) {
    return {
      type: "MultiPolygon",
      coordinates: (geometry.arcs as unknown[]).map((polygon) =>
        (Array.isArray(polygon) ? polygon : []).map((ring) => ringFromArcs(ring, arcs)),
      ),
    }
  }
  return null
}

/**
 * Features d'une topologie TopoJSON : lit `objects[object]` (ou le premier objet),
 * décode ses arcs et renvoie des features GeoJSON — l'équivalent de
 * `topojson.feature(topology, topology.objects.countries)`.
 */
export function topologyFeatures(topology: ChoroplethTopology, object?: string): ChoroplethFeature[] {
  const objects = isRecord(topology.objects) ? topology.objects : {}
  const key = object && objects[object] ? object : Object.keys(objects)[0]
  const entry = key ? objects[key] : undefined
  if (!entry) return []
  const arcs = decodeTopologyArcs(topology)
  const geometries =
    entry.type === "GeometryCollection" && Array.isArray(entry.geometries)
      ? entry.geometries
      : [entry]
  const out: ChoroplethFeature[] = []
  for (const geometry of geometries) {
    const decoded = featureGeometryFromTopo(geometry, arcs)
    if (!decoded) continue
    out.push({
      type: "Feature",
      ...(geometry.id !== undefined ? { id: geometry.id } : {}),
      properties: geometry.properties ?? {},
      geometry: decoded,
    })
  }
  return out
}

/**
 * Normalise la donnée d'entrée en features GeoJSON :
 * `FeatureCollection`, topologie TopoJSON (`object`), ou tableau de features.
 * Les géométries autres que Polygon / MultiPolygon sont ignorées.
 */
export function choroplethFeatures(
  data: ChoroplethInput,
  options: ChoroplethOptions = {},
): ChoroplethFeature[] {
  if (!data) return []
  if (Array.isArray(data)) return data.filter((f) => isRecord(f) && !!f.geometry)
  if (isChoroplethTopology(data)) return topologyFeatures(data, options.object)
  if (isChoroplethFeatureCollection(data)) {
    return (data.features ?? []).filter((f) => isRecord(f) && !!f.geometry)
  }
  return []
}

// — Emprise (lon / lat) --------------------------------------------------------

export interface ChoroplethBounds {
  minLon: number
  minLat: number
  maxLon: number
  maxLat: number
}

/** Emprise par défaut quand la donnée est vide (le monde). */
export const WORLD_BOUNDS: ChoroplethBounds = {
  minLon: -180,
  minLat: -60,
  maxLon: 180,
  maxLat: 80,
}

/** Applique `fn` à chaque position `[lon, lat]` d'un tableau de coordonnées imbriqué. */
function eachPosition(coords: unknown, fn: (lon: number, lat: number) => void): void {
  if (!Array.isArray(coords)) return
  if (typeof coords[0] === "number" && typeof coords[1] === "number") {
    fn(coords[0], coords[1])
    return
  }
  for (const child of coords) eachPosition(child, fn)
}

/** Emprise d'une géométrie (`null` si vide). */
export function geometryBounds(geometry: ChoroplethGeometry | null | undefined): ChoroplethBounds | null {
  if (!geometry) return null
  let minLon = Number.POSITIVE_INFINITY
  let minLat = Number.POSITIVE_INFINITY
  let maxLon = Number.NEGATIVE_INFINITY
  let maxLat = Number.NEGATIVE_INFINITY
  eachPosition(geometry.coordinates, (lon, lat) => {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return
    if (lon < minLon) minLon = lon
    if (lon > maxLon) maxLon = lon
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  })
  if (!Number.isFinite(minLon) || !Number.isFinite(minLat)) return null
  return { minLon, minLat, maxLon, maxLat }
}

/** Emprise de toutes les features (`null` si aucune géométrie). */
export function choroplethBounds(features: readonly ChoroplethFeature[]): ChoroplethBounds | null {
  let out: ChoroplethBounds | null = null
  for (const feature of features) {
    const b = geometryBounds(feature?.geometry)
    if (!b) continue
    if (!out) out = { ...b }
    else {
      out.minLon = Math.min(out.minLon, b.minLon)
      out.minLat = Math.min(out.minLat, b.minLat)
      out.maxLon = Math.max(out.maxLon, b.maxLon)
      out.maxLat = Math.max(out.maxLat, b.maxLat)
    }
  }
  return out
}

// — Projection de Mercator -----------------------------------------------------

/** Point de Mercator brut : `[x, y]` en unités « radians » (y vers le haut). */
export function mercatorPoint(lon: number, lat: number): [number, number] {
  const clamped = Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, lat))
  return [(lon * Math.PI) / 180, Math.log(Math.tan(Math.PI / 4 + (clamped * Math.PI) / 360))]
}

export interface ChoroplethMargin {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export interface ChoroplethProjectionOptions {
  /** Largeur du cadre (unités du viewBox) */
  width: number
  /** Hauteur du cadre (unités du viewBox) */
  height: number
  /** Marge autour de la carte : nombre (tous les côtés) ou objet partiel */
  margin?: number | ChoroplethMargin
  /** Centre de la carte `[lon, lat]` (défaut : auto-ajusté sur l'emprise des données) */
  center?: ChoroplethPosition
  /** Échelle fixe (px par unité de Mercator) — sinon auto-ajustée */
  scale?: number
}

export interface ChoroplethProjection {
  /** Échelle retenue */
  scale: number
  /** Translation retenue `[x, y]` (l'ordonnée croît vers le bas, comme en SVG) */
  translate: [number, number]
  /** Projette un `[lon, lat]` en coordonnées du cadre */
  project: (lon: number, lat: number) => [number, number]
  /** Emprise géographique des données */
  bounds: ChoroplethBounds
}

const marginSides = (margin: number | ChoroplethMargin | undefined) => {
  if (typeof margin === "number") {
    const v = Number.isFinite(margin) ? margin : 0
    return { top: v, right: v, bottom: v, left: v }
  }
  return {
    top: margin?.top ?? 0,
    right: margin?.right ?? 0,
    bottom: margin?.bottom ?? 0,
    left: margin?.left ?? 0,
  }
}

/**
 * Projection de Mercator ajustée au cadre : l'emprise des features remplit la zone
 * disponible (cadre moins les marges), centrée — ou une échelle / un centre imposés
 * par `scale` / `center`.
 */
export function fitProjection(
  features: readonly ChoroplethFeature[],
  options: ChoroplethProjectionOptions,
): ChoroplethProjection {
  const bounds = choroplethBounds(features) ?? WORLD_BOUNDS
  const width = Math.max(1, options.width)
  const height = Math.max(1, options.height)
  const m = marginSides(options.margin)
  const availW = Math.max(1, width - m.left - m.right)
  const availH = Math.max(1, height - m.top - m.bottom)

  const [x0, y0] = mercatorPoint(bounds.minLon, bounds.minLat)
  const [x1, y1] = mercatorPoint(bounds.maxLon, bounds.maxLat)
  const spanX = Math.max(1e-9, x1 - x0)
  const spanY = Math.max(1e-9, y1 - y0)

  const scale =
    typeof options.scale === "number" && options.scale > 0
      ? options.scale
      : Math.min(availW / spanX, availH / spanY)

  let translateX: number
  let translateY: number
  if (options.center) {
    const [cx, cy] = mercatorPoint(options.center[0], options.center[1])
    translateX = width / 2 - cx * scale
    translateY = height / 2 + cy * scale
  } else {
    translateX = m.left + (availW - spanX * scale) / 2 - x0 * scale
    translateY = m.top + (availH - spanY * scale) / 2 + y1 * scale
  }

  const project = (lon: number, lat: number): [number, number] => {
    const [mx, my] = mercatorPoint(lon, lat)
    return [mx * scale + translateX, translateY - my * scale]
  }

  return { scale, translate: [translateX, translateY], project, bounds }
}

// — Chemins SVG ----------------------------------------------------------------

/** Arrondi à 2 décimales — des chemins plus courts, sans perte visible. */
const r2 = (n: number): number => Math.round(n * 100) / 100

/** L'anneau franchit-il l'antiméridien (un saut de longitude > 180°) ? */
export function ringCrossesAntimeridian(ring: readonly number[][]): boolean {
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1]
    const b = ring[i]
    if (!a || !b) continue
    if (typeof a[0] === "number" && typeof b[0] === "number" && Math.abs(b[0] - a[0]) > 180) {
      return true
    }
  }
  return false
}

/**
 * Déroule les longitudes d'un anneau : un saut de ±180° devient un déplacement continu
 * (`+360` / `-360`), ce qui donne une géométrie continue (à recouper ensuite).
 */
export function unwrapRingLongitudes(ring: readonly number[][]): number[][] {
  const out: number[][] = []
  let offset = 0
  for (let i = 0; i < ring.length; i++) {
    const point = ring[i]
    if (!point || typeof point[0] !== "number" || typeof point[1] !== "number") continue
    const lon = point[0]
    if (out.length) {
      const prev = out[out.length - 1]![0]!
      while (lon + offset - prev > 180) offset -= 360
      while (lon + offset - prev < -180) offset += 360
    }
    out.push([lon + offset, point[1]])
  }
  return out
}

/** Un côté du fuseau pour le découpage (Sutherland–Hodgman). */
function clipRingSide(points: number[][], side: "min" | "max", value: number): number[][] {
  if (points.length < 3) return points
  const inside = (p: number[]) => (side === "min" ? p[0]! >= value : p[0]! <= value)
  const intersect = (a: number[], b: number[]): number[] => {
    const t = (value - a[0]!) / (b[0]! - a[0]!)
    return [value, a[1]! + t * (b[1]! - a[1]!)]
  }
  const out: number[][] = []
  for (let i = 0; i < points.length; i++) {
    const cur = points[i]!
    const prev = points[(i + points.length - 1) % points.length]!
    const curIn = inside(cur)
    const prevIn = inside(prev)
    if (curIn) {
      if (!prevIn) out.push(intersect(prev, cur))
      out.push(cur)
    } else if (prevIn) {
      out.push(intersect(prev, cur))
    }
  }
  return out
}

/**
 * Coupe un anneau au fuseau `[minLon, maxLon]` (Sutherland–Hodgman : chaque arête qui sort
 * est coupée sur le méridien, le bord est suivi). Un anneau coupé à l'antiméridien donne
 * **deux** morceaux : on le recoupe après décalage de ±360° (voir `ringPaths`).
 */
export function clipRingLongitude(
  ring: readonly number[][],
  minLon = -180,
  maxLon = 180,
): number[][] {
  let points = ring.map((p) => [p[0]!, p[1]!])
  // un anneau fermé (dernier point = premier) : on l'ouvre pour le découpage
  if (points.length > 1 && points[0]![0] === points[points.length - 1]![0] && points[0]![1] === points[points.length - 1]![1]) {
    points = points.slice(0, -1)
  }
  points = clipRingSide(points, "min", minLon)
  points = clipRingSide(points, "max", maxLon)
  return points
}

/**
 * Chemins SVG d'un anneau. Sans franchissement de l'antiméridien : un sous-chemin fermé.
 * Sinon, l'anneau est déroulé puis recoupé au fuseau **après décalage de -360, 0 et +360** :
 * les morceaux sur les deux bords de la carte sont rendus, sans la traînée horizontale
 * qu'un segment traversant la carte entière produirait.
 */
function ringPaths(ring: number[][], project: (lon: number, lat: number) => [number, number]): string {
  if (!ringCrossesAntimeridian(ring)) return ringPath(ring, project)
  const unwrapped = unwrapRingLongitudes(ring)
  let d = ""
  for (const shift of [-360, 0, 360]) {
    const shifted = shift === 0 ? unwrapped : unwrapped.map((p) => [p[0]! + shift, p[1]!])
    const clipped = clipRingLongitude(shifted, -180, 180)
    if (clipped.length >= 3) d += ringPath(clipped, project)
  }
  return d
}

function ringPath(ring: number[][], project: (lon: number, lat: number) => [number, number]): string {
  if (!Array.isArray(ring) || ring.length === 0) return ""
  let d = ""
  for (let i = 0; i < ring.length; i++) {
    const point = ring[i]
    if (!point) continue
    const [x, y] = project(point[0]!, point[1]!)
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    d += `${i === 0 ? "M" : "L"}${r2(x)} ${r2(y)}`
  }
  return d ? `${d}Z` : ""
}

/** Chemin SVG (`d`) d'une géométrie — un sous-chemin par anneau (trous compris). */
export function geometryPath(
  geometry: ChoroplethGeometry | null | undefined,
  project: (lon: number, lat: number) => [number, number],
): string {
  if (!geometry) return ""
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates as number[][][]]
      : (geometry.coordinates as number[][][][])
  let d = ""
  for (const rings of polygons) {
    if (!Array.isArray(rings)) continue
    for (const ring of rings) d += ringPaths(ring, project)
  }
  return d
}

/** Boîte d'une géométrie dans le cadre projeté `[minX, minY, maxX, maxY]` (`null` si vide). */
export function geometryBox(
  geometry: ChoroplethGeometry | null | undefined,
  project: (lon: number, lat: number) => [number, number],
): [number, number, number, number] | null {
  if (!geometry) return null
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  eachPosition(geometry.coordinates, (lon, lat) => {
    const [x, y] = project(lon, lat)
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  })
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null
  return [minX, minY, maxX, maxY]
}

// — Graticule (méridiens / parallèles) -----------------------------------------

/** Segments du graticule `[[lon, lat], [lon, lat]]` couvrant l'emprise demandée. */
export function graticuleSegments(
  bounds: ChoroplethBounds,
  step: [number, number] = [10, 10],
): [ChoroplethPosition, ChoroplethPosition][] {
  const stepLon = step[0] > 0 ? step[0] : 10
  const stepLat = step[1] > 0 ? step[1] : 10
  const segments: [ChoroplethPosition, ChoroplethPosition][] = []
  const eps = 1e-9
  const startLon = Math.ceil(bounds.minLon / stepLon) * stepLon
  for (let lon = startLon; lon <= bounds.maxLon + eps; lon += stepLon) {
    segments.push([
      [lon, Math.max(-MERCATOR_LIMIT, bounds.minLat)],
      [lon, Math.min(MERCATOR_LIMIT, bounds.maxLat)],
    ])
  }
  const startLat = Math.ceil(bounds.minLat / stepLat) * stepLat
  for (let lat = startLat; lat <= bounds.maxLat + eps; lat += stepLat) {
    if (Math.abs(lat) > MERCATOR_LIMIT) continue
    segments.push([
      [bounds.minLon, lat],
      [bounds.maxLon, lat],
    ])
  }
  return segments
}

/** Chemins SVG du graticule (un `d` par méridien / parallèle). */
export function graticulePaths(
  projection: Pick<ChoroplethProjection, "project" | "bounds">,
  step: [number, number] = [10, 10],
): string[] {
  return graticuleSegments(projection.bounds, step).map(([a, b]) => {
    const [ax, ay] = projection.project(a[0], a[1])
    const [bx, by] = projection.project(b[0], b[1])
    if (![ax, ay, bx, by].every(Number.isFinite)) return ""
    return `M${r2(ax)} ${r2(ay)}L${r2(bx)} ${r2(by)}`
  }).filter(Boolean)
}

// — Échelle de couleurs (paliers) ----------------------------------------------

/** Thème de couleurs : ceux de `<q-heatmap>` (`green`, `blue`, `orange`, `purple`, `red`, `yellow`, `violet`) */
export type ChoroplethColorTheme = HeatmapColorTheme
export type ChoroplethPalette = HeatmapPalette
/** Palettes résolues : `active` (4 niveaux) + `empty` (sans valeur) */
export const choroplethPalette = (options: HeatmapPaletteOptions = {}): ChoroplethPalette =>
  heatmapPalette(options)

/**
 * Quantile d'un tableau **déjà trié** (interpolation linéaire, comme `d3.quantile`).
 */
export function quantileOf(sorted: readonly number[], p: number): number {
  if (!sorted.length) return 0
  if (sorted.length === 1) return sorted[0]!
  const clamped = Math.min(1, Math.max(0, p))
  const index = (sorted.length - 1) * clamped
  const lower = Math.floor(index)
  const upper = Math.ceil(index)
  const a = sorted[lower]!
  const b = sorted[upper]!
  return a + (b - a) * (index - lower)
}

/**
 * Seuils des paliers — la plus petite valeur de chacun des niveaux 1..`levels`.
 *
 * Par défaut : la **plus petite valeur positive**, puis les **bornes de quartiles**
 * `quantile(i / levels)`. La première borne vaut le minimum (et non `quantile(1/4)`) :
 * sinon le quart le plus bas des valeurs positives retomberait dans la couleur
 * « vide », réservée à l'absence de valeur. Les seuils sont strictement croissants.
 */
export function choroplethThresholds(values: readonly number[], levels = 4): number[] {
  const count = Math.max(1, Math.floor(levels))
  const positive = values
    .filter((v) => typeof v === "number" && Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b)
  if (!positive.length) return []
  const thresholds: number[] = [positive[0]!]
  for (let i = 1; i < count; i++) {
    thresholds.push(quantileOf(positive, i / count))
  }
  // des seuils strictement croissants (égalités : on les écarte)
  return thresholds.filter((t, i) => i === 0 || t > thresholds[i - 1]!)
}

/** Niveau (0 = sans valeur / nul, 1..n) d'une valeur selon les seuils. */
export function choroplethLevel(
  value: number | null | undefined,
  thresholds: readonly number[],
): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0
  let level = 0
  for (const threshold of thresholds) {
    if (value >= threshold) level++
  }
  return level
}

/** Couleur d'un niveau : `empty` pour 0, sinon le palier correspondant. */
export function choroplethColor(level: number, palette: ChoroplethPalette): string | undefined {
  if (level <= 0) return palette.empty
  const active = palette.active
  if (!active.length) return palette.empty
  return active[Math.min(level, active.length) - 1]
}

// — Clé, libellé et valeur d'une feature --------------------------------------

/** Clé d'une feature : `properties[nameKey]`, sinon `id`, sinon `""`. */
export function featureKeyOf(feature: ChoroplethFeature, nameKey = "name"): string {
  const props = feature?.properties ?? {}
  const raw = props[nameKey] ?? feature?.id
  return raw === undefined || raw === null ? "" : String(raw)
}

/** Libellé affiché d'une feature : `properties[nameKey]`, sinon `id`, sinon la clé. */
export function featureNameOf(feature: ChoroplethFeature, nameKey = "name"): string {
  const props = feature?.properties ?? {}
  const raw = props[nameKey]
  if (raw !== undefined && raw !== null && String(raw).trim() !== "") return String(raw)
  const id = feature?.id
  if (id !== undefined && id !== null && String(id).trim() !== "") return String(id)
  return featureKeyOf(feature, nameKey)
}

export interface ChoroplethValueOptions {
  /** Table clé → valeur, prioritaire (clé = `features[i].properties[name-key]`) */
  values?: Record<string, number> | null
  /** Propriété qui porte le nom / la clé (défaut `name`) */
  nameKey?: string
  /** Propriété qui porte la valeur si `values` est absent (défaut `value`) */
  valueKey?: string
}

/** Valeur numérique d'une feature (`null` si aucune / pas une nombre fini). */
export function featureValueOf(
  feature: ChoroplethFeature,
  options: ChoroplethValueOptions = {},
): number | null {
  const { values, nameKey = "name", valueKey = "value" } = options
  let raw: unknown
  if (values) {
    raw = values[featureKeyOf(feature, nameKey)]
  } else {
    raw = feature?.properties?.[valueKey]
  }
  if (raw === undefined || raw === null || raw === "") return null
  const n = typeof raw === "number" ? raw : Number(raw)
  return Number.isFinite(n) ? n : null
}

// — Marqueurs (points sur la carte) --------------------------------------------

export type ChoroplethMarkerShape = "circle" | "triangle" | "square" | "diamond" | "pin"

export interface ChoroplethMarker {
  /** Position `[lon, lat]` */
  coordinates: ChoroplethPosition
  /** Libellé (infobulle / `show-label`) */
  label?: string
  shape?: ChoroplethMarkerShape
  /** Taille en unités du cadre (défaut 9) */
  size?: number
  color?: string
  /** Anneau animé (défaut `true` — comme bklit) */
  pulse?: boolean
  showLabel?: boolean
}

export const CHOROPLETH_MARKER_SHAPES: readonly ChoroplethMarkerShape[] = [
  "circle",
  "triangle",
  "square",
  "diamond",
  "pin",
]

/** Forme retenue (défaut `circle`) */
export const choroplethMarkerShape = (shape: unknown): ChoroplethMarkerShape =>
  CHOROPLETH_MARKER_SHAPES.includes(shape as ChoroplethMarkerShape)
    ? (shape as ChoroplethMarkerShape)
    : "circle"

/** Chemin SVG d'un marqueur centré sur `(0, 0)` (la pointe en bas pour `pin`). */
export function choroplethMarkerPath(shape: unknown, size = 9): string {
  const s = Number.isFinite(size) && size > 0 ? size : 9
  const r = s / 2
  switch (choroplethMarkerShape(shape)) {
    case "square": {
      const h = r * 0.85
      return `M${-h} ${-h}h${h * 2}v${h * 2}h${-h * 2}Z`
    }
    case "diamond":
      return `M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`
    case "triangle": {
      const w = r * 0.95
      return `M0 ${-r}L${w} ${r * 0.8}L${-w} ${r * 0.8}Z`
    }
    case "pin": {
      // goutte : tête ronde (centre 0, -r) et pointe à (0, r)
      const head = r * 0.8
      return (
        `M0 ${r}` +
        `C${-r * 0.35} ${r * 0.45} ${-head} ${-r * 0.2} ${-head} ${-r * 0.35}` +
        `a${head} ${head} 0 1 1 ${head * 2} 0` +
        `C${head} ${-r * 0.2} ${r * 0.35} ${r * 0.45} 0 ${r}Z`
      )
    }
    default:
      return `M${-r} 0a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
  }
}

// — Ratios / cadres ------------------------------------------------------------

/** Rapport d'aspect d'une chaîne (`"16 / 9"`, `"2:1"`) ou d'un nombre — `16 / 9` par défaut. */
export function aspectRatioValue(value: string | number | undefined, fallback = 16 / 9): number {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : fallback
  if (typeof value !== "string") return fallback
  const match = /^\s*([\d.]+)\s*(?:[/:]\s*([\d.]+))?\s*$/.exec(value)
  if (!match) return fallback
  const w = Number(match[1])
  const h = match[2] === undefined ? 1 : Number(match[2])
  if (!(w > 0) || !(h > 0)) return fallback
  return w / h
}
