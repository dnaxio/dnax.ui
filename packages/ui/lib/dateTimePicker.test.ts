// Tests unitaires de la logique pure de QDateTimePicker (`lib/dateTimePicker.ts`).
import { describe, expect, it } from "bun:test"
import {
  formatDateTime,
  hourValues,
  mergeDateTime,
  minuteValues,
  normalizeTimeParts,
  pad2,
  secondValues,
  startOfDay,
  timePartsOf,
  timeStepValues,
} from "./dateTimePicker"

describe("pad2", () => {
  it("deux chiffres, et 0 pour une valeur illisible", () => {
    expect(pad2(0)).toBe("00")
    expect(pad2(5)).toBe("05")
    expect(pad2(23)).toBe("23")
    expect(pad2(Number.NaN)).toBe("00")
  })
})

describe("normalizeTimeParts", () => {
  it("borne heures (0–23), minutes et secondes (0–59)", () => {
    expect(normalizeTimeParts({ h: 25, m: 70, s: -3 })).toEqual({ h: 23, m: 59, s: 0 })
    expect(normalizeTimeParts({ h: 9, m: 5, s: 7 })).toEqual({ h: 9, m: 5, s: 7 })
    expect(normalizeTimeParts({ h: -1, m: -1, s: -1 })).toEqual({ h: 0, m: 0, s: 0 })
  })

  it("secondes désactivées → toujours 0", () => {
    expect(normalizeTimeParts({ h: 10, m: 30, s: 45 }, false)).toEqual({ h: 10, m: 30, s: 0 })
  })

  it("absente ou illisible → minuit", () => {
    expect(normalizeTimeParts()).toEqual({ h: 0, m: 0, s: 0 })
    expect(normalizeTimeParts(null)).toEqual({ h: 0, m: 0, s: 0 })
    expect(normalizeTimeParts({ h: Number.NaN })).toEqual({ h: 0, m: 0, s: 0 })
  })
})

describe("timePartsOf", () => {
  it("lit heures / minutes / secondes d'une date", () => {
    expect(timePartsOf(new Date(2026, 11, 18, 14, 30, 5))).toEqual({ h: 14, m: 30, s: 5 })
  })

  it("date absente ou invalide → minuit", () => {
    expect(timePartsOf(null)).toEqual({ h: 0, m: 0, s: 0 })
    expect(timePartsOf(undefined)).toEqual({ h: 0, m: 0, s: 0 })
    expect(timePartsOf(new Date(Number.NaN))).toEqual({ h: 0, m: 0, s: 0 })
  })
})

describe("mergeDateTime", () => {
  it("garde le jour et applique l'heure donnée", () => {
    const day = new Date(2026, 11, 18)
    const out = mergeDateTime(day, { h: 14, m: 30, s: 5 })
    expect(out.getFullYear()).toBe(2026)
    expect(out.getMonth()).toBe(11)
    expect(out.getDate()).toBe(18)
    expect(out.getHours()).toBe(14)
    expect(out.getMinutes()).toBe(30)
    expect(out.getSeconds()).toBe(5)
  })

  it("ne modifie pas la date source", () => {
    const day = new Date(2026, 11, 18, 0, 0, 0)
    mergeDateTime(day, { h: 8, m: 15 })
    expect(day.getHours()).toBe(0)
  })

  it("secondes désactivées → secondes à 0", () => {
    const out = mergeDateTime(new Date(2026, 11, 18), { h: 8, m: 5, s: 42 }, false)
    expect(out.getSeconds()).toBe(0)
    expect(out.getMinutes()).toBe(5)
  })

  it("accepte une heure côté minuit", () => {
    const out = mergeDateTime(new Date(2026, 0, 1), { h: 23, m: 59, s: 59 })
    expect(out.getDate()).toBe(1)
    expect(out.getHours()).toBe(23)
    expect(out.getMinutes()).toBe(59)
    expect(out.getSeconds()).toBe(59)
  })
})

describe("startOfDay", () => {
  it("remet l'heure à minuit sans modifier l'objet source", () => {
    const d = new Date(2026, 11, 18, 14, 30, 5)
    const out = startOfDay(d)
    expect([out.getHours(), out.getMinutes(), out.getSeconds()]).toEqual([0, 0, 0])
    expect(d.getHours()).toBe(14)
  })
})

describe("timeStepValues / hourValues / minuteValues / secondValues", () => {
  it("pas de 1 → toutes les valeurs", () => {
    expect(hourValues()).toHaveLength(24)
    expect(hourValues()[0]).toBe(0)
    expect(hourValues()[23]).toBe(23)
    expect(minuteValues()).toHaveLength(60)
    expect(secondValues()).toHaveLength(60)
  })

  it("pas de 15 sur les minutes → 0, 15, 30, 45", () => {
    expect(minuteValues(15)).toEqual([0, 15, 30, 45])
    expect(hourValues(6)).toEqual([0, 6, 12, 18])
  })

  it("ajoute la valeur courante hors pas pour qu'elle reste affichable", () => {
    expect(minuteValues(15, 7)).toEqual([0, 7, 15, 30, 45])
    expect(hourValues(6, 14)).toEqual([0, 6, 12, 14, 18])
  })

  it("valeur courante déjà dans le pas, hors bornes ou illisible → pas de doublon", () => {
    expect(minuteValues(15, 15)).toEqual([0, 15, 30, 45])
    expect(minuteValues(15, 90)).toEqual([0, 15, 30, 45])
    expect(minuteValues(15, Number.NaN)).toEqual([0, 15, 30, 45])
  })

  it("pas illisible ou < 1 → pas de 1 ; count 0 → liste vide", () => {
    expect(timeStepValues(4, 0)).toEqual([0, 1, 2, 3])
    expect(timeStepValues(4, -3)).toEqual([0, 1, 2, 3])
    expect(timeStepValues(4, Number.NaN)).toEqual([0, 1, 2, 3])
    expect(timeStepValues(0, 5)).toEqual([])
    expect(timeStepValues(-5, 1)).toEqual([])
  })
})

describe("formatDateTime", () => {
  it("inclut l'heure sur 24 h (avec ou sans secondes)", () => {
    const d = new Date(2026, 11, 18, 14, 30, 5)
    const en = formatDateTime(d, { locale: "en-US" })
    expect(en).toContain("Dec 18, 2026")
    expect(en).toContain("14:30")
    expect(en.endsWith(":05")).toBe(false)

    const fr = formatDateTime(d, { locale: "fr-FR", withSeconds: true })
    expect(fr).toContain("18")
    expect(fr).toContain("2026")
    expect(fr).toContain("14:30:05")
  })

  it("minuit → 00:xx (jamais 24:xx)", () => {
    const d = new Date(2026, 11, 18, 0, 5, 0)
    expect(formatDateTime(d, { locale: "en-US" })).toContain("00:05")
  })

  it("date invalide → chaîne vide", () => {
    expect(formatDateTime(new Date(Number.NaN), { locale: "en-US" })).toBe("")
  })
})
