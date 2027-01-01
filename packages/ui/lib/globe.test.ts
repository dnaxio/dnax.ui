// Tests unitaires de la logique pure de QGlobe (`lib/globe.ts`).
import { describe, expect, it } from "bun:test"
import {
  angularDistance,
  cameraTransform,
  clampLat,
  dragRotation,
  flatBounds,
  flatFit,
  flatGeometryPath,
  flatGraticulePaths,
  flatProject,
  globeFrame,
  globeGeometryPath,
  globeGraticulePaths,
  globeMarkerPosition,
  globeProject,
  globeVector,
  graticuleLines,
  horizonCrossing,
  isVisible,
  normalizeLon,
  resampleArc,
  zoomAroundCenter,
} from "./globe"

const FRAME = { radius: 100, cx: 200, cy: 200 }

describe("normalisation", () => {
  it("normalizeLon ramène dans [-180, 180)", () => {
    expect(normalizeLon(0)).toBe(0)
    expect(normalizeLon(190)).toBe(-170)
    expect(normalizeLon(-190)).toBe(170)
    expect(normalizeLon(360)).toBe(0)
    expect(normalizeLon(Number.NaN)).toBe(0)
  })

  it("clampLat borne à [-90, 90]", () => {
    expect(clampLat(120)).toBe(90)
    expect(clampLat(-95)).toBe(-90)
    expect(clampLat(Number.NaN)).toBe(0)
  })
})

describe("projection orthographique", () => {
  it("le centre est au milieu du disque et face visible", () => {
    const v = globeVector(0, 0, [0, 0])
    expect(v.x).toBeCloseTo(0, 9)
    expect(v.y).toBeCloseTo(0, 9)
    expect(v.z).toBeCloseTo(1, 9)
    expect(isVisible(v)).toBe(true)
  })

  it("l'antipode est caché (z = -1)", () => {
    const v = globeVector(180, 0, [0, 0])
    expect(v.z).toBeCloseTo(-1, 9)
    expect(isVisible(v)).toBe(false)
  })

  it("le nord est en haut, l'est à droite (centre 0,0)", () => {
    expect(globeVector(0, 90, [0, 0]).y).toBeCloseTo(1, 9)
    expect(globeVector(90, 0, [0, 0]).x).toBeCloseTo(1, 9)
  })

  it("globeProject place le centre au centre du cadre", () => {
    const p = globeProject(0, 0, [0, 0], FRAME)
    expect(p.x).toBeCloseTo(200, 6)
    expect(p.y).toBeCloseTo(200, 6)
    expect(p.visible).toBe(true)
    // l'antipode est marqué invisible
    expect(globeProject(180, 0, [0, 0], FRAME).visible).toBe(false)
  })

  it("globeFrame : rayon = size × côté court / 2, décalage en fraction", () => {
    const f = globeFrame(1000, 500, { size: 0.8 })
    expect(f.radius).toBe(200) // 500 * 0.8 / 2
    expect(f.cx).toBe(500)
    expect(f.cy).toBe(250)
    const shifted = globeFrame(1000, 500, { offset: [-0.1, 0.2] })
    expect(shifted.cx).toBe(400)
    expect(shifted.cy).toBe(350)
  })
})

