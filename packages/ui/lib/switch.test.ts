// switch — métrique de QSwitch (piste, pouce, course). Pure : aucun DOM.
import { describe, expect, it } from "bun:test"
import {
  isSwitchSize,
  SWITCH_DENSE_SCALE,
  SWITCH_SIZES,
  switchMetrics,
  type SwitchSize,
} from "./switch"

describe("switch : tailles", () => {
  it("reconnaît sm | md | lg, refuse le reste", () => {
    expect(isSwitchSize("sm")).toBe(true)
    expect(isSwitchSize("md")).toBe(true)
    expect(isSwitchSize("lg")).toBe(true)
    expect(isSwitchSize("xl")).toBe(false)
    expect(isSwitchSize(undefined)).toBe(false)
    expect(isSwitchSize(null)).toBe(false)
  })

  it("une taille absente ou inconnue retombe sur md", () => {
    const md = switchMetrics("md")
    expect(switchMetrics()).toEqual(md)
    expect(switchMetrics(null)).toEqual(md)
    expect(switchMetrics("xl")).toEqual(md)
  })

  it("sm < md < lg en largeur comme en hauteur", () => {
    const { sm, md, lg } = {
      sm: switchMetrics("sm"),
      md: switchMetrics("md"),
      lg: switchMetrics("lg"),
    }
    expect(sm.width).toBeLessThan(md.width)
    expect(md.width).toBeLessThan(lg.width)
    expect(sm.height).toBeLessThan(md.height)
    expect(md.height).toBeLessThan(lg.height)
  })

  it("les dimensions de référence sont celles du tableau SWITCH_SIZES", () => {
    for (const key of Object.keys(SWITCH_SIZES) as SwitchSize[]) {
      const m = switchMetrics(key)
      expect(m.width).toBe(SWITCH_SIZES[key].width)
      expect(m.height).toBe(SWITCH_SIZES[key].height)
    }
  })
})

describe("switch : pouce et course", () => {
  it("le pouce = hauteur − 2 marges, et la course = largeur − hauteur", () => {
    for (const size of ["sm", "md", "lg"] as const) {
      for (const dense of [false, true]) {
        const m = switchMetrics(size, dense)
        expect(m.thumb).toBe(m.height - 2 * m.pad)
        expect(m.travel).toBe(m.width - m.height)
        expect(m.thumb).toBeGreaterThan(0)
        expect(m.travel).toBeGreaterThan(0)
        // le pouce reste dans la piste (marge ≥ 2 px)
        expect(m.pad).toBeGreaterThanOrEqual(2)
        expect(m.width).toBeGreaterThan(m.height)
      }
    }
  })

  it("dense réduit de SWITCH_DENSE_SCALE (arrondi) et gagne sur size", () => {
    const md = switchMetrics("md")
    const dense = switchMetrics("md", true)
    expect(dense.width).toBe(Math.round(md.width * SWITCH_DENSE_SCALE))
    expect(dense.height).toBe(Math.round(md.height * SWITCH_DENSE_SCALE))
    expect(dense.width).toBeLessThan(md.width)
    // dense + lg : c'est lg qui donne la base, dense qui réduit
    const lgDense = switchMetrics("lg", true)
    expect(lgDense.width).toBe(Math.round(SWITCH_SIZES.lg.width * SWITCH_DENSE_SCALE))
    expect(lgDense.width).toBeLessThan(switchMetrics("lg").width)
  })
})
