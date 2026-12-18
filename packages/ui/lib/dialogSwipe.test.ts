// Tests unitaires du geste de fermeture par glissement de QDialog (`swipeable`).
import { describe, expect, it } from "bun:test"
import {
  dialogSwipeCloses,
  dialogSwipeOffset,
  dialogSwipeSpec,
  dialogSwipeTransform,
} from "./dialogSwipe"

describe("dialogSwipeSpec", () => {
  it("suit la position : bas pour bottom/standard, haut pour top, gauche pour left, droite pour right", () => {
    expect(dialogSwipeSpec("bottom")).toEqual({ axis: "y", sign: 1, direction: "down" })
    expect(dialogSwipeSpec("standard")).toEqual({ axis: "y", sign: 1, direction: "down" })
    expect(dialogSwipeSpec(undefined)).toEqual({ axis: "y", sign: 1, direction: "down" })
    expect(dialogSwipeSpec("top")).toEqual({ axis: "y", sign: -1, direction: "up" })
    expect(dialogSwipeSpec("left")).toEqual({ axis: "x", sign: -1, direction: "left" })
    expect(dialogSwipeSpec("right")).toEqual({ axis: "x", sign: 1, direction: "right" })
  })
})

describe("dialogSwipeOffset", () => {
  it("ne compte que le déplacement dans le sens de fermeture", () => {
    const down = dialogSwipeSpec("bottom")
    expect(dialogSwipeOffset(down, 0, 60)).toBe(60)
    expect(dialogSwipeOffset(down, 0, -60)).toBe(0)

    const up = dialogSwipeSpec("top")
    expect(dialogSwipeOffset(up, 0, -60)).toBe(60)
    expect(dialogSwipeOffset(up, 0, 60)).toBe(0)

    const left = dialogSwipeSpec("left")
    expect(dialogSwipeOffset(left, -60, 0)).toBe(60)
    expect(dialogSwipeOffset(left, 60, 0)).toBe(0)

    const right = dialogSwipeSpec("right")
    expect(dialogSwipeOffset(right, 60, 0)).toBe(60)
    expect(dialogSwipeOffset(right, -60, 0)).toBe(0)
  })

  it("ignore l'axe perpendiculaire et protège le non numérique", () => {
    const down = dialogSwipeSpec("bottom")
    expect(dialogSwipeOffset(down, 900, 12)).toBe(12)
    expect(dialogSwipeOffset(down, Number.NaN, Number.NaN)).toBe(0)
  })
})

describe("dialogSwipeTransform", () => {
  it("applique le signe du sens de fermeture sur le bon axe", () => {
    expect(dialogSwipeTransform(dialogSwipeSpec("bottom"), 40)).toBe("translateY(40px)")
    expect(dialogSwipeTransform(dialogSwipeSpec("standard"), 40)).toBe("translateY(40px)")
    expect(dialogSwipeTransform(dialogSwipeSpec("top"), 40)).toBe("translateY(-40px)")
    expect(dialogSwipeTransform(dialogSwipeSpec("left"), 40)).toBe("translateX(-40px)")
    expect(dialogSwipeTransform(dialogSwipeSpec("right"), 40)).toBe("translateX(40px)")
  })

  it("borne à 0 une valeur négative ou illisible", () => {
    expect(dialogSwipeTransform(dialogSwipeSpec("bottom"), -10)).toBe("translateY(0px)")
    expect(dialogSwipeTransform(dialogSwipeSpec("bottom"), Number.NaN)).toBe("translateY(0px)")
  })
})

describe("dialogSwipeCloses", () => {
  it("ferme au-delà du seuil, strictement", () => {
    expect(dialogSwipeCloses(80, 80)).toBe(false)
    expect(dialogSwipeCloses(81, 80)).toBe(true)
    expect(dialogSwipeCloses(0, 80)).toBe(false)
    expect(dialogSwipeCloses(Number.NaN, 80)).toBe(false)
  })
})
