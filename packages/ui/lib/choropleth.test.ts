// Tests unitaires de la logique pure de QChoropleth (`lib/choropleth.ts`).
import { describe, expect, it } from "bun:test"
import {
  aspectRatioValue,
  choroplethBounds,
  clipRingLongitude,
  choroplethColor,
  choroplethFeatures,
  choroplethLevel,
  choroplethMarkerPath,
  choroplethMarkerShape,
  choroplethPalette,
  choroplethThresholds,
  decodeTopologyArcs,
  featureKeyOf,
  featureNameOf,
  featureValueOf,
  fitProjection,
  geometryBounds,
  geometryBox,
  geometryPath,
  graticulePaths,
  graticuleSegments,
  isChoroplethFeatureCollection,
  isChoroplethTopology,
  mercatorPoint,
  quantileOf,
  ringCrossesAntimeridian,
  topologyFeatures,
  unwrapRingLongitudes,
  type ChoroplethFeature,
  type ChoroplethTopology,
} from "./choropleth"

/** Un carré géographique [lon, lat] sous forme de Polygon GeoJSON */
const square = (lon: number, lat: number, size = 1): ChoroplethFeature => ({
  type: "Feature",
  properties: { name: `sq-${lon}-${lat}` },
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [lon, lat],
        [lon + size, lat],
        [lon + size, lat + size],
        [lon, lat + size],
        [lon, lat],
      ],
    ],
  },
})

describe("détection du format", () => {
  it("reconnaît une topologie TopoJSON et une FeatureCollection", () => {
    expect(isChoroplethTopology({ type: "Topology", objects: { countries: {} } })).toBe(true)
    expect(isChoroplethTopology({ type: "Topology" })).toBe(false)
    expect(isChoroplethFeatureCollection({ type: "FeatureCollection", features: [] })).toBe(true)
    expect(isChoroplethFeatureCollection({ type: "FeatureCollection" })).toBe(false)
    expect(isChoroplethFeatureCollection(null)).toBe(false)
  })
})

describe("decodeTopologyArcs / topologyFeatures", () => {
  // mini-topologie quantifiée : 2 arcs, 2 rectangles côte à côte
  const topology: ChoroplethTopology = {
    type: "Topology",
    transform: { scale: [1, 1], translate: [0, 0] },
    arcs: [
      [[0, 0], [10, 0], [0, 10], [-10, 0], [0, -10]], // rectangle (fermé)
      [[10, 0], [10, 0], [0, 10], [-10, 0]], // arc ouvert partagé
    ],
    objects: {
      regions: {
        type: "GeometryCollection",
        geometries: [
          { type: "Polygon", arcs: [[0]], id: "a", properties: { name: "A" } },
          { type: "Polygon", arcs: [[~1]], id: "b", properties: { name: "B" } },
        ],
      },
    },
  }

  it("décode les arcs quantifiés en degrés absolus", () => {
    const arcs = decodeTopologyArcs(topology)
    expect(arcs[0]![0]).toEqual([0, 0])
    expect(arcs[0]![1]).toEqual([10, 0])
    expect(arcs[0]![2]).toEqual([10, 10])
    expect(arcs[0]![3]).toEqual([0, 10])
    expect(arcs[0]![4]).toEqual([0, 0])
  })

  it("sans transform, les arcs sont déjà en degrés", () => {
    const arcs = decodeTopologyArcs({ type: "Topology", arcs: [[[1, 2], [3, 4]]], objects: {} })
    expect(arcs[0]).toEqual([[1, 2], [3, 4]])
  })

  it("topologyFeatures : lit un objet, décode les anneaux, garde id et properties", () => {
    const features = topologyFeatures(topology, "regions")
    expect(features).toHaveLength(2)
    expect(features[0]!.id).toBe("a")
    expect(features[0]!.properties).toEqual({ name: "A" })
    expect(features[0]!.geometry!.type).toBe("Polygon")
    const ring = (features[0]!.geometry!.coordinates as number[][][])[0]!
    expect(ring[0]).toEqual([0, 0])
    expect(ring[ring.length - 1]).toEqual([0, 0])
  })

  it("un index d'arc négatif inverse l'arc (et saute le point de jonction)", () => {
    const features = topologyFeatures(topology, "regions")
    const ring = (features[1]!.geometry!.coordinates as number[][][])[0]!
    // arc 1 décodé : [10, 0] → [20, 0] → [20, 10] → [10, 10] ; ~1 l'inverse
    expect(ring[0]).toEqual([10, 10])
    expect(ring[1]).toEqual([20, 10])
    expect(ring[ring.length - 1]).toEqual([10, 0])
  })

  it("objet inconnu ou absent → []", () => {
    expect(topologyFeatures(topology, "nope")).toHaveLength(2) // repli sur le 1er objet
    expect(topologyFeatures({ type: "Topology", arcs: [], objects: {} })).toEqual([])
  })

  it("les MultiPolygon et les géométries non polygonales sont gérées", () => {
    const topo: ChoroplethTopology = {
      type: "Topology",
      arcs: [[[0, 0], [1, 0], [0, 1], [-1, 0]]],
      objects: {
        list: {
          type: "GeometryCollection",
          geometries: [
            { type: "MultiPolygon", arcs: [[[0]]] },
            { type: "LineString", arcs: [0] },
            { type: "Point", coordinates: [0, 0] },
          ],
        },
      },
    }
    const features = topologyFeatures(topo)
    expect(features).toHaveLength(1)
    expect(features[0]!.geometry!.type).toBe("MultiPolygon")
  })
})