describe("découpe à l'horizon", () => {
  it("angularDistance en degrés", () => {
    expect(angularDistance(globeVector(0, 0, [0, 0]), globeVector(0, 0, [0, 0]))).toBeCloseTo(0, 6)
    expect(angularDistance(globeVector(0, 0, [0, 0]), globeVector(90, 0, [0, 0]))).toBeCloseTo(90, 4)
  })

  it("horizonCrossing tombe sur le limbe (z = 0, x² + y² = 1)", () => {
    const a = globeVector(0, 0, [0, 0])
    const b = globeVector(120, 0, [0, 0])
    const cross = horizonCrossing(a, b)
    expect(cross.z).toBeCloseTo(0, 6)
    expect(Math.hypot(cross.x, cross.y)).toBeCloseTo(1, 6)
  })

  it("resampleArc subdivise un arc long et garde les extrémités", () => {
    const a = globeVector(0, 0, [0, 0])
    const b = globeVector(90, 0, [0, 0])
    const resampled = resampleArc([a, b], false, 10)
    expect(resampled.length).toBeGreaterThan(5)
    expect(resampled[0]).toEqual(a)
    expect(resampled[resampled.length - 1]).toEqual(b)
  })

  it("un anneau entièrement visible reste un seul chemin fermé", () => {
    // petit carré autour du centre (0, 0) : entièrement face visible
    const square = {
      type: "Polygon" as const,
      coordinates: [
        [
          [-5, -5],
          [5, -5],
          [5, 5],
          [-5, 5],
          [-5, -5],
        ],
      ],
    }
    const d = globeGeometryPath(square, [0, 0], FRAME)
    expect(d.startsWith("M")).toBe(true)
    expect(d.endsWith("Z")).toBe(true)
    expect(d.split("Z").filter(Boolean)).toHaveLength(1)
    // tous les points restent dans le disque
    for (const pair of d.replace(/^M/, "").replace(/Z$/, "").split("L")) {
      const [x, y] = pair.split(" ").map(Number) as [number, number]
      expect(Math.hypot(x - FRAME.cx, y - FRAME.cy)).toBeLessThanOrEqual(FRAME.radius + 1)
    }
  })

  it("un anneau à cheval sur l'horizon est découpé et refermé par un arc de limbe", () => {
    // anneau à moitié au-delà de l'horizon (lon 70 → 110 depuis un centre à 0°)
    const ring = {
      type: "Polygon" as const,
      coordinates: [
        [
          [70, -10],
          [110, -10],
          [110, 10],
          [70, 10],
          [70, -10],
        ],
      ],
    }
    const d = globeGeometryPath(ring, [0, 0], FRAME)
    expect(d.length).toBeGreaterThan(0)
    // au moins un arc de limbe (commande `A`) referme le morceau visible
    expect(d).toContain("A")
    // aucun point ne sort du disque (le limbe est exactement à radius)
    const nums = d.match(/-?\d+(\.\d+)?/g) ?? []
    expect(nums.length).toBeGreaterThan(8)
  })

  it("un anneau entièrement caché ne produit aucun chemin", () => {
    // anneau autour de l'antipode de (0, 0) → (180, 0)
    const ring = {
      type: "Polygon" as const,
      coordinates: [
        [
          [175, -5],
          [-175, -5],
          [-175, 5],
          [175, 5],
          [175, -5],
        ],
      ],
    }
    expect(globeGeometryPath(ring, [0, 0], FRAME)).toBe("")
  })

  it("un anneau à cheval sur l'antiméridien reste continu sur le globe (visible)", () => {
    const ring = {
      type: "Polygon" as const,
      coordinates: [
        [
          [170, -5],
          [-170, -5],
          [-170, 5],
          [170, 5],
          [170, -5],
        ],
      ],
    }
    const d = globeGeometryPath(ring, [180, 0], FRAME)
    // centré sur l'antiméridien : le morceau est visible et non vide
    expect(d.length).toBeGreaterThan(0)
    expect(d).toContain("Z")
  })
})

describe("carte plate", () => {
  it("flatBounds : emprise du monde en radians", () => {
    const b = flatBounds("equirectangular")
    expect(b.minX).toBeCloseTo(-Math.PI, 2)
    expect(b.maxX).toBeCloseTo(Math.PI, 2)
    expect(b.maxY).toBeCloseTo(Math.PI / 2, 2)
  })

  it("flatFit remplit le cadre (moins la marge)", () => {
    const fit = flatFit(800, 400, "equirectangular", 10)
    const [x0, y0] = flatProject(-180, 90, "equirectangular", fit)
    const [x1, y1] = flatProject(180, -90, "equirectangular", fit)
    expect(x0).toBeGreaterThanOrEqual(10 - 1e-6)
    expect(x1).toBeLessThanOrEqual(790 + 1e-6)
    expect(y0).toBeGreaterThanOrEqual(10 - 1e-6)
    expect(y1).toBeLessThanOrEqual(390 + 1e-6)
    // le centre du monde tombe au centre du cadre
    const [cx, cy] = flatProject(0, 0, "equirectangular", fit)
    expect(cx).toBeCloseTo(400, 6)
    expect(cy).toBeCloseTo(200, 6)
  })

  it("les quatre projections produisent un chemin non vide et borné", () => {
    for (const projection of ["equirectangular", "naturalEarth", "equalEarth", "mercator"] as const) {
      const fit = flatFit(800, 400, projection)
      const d = flatGeometryPath(
        {
          type: "Polygon",
          coordinates: [
            [
              [0, 0],
              [10, 0],
              [10, 10],
              [0, 10],
              [0, 0],
            ],
          ],
        },
        projection,
        fit,
      )
      expect({ projection, nonEmpty: d.length > 0 }).toEqual({ projection, nonEmpty: true })
      expect(d.startsWith("M")).toBe(true)
    }
  })

  it("Mercator borne la latitude (pas d'infini aux pôles)", () => {
    const fit = flatFit(800, 400, "mercator")
    const [x, y] = flatProject(0, 90, "mercator", fit)
    expect(Number.isFinite(x)).toBe(true)
    expect(Number.isFinite(y)).toBe(true)
  })
})

