// Géométrie pure de la scène isométrique de la landing (aucun DOM, aucun WebGL).
import { describe, expect, it } from "bun:test"
import {
  ISO_COLS,
  ISO_MAX_HEIGHT,
  ISO_ROWS,
  ISO_SPACING,
  ISO_STEP,
  isoAccentMix,
  isoGridSegments,
  isoHeight,
  isoX,
  isoZ,
} from "../app/utils/isoScene"

describe("isoScene — hauteurs de l'îlot", () => {
  it("reste dans [ISO_STEP, ISO_MAX_HEIGHT] et sur le pas de quantification", () => {
    for (let i = 0; i < ISO_COLS; i++) {
      for (let j = 0; j < ISO_ROWS; j++) {
        for (const t of [0, 0.5, 1.7, 3.2, 9.9]) {
          const h = isoHeight(i, j, t)
          expect(h).toBeGreaterThanOrEqual(ISO_STEP)
          expect(h).toBeLessThanOrEqual(ISO_MAX_HEIGHT)
          // multiple du pas (les flottants : on compare au pas près)
          const steps = h / ISO_STEP
          expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6)
        }
      }
    }
  })

  it("le centre est en moyenne plus haut que les coins (retombée radiale)", () => {
    const avg = (points: [number, number][]) => {
      let sum = 0
      let n = 0
      for (let t = 0; t < 4; t += 0.25) {
        for (const [i, j] of points) {
          sum += isoHeight(i, j, t)
          n++
        }
      }
      return sum / n
    }
    const centre = avg([[4, 4]])
    const coins = avg([
      [0, 0],
      [0, 8],
      [8, 0],
      [8, 8],
    ])
    expect(centre).toBeGreaterThan(coins * 1.6)
  })

  it("varie avec le temps (houle animée)", () => {
    const a = isoHeight(4, 4, 0)
    const b = isoHeight(4, 4, 1.5)
    expect(a).not.toBe(b)
  })
})

describe("isoScene — accent et grille", () => {
  it("l'accent est nul en bas et maximal au sommet", () => {
    expect(isoAccentMix(ISO_STEP)).toBe(0)
    expect(isoAccentMix(1.4)).toBe(0)
    expect(isoAccentMix(ISO_MAX_HEIGHT)).toBe(1)
    expect(isoAccentMix(ISO_MAX_HEIGHT + 3)).toBe(1)
    expect(isoAccentMix(3.2)).toBeGreaterThan(0)
    expect(isoAccentMix(3.2)).toBeLessThan(1)
  })

  it("les colonnes sont centrées sur l'origine", () => {
    expect(isoX((ISO_COLS - 1) / 2)).toBe(0)
    expect(isoZ((ISO_ROWS - 1) / 2)).toBe(0)
    expect(isoX(0)).toBe(-isoX(ISO_COLS - 1))
    expect(isoZ(0)).toBe(-isoZ(ISO_ROWS - 1))
    expect(isoX(1) - isoX(0)).toBeCloseTo(ISO_SPACING, 6)
  })

  it("la grille fait cols + rows segments, tous dans le plan du sol", () => {
    const pts = isoGridSegments()
    // 2 points (6 nombres) par segment
    expect(pts.length).toBe((ISO_COLS + ISO_ROWS) * 2 * 3)
    for (let k = 0; k + 5 < pts.length; k += 6) {
      const [x1, y1, z1, x2, y2, z2] = pts.slice(k, k + 6)
      expect(y1).toBe(0)
      expect(y2).toBe(0)
      // chaque segment est parallèle à un axe (x ou z)
      const sameX = Math.abs(x1! - x2!) < 1e-6
      const sameZ = Math.abs(z1! - z2!) < 1e-6
      expect(sameX || sameZ).toBe(true)
      expect(sameX && sameZ).toBe(false)
    }
  })
})