describe("choroplethFeatures", () => {
  it("accepte un tableau de features et ignore celles sans géométrie", () => {
    const list = [square(0, 0), { type: "Feature", properties: {}, geometry: null } as any]
    expect(choroplethFeatures(list)).toHaveLength(1)
    expect(choroplethFeatures(null)).toEqual([])
    expect(choroplethFeatures({ type: "FeatureCollection", features: [square(0, 0)] })).toHaveLength(1)
  })
})

describe("emprise", () => {
  it("geometryBounds couvre tous les points", () => {
    expect(geometryBounds(square(10, 20, 5).geometry!)).toEqual({
      minLon: 10,
      minLat: 20,
      maxLon: 15,
      maxLat: 25,
    })
    expect(geometryBounds(null)).toBeNull()
  })

  it("choroplethBounds fusionne plusieurs features", () => {
    const b = choroplethBounds([square(0, 0), square(10, 20, 5)])
    expect(b).toEqual({ minLon: 0, minLat: 0, maxLon: 15, maxLat: 25 })
    expect(choroplethBounds([])).toBeNull()
  })
})

describe("projection de Mercator", () => {
  it("mercatorPoint : équateur à y = 0, latitude bornée à ±85,05°", () => {
    const [x0, y0] = mercatorPoint(0, 0)
    expect(x0).toBe(0)
    expect(y0).toBeCloseTo(0, 12)
    expect(mercatorPoint(180, 0)[0]).toBeCloseTo(Math.PI, 6)
    // au-delà de la limite, la latitude est bornée (pas d'infini)
    const [, y90] = mercatorPoint(0, 90)
    const [, ymax] = mercatorPoint(0, 85.05112878)
    expect(y90).toBeCloseTo(ymax, 6)
    expect(Number.isFinite(y90)).toBe(true)
  })

  it("fitProjection : l'emprise remplit la zone disponible (moins les marges)", () => {
    const features = [square(0, 0, 10)]
    const proj = fitProjection(features, { width: 200, height: 100, margin: 10 })
    const [x0, y1] = proj.project(0, 0)
    const [x10, y10] = proj.project(10, 10)
    // la zone utile fait 180 × 80 : le carré projeté la remplit (au moins un axe)
    expect(Math.min(x10 - x0, y1 - y10)).toBeGreaterThanOrEqual(79)
    expect(x0).toBeGreaterThanOrEqual(10 - 1e-6)
    expect(x10).toBeLessThanOrEqual(190 + 1e-6)
    expect(y1).toBeGreaterThanOrEqual(10 - 1e-6)
    expect(y10).toBeLessThanOrEqual(90 + 1e-6)
  })

  it("center / scale imposés : le centre demandé tombe au milieu du cadre", () => {
    const proj = fitProjection([square(0, 0, 10)], {
      width: 400,
      height: 200,
      center: [5, 5],
      scale: 10,
    })
    const [x, y] = proj.project(5, 5)
    expect(x).toBeCloseTo(200, 6)
    expect(y).toBeCloseTo(100, 6)
    expect(proj.scale).toBe(10)
  })

  it("données vides : repli sur l'emprise monde", () => {
    const proj = fitProjection([], { width: 800, height: 400 })
    expect(proj.bounds.minLon).toBe(-180)
    expect(proj.bounds.maxLon).toBe(180)
  })

  it("la latitude croît vers le haut (y diminue)", () => {
    const proj = fitProjection([square(0, 0, 10)], { width: 100, height: 100 })
    expect(proj.project(5, 0)[1]).toBeGreaterThan(proj.project(5, 10)[1])
  })
})