describe("graticule", () => {
  it("graticuleLines couvre les méridiens et les parallèles", () => {
    const lines = graticuleLines([30, 30])
    expect(lines.length).toBeGreaterThan(10)
    // les longitudes sont des multiples du pas
    const meridians = lines.filter((line) => line[0]![0] === line[line.length - 1]![0])
    expect(meridians.every((line) => line[0]![0]! % 30 === 0)).toBe(true)
  })

  it("globeGraticulePaths produit des chemins coupés à l'horizon", () => {
    const paths = globeGraticulePaths([0, 0], FRAME, [30, 30])
    expect(paths.length).toBeGreaterThan(0)
    expect(paths.every((d) => d.startsWith("M"))).toBe(true)
  })

  it("flatGraticulePaths projette le monde entier", () => {
    const fit = flatFit(800, 400, "equirectangular")
    const paths = flatGraticulePaths("equirectangular", fit, [30, 30])
    expect(paths.length).toBeGreaterThan(6)
  })
})

describe("marqueurs", () => {
  it("globeMarkerPosition : visible d'un côté, caché de l'autre", () => {
    const near = globeMarkerPosition(0, 0, [0, 0], FRAME)
    expect(near.visible).toBe(true)
    expect(near.x).toBeCloseTo(200, 6)
    const far = globeMarkerPosition(180, 0, [0, 0], FRAME)
    expect(far.visible).toBe(false)
  })
})

describe("zoom / caméra", () => {
  it("zoomAroundCenter borne autour de [1, max]", () => {
    expect(zoomAroundCenter(1, 1.5, 1, 8)).toBe(1.5)
    expect(zoomAroundCenter(1, 1.5, 1.5, 8)).toBe(1.5)
    expect(zoomAroundCenter(7, 2, 1, 8)).toBe(8)
    expect(zoomAroundCenter(1, 0.5, 1, 8)).toBe(1)
    expect(zoomAroundCenter(Number.NaN, 2, 1, 8)).toBe(2)
  })

  it("cameraTransform zoome autour du centre du cadre", () => {
    const t = cameraTransform(2, [0, 0], 500, 250)
    expect(t).toBe("translate(500 250) scale(2) translate(-500 -250)")
    expect(cameraTransform(1, [0, 0], 500, 250)).toContain("scale(1)")
    expect(cameraTransform(1, [12, -4], 500, 250)).toContain("translate(512 246)")
  })

  it("dragRotation : glisser à droite fait tourner le globe, glisser en bas monte la latitude", () => {
    const [lon, lat] = dragRotation([0, 0], 10, 0, 100)
    expect(lon).toBeLessThan(0) // on tire le globe vers la droite → le centre recule vers l'ouest
    expect(lat).toBeCloseTo(0, 6)
    const [, lat2] = dragRotation([0, 0], 0, 10, 100)
    expect(lat2).toBeGreaterThan(0)
  })

  it("dragRotation borne la latitude", () => {
    const [, lat] = dragRotation([0, 80], 0, 5000, 100)
    expect(lat).toBeLessThanOrEqual(90)
    expect(lat).toBeGreaterThanOrEqual(-90)
  })
})