describe("chemins SVG", () => {
  const proj = fitProjection([square(0, 0, 10)], { width: 100, height: 100 })

  it("geometryPath : un sous-chemin fermé par anneau", () => {
    const d = geometryPath(square(0, 0, 10).geometry!, proj.project)
    expect(d.startsWith("M")).toBe(true)
    expect(d.endsWith("Z")).toBe(true)
    expect(d.split("Z").filter(Boolean)).toHaveLength(1)
    expect(d.split("L")).toHaveLength(5) // 4 points après le M
  })

  it("MultiPolygon : un sous-chemin par polygone", () => {
    const multi = {
      type: "MultiPolygon" as const,
      coordinates: [
        [[[0, 0], [1, 0], [1, 1], [0, 0]]],
        [[[5, 5], [6, 5], [6, 6], [5, 5]]],
      ],
    }
    expect(geometryPath(multi, proj.project).split("Z").filter(Boolean)).toHaveLength(2)
  })

  it("géométrie nulle → chaîne vide", () => {
    expect(geometryPath(null, proj.project)).toBe("")
  })

  it("geometryBox encadre la géométrie projetée", () => {
    const box = geometryBox(square(0, 0, 10).geometry!, proj.project)!
    expect(box[0]).toBeLessThan(box[2])
    expect(box[1]).toBeLessThan(box[3])
    expect(box[2] - box[0]).toBeCloseTo(100, -1)
    expect(geometryBox(null, proj.project)).toBeNull()
  })
})

describe("graticule", () => {
  it("graticuleSegments : méridiens et parallèles dans l'emprise", () => {
    const bounds = { minLon: -10, minLat: -10, maxLon: 10, maxLat: 10 }
    const segs = graticuleSegments(bounds, [10, 10])
    // lon : -10, 0, 10 → 3 segments ; lat : -10, 0, 10 → 3 segments
    expect(segs).toHaveLength(6)
    const first = segs[0]!
    expect(first[0][0]).toBe(-10)
    expect(first[1][0]).toBe(-10)
  })

  it("respecte le pas demandé", () => {
    const segs = graticuleSegments({ minLon: 0, minLat: 0, maxLon: 30, maxLat: 30 }, [15, 15])
    expect(segs).toHaveLength(6)
  })

  it("graticulePaths : un chemin par ligne, projection comprise", () => {
    const proj = fitProjection([square(0, 0, 10)], { width: 100, height: 100 })
    const paths = graticulePaths(proj, [5, 5])
    expect(paths.length).toBeGreaterThan(0)
    expect(paths.every((d) => /^M[-\d.]+ [-\d.]+L[-\d.]+ [-\d.]+$/.test(d))).toBe(true)
  })
})

describe("paliers de couleur", () => {
  it("quantileOf interpole linéairement", () => {
    expect(quantileOf([1, 2, 3, 4], 0)).toBe(1)
    expect(quantileOf([1, 2, 3, 4], 1)).toBe(4)
    expect(quantileOf([1, 2, 3, 4], 0.5)).toBe(2.5)
  })

  it("choroplethThresholds : plus petite valeur positive, puis bornes de quartiles", () => {
    const t = choroplethThresholds([3, 12, 5, 40, 1, 0, 8, 20])
    // positives triées : 1, 3, 5, 8, 12, 20, 40 → [min, q25, q50, q75]
    expect(t).toEqual([1, 4, 8, 16])
    expect(t.every((v, i) => i === 0 || v > t[i - 1]!)).toBe(true)
  })

  it("aucune valeur positive ne tombe dans le niveau 0 (couleur « vide »)", () => {
    const values = [3, 12, 5, 40, 1, 8, 20]
    const t = choroplethThresholds(values)
    for (const v of values) expect(choroplethLevel(v, t)).toBeGreaterThanOrEqual(1)
    // et les 4 niveaux sont peuplés
    expect(new Set(values.map((v) => choroplethLevel(v, t)))).toEqual(new Set([1, 2, 3, 4]))
  })

  it("ignore zéros, négatifs et valeurs non finies", () => {
    const t = choroplethThresholds([0, -3, Number.NaN, 10, 20])
    expect(t).toHaveLength(4)
    expect(t[0]).toBe(10)
    expect(t.every((v) => v >= 10 && v <= 20)).toBe(true)
    expect(t.every((v, i) => i === 0 || v > t[i - 1]!)).toBe(true)
    expect(choroplethThresholds([0, 0])).toEqual([])
  })

  it("valeurs toutes égales : un seul seuil (elles restent au niveau 1)", () => {
    expect(choroplethThresholds([5, 5, 5])).toEqual([5])
    expect(choroplethLevel(5, [5])).toBe(1)
  })

  it("choroplethLevel : 0 pour absence / zéro, puis compte des seuils atteints", () => {
    const t = [1, 5, 10, 20]
    expect(choroplethLevel(null, t)).toBe(0)
    expect(choroplethLevel(0, t)).toBe(0)
    expect(choroplethLevel(-4, t)).toBe(0)
    expect(choroplethLevel(0.5, t)).toBe(0)
    expect(choroplethLevel(1, t)).toBe(1)
    expect(choroplethLevel(7, t)).toBe(2)
    expect(choroplethLevel(15, t)).toBe(3)
    expect(choroplethLevel(500, t)).toBe(4)
  })

  it("choroplethColor : vide pour le niveau 0, palier sinon", () => {
    const palette = choroplethPalette({ colorTheme: "yellow", minimumColor: "#eee" })
    expect(palette.active).toHaveLength(4)
    expect(choroplethColor(0, palette)).toBe("#eee")
    expect(choroplethColor(1, palette)).toBe(palette.active[0])
    expect(choroplethColor(4, palette)).toBe(palette.active[3])
    expect(choroplethColor(9, palette)).toBe(palette.active[3])
  })

  it("sans minimumColor, le niveau 0 laisse le CSS peindre le vide", () => {
    const palette = choroplethPalette({ colorTheme: "violet" })
    expect(choroplethColor(0, palette)).toBeUndefined()
  })
})

describe("clé, nom et valeur d'une feature", () => {
  const feature: ChoroplethFeature = {
    type: "Feature",
    properties: { name: "France", iso: "FR", value: 42 },
  }

  it("featureKeyOf suit name-key puis id", () => {
    expect(featureKeyOf(feature)).toBe("France")
    expect(featureKeyOf(feature, "iso")).toBe("FR")
    expect(featureKeyOf({ type: "Feature", properties: {}, id: 7 })).toBe("7")
    expect(featureKeyOf({ type: "Feature", properties: {} })).toBe("")
  })

  it("featureNameOf retombe sur la clé si le nom est vide", () => {
    expect(featureNameOf(feature)).toBe("France")
    expect(featureNameOf({ type: "Feature", properties: { name: " " }, id: "x" })).toBe("x")
  })

  it("featureValueOf : la table values est prioritaire", () => {
    expect(featureValueOf(feature)).toBe(42)
    expect(featureValueOf(feature, { values: { France: 90 } })).toBe(90)
    expect(featureValueOf(feature, { values: { France: 0 } })).toBe(0)
    expect(featureValueOf(feature, { values: { Allemagne: 5 } })).toBeNull()
  })

  it("featureValueOf lit la propriété value-key et refuse le non numérique", () => {
    expect(featureValueOf(feature, { nameKey: "iso", valueKey: "value" })).toBe(42)
    expect(featureValueOf(feature, { values: undefined, valueKey: "iso" })).toBeNull()
    expect(featureValueOf({ type: "Feature", properties: { value: "" } })).toBeNull()
    expect(featureValueOf({ type: "Feature", properties: { value: "12" } })).toBe(12)
  })
})

describe("marqueurs", () => {
  it("forme inconnue → circle", () => {
    expect(choroplethMarkerShape("hex")).toBe("circle")
    expect(choroplethMarkerShape("pin")).toBe("pin")
    expect(choroplethMarkerShape(undefined)).toBe("circle")
  })

  it("chaque forme produit un chemin SVG non vide", () => {
    for (const shape of ["circle", "triangle", "square", "diamond", "pin"] as const) {
      const d = choroplethMarkerPath(shape, 9)
      expect(d.startsWith("M")).toBe(true)
      expect(d.endsWith("Z")).toBe(true)
    }
    expect(choroplethMarkerPath("circle", 0)).toBe(choroplethMarkerPath("circle", 9))
  })
})

describe("aspectRatioValue", () => {
  it("lit « 16 / 9 », « 2:1 », un nombre, et retombe sur 16/9 sinon", () => {
    expect(aspectRatioValue("16 / 9")).toBeCloseTo(16 / 9, 6)
    expect(aspectRatioValue("2:1")).toBe(2)
    expect(aspectRatioValue(4)).toBe(4)
    expect(aspectRatioValue("nope")).toBeCloseTo(16 / 9, 6)
    expect(aspectRatioValue(undefined)).toBeCloseTo(16 / 9, 6)
    expect(aspectRatioValue(0)).toBeCloseTo(16 / 9, 6)
  })
})

describe("antiméridien (Russie, Fidji, Antarctique)", () => {
  it("ringCrossesAntimeridian détecte un saut de longitude > 180°", () => {
    expect(ringCrossesAntimeridian([[170, 10], [-170, 10], [-170, 20], [170, 10]])).toBe(true)
    expect(ringCrossesAntimeridian([[0, 0], [10, 0], [10, 10], [0, 0]])).toBe(false)
    expect(ringCrossesAntimeridian([[0, 0], [179, 0]])).toBe(false) // 179° : pas un saut
    expect(ringCrossesAntimeridian([[0, 0], [181, 0]])).toBe(true)
  })

  it("unwrapRingLongitudes rend la suite continue", () => {
    const ring = [[170, 0], [-170, 0], [-170, 10], [170, 10], [170, 0]]
    const out = unwrapRingLongitudes(ring)
    expect(out[0]).toEqual([170, 0])
    expect(out[1]).toEqual([190, 0])
    expect(out[2]).toEqual([190, 10])
    expect(out[3]).toEqual([170, 10])
  })

  it("clipRingLongitude coupe au fuseau et referme le bord", () => {
    const ring = [[170, 0], [190, 0], [190, 10], [170, 10], [170, 0]]
    const clipped = clipRingLongitude(ring, -180, 180)
    expect(clipped.length).toBeGreaterThanOrEqual(3)
    expect(clipped.every((p) => p[0]! <= 180 + 1e-9 && p[0]! >= -180 - 1e-9)).toBe(true)
    // les points coupés sont sur le méridien 180
    expect(clipped.some((p) => Math.abs(p[0]! - 180) < 1e-9)).toBe(true)
  })

  it("geometryPath ne produit aucun segment traversant la carte (saut > 180°)", () => {
    // polygone à cheval sur l'antiméridien : deux morceaux doivent apparaître
    const crossing = {
      type: "Polygon" as const,
      coordinates: [
        [
          [170, 0],
          [-170, 0],
          [-170, 10],
          [170, 10],
          [170, 0],
        ],
      ],
    }
    const proj = fitProjection([{ type: "Feature", geometry: crossing }], { width: 1000, height: 500 })
    const d = geometryPath(crossing, proj.project)
    // plusieurs sous-chemins fermés (les deux bords de la carte)
    expect(d.split("Z").filter(Boolean).length).toBeGreaterThanOrEqual(2)
    // aucun segment ne saute de plus de la moitié de la largeur du cadre
    for (const segment of d.split("Z").filter(Boolean)) {
      const points = segment
        .replace(/^M/, "")
        .split("L")
        .map((pair) => pair.split(" ").map(Number) as [number, number])
      for (let i = 1; i < points.length; i++) {
        const dx = Math.abs(points[i]![0] - points[i - 1]![0])
        expect(dx).toBeLessThan(500)
      }
    }
  })

  it("un anneau ordinaire n'est pas modifié (chemin inchangé)", () => {
    const plain = square(0, 0, 10).geometry!
    const proj = fitProjection([square(0, 0, 10)], { width: 100, height: 100 })
    const d = geometryPath(plain, proj.project)
    expect(d.split("Z").filter(Boolean)).toHaveLength(1)
  })
})
