// Tests unitaires de la logique pure de QKpi (`lib/kpi.ts`).
import { describe, expect, it } from "bun:test"
import {
  kpiDecimal,
  kpiLabels,
  kpiLastValue,
  kpiProgress,
  kpiSparkline,
  kpiTrendSpoken,
  kpiTrendState,
  kpiTrendText,
} from "./kpi"

describe("kpiTrendState", () => {
  it("hausse avec goodDirection up → good ; baisse → bad", () => {
    expect(kpiTrendState(7.8)).toEqual({ flat: false, rising: true, tone: "good" })
    expect(kpiTrendState(-8.4)).toEqual({ flat: false, rising: false, tone: "bad" })
  })

  it("goodDirection down inverse la lecture (churn, latence)", () => {
    expect(kpiTrendState(-8.4, "down")).toEqual({ flat: false, rising: false, tone: "good" })
    expect(kpiTrendState(7.8, "down")).toEqual({ flat: false, rising: true, tone: "bad" })
  })

  it("goodDirection none → neutral quelle que soit la direction", () => {
    expect(kpiTrendState(2.2, "none").tone).toBe("neutral")
    expect(kpiTrendState(-2.2, "none").tone).toBe("neutral")
    expect(kpiTrendState(2.2, "none").rising).toBe(true)
  })

  it("sous le seuil → flat (pas de mouvement)", () => {
    expect(kpiTrendState(0.2, "up", 0.5)).toEqual({ flat: true, rising: false, tone: "flat" })
    expect(kpiTrendState(-0.5, "down", 0.5).flat).toBe(true)
    expect(kpiTrendState(0.6, "up", 0.5).flat).toBe(false)
  })

  it("zéro et valeurs illisibles → flat", () => {
    expect(kpiTrendState(0)).toEqual({ flat: true, rising: false, tone: "flat" })
    expect(kpiTrendState(Number.NaN).tone).toBe("flat")
    expect(kpiTrendState(Number.POSITIVE_INFINITY).tone).toBe("flat")
  })
})

describe("kpiDecimal / kpiTrendText", () => {
  it("décimale localisée (point en, virgule en fr)", () => {
    expect(kpiDecimal(7.84)).toBe("7.8")
    expect(kpiDecimal(-8.4, "fr")).toBe("8,4")
    expect(kpiDecimal(Number.NaN)).toBe("0.0")
  })

  it("texte par défaut : signe explicite + une décimale + %", () => {
    expect(kpiTrendText(7.8)).toBe("+7.8%")
    expect(kpiTrendText(-8.4)).toBe("\u22128.4%") // vrai signe moins
    expect(kpiTrendText(0)).toBe("0.0%")
    expect(kpiTrendText(7.8, "fr")).toBe("+7,8\u00A0%")
    expect(kpiTrendText(-8.4, "fr")).toBe("\u22128,4\u00A0%")
  })
})

describe("kpiTrendSpoken / kpiLabels", () => {
  it("phrase complète en en", () => {
    expect(kpiTrendSpoken(7.8, { caption: "last 30d" })).toBe("Up 7.8 percent, last 30d")
    expect(kpiTrendSpoken(-8.4)).toBe("Down 8.4 percent")
    expect(kpiTrendSpoken(0)).toBe("No change")
  })

  it("phrase complète en fr", () => {
    expect(kpiTrendSpoken(7.8, { caption: "ce mois" }, "fr")).toBe("En hausse de 7,8\u00A0%, ce mois")
    expect(kpiTrendSpoken(-8.4, {}, "fr")).toBe("En baisse de 8,4\u00A0%")
    expect(kpiTrendSpoken(0, {}, "fr")).toBe("Stable")
  })

  it("sous le seuil → No change / Stable", () => {
    expect(kpiTrendSpoken(0.2, { threshold: 0.5 })).toBe("No change")
    expect(kpiTrendSpoken(-0.2, { threshold: 0.5 }, "fr")).toBe("Stable")
  })

  it("libellés par langue avec repli anglais", () => {
    expect(kpiLabels("en").up).toBe("Up")
    expect(kpiLabels("fr").down).toBe("En baisse de")
    expect(kpiLabels("xx" as any)).toEqual(kpiLabels("en"))
  })
})

describe("kpiProgress", () => {
  it("part bornée [0, 1] et pourcentage arrondi", () => {
    expect(kpiProgress(73)).toEqual({ share: 0.73, percent: 73 })
    expect(kpiProgress(150)).toEqual({ share: 1, percent: 100 })
    expect(kpiProgress(-10)).toEqual({ share: 0, percent: 0 })
    expect(kpiProgress(3, 4)).toEqual({ share: 0.75, percent: 75 })
  })

  it("max nul ou illisible → part 0", () => {
    expect(kpiProgress(50, 0)).toEqual({ share: 0, percent: 0 })
    expect(kpiProgress(Number.NaN, 100)).toEqual({ share: 0, percent: 0 })
  })
})

describe("kpiSparkline", () => {
  it("tracé + aire + bornes pour une série", () => {
    const spark = kpiSparkline([2, 4, 3, 6])!
    expect(spark.min).toBe(2)
    expect(spark.max).toBe(6)
    expect(spark.points).toHaveLength(4)
    expect(spark.path.startsWith("M")).toBe(true)
    expect(spark.path).toContain(" C")
    expect(spark.areaPath.endsWith("Z")).toBe(true)
  })

  it("le premier point est à gauche (x=0) et le dernier à droite (x=width)", () => {
    const spark = kpiSparkline([1, 5, 3])!
    expect(spark.points[0]!.x).toBe(0)
    expect(spark.points[2]!.x).toBe(100)
  })

  it("la valeur la plus haute est en haut (y petit), la plus basse en bas", () => {
    const spark = kpiSparkline([1, 5, 3], { height: 40, padding: 4 })!
    expect(spark.points[1]!.y).toBeLessThan(spark.points[0]!.y)
    expect(spark.points[0]!.y).toBe(36) // padding haut/bas de 4
    expect(spark.points[1]!.y).toBe(4)
  })

  it("une seule valeur → point centré horizontalement", () => {
    const spark = kpiSparkline([5], { width: 100, height: 40 })!
    expect(spark.points).toEqual([{ x: 50, y: 20 }])
  })

  it("valeurs égales → ligne horizontale au milieu", () => {
    const spark = kpiSparkline([3, 3, 3], { height: 40, padding: 4 })!
    expect(spark.points.every((p) => p.y === 20)).toBe(true)
  })

  it("ignore les valeurs non finies ; série vide ou illisible → null", () => {
    const spark = kpiSparkline([1, Number.NaN, 5, Number.POSITIVE_INFINITY])!
    expect(spark.points).toHaveLength(2)
    expect(kpiSparkline([])).toBeNull()
    expect(kpiSparkline(undefined)).toBeNull()
    expect(kpiSparkline(null)).toBeNull()
    expect(kpiSparkline([Number.NaN])).toBeNull()
  })

  it("respecte la largeur / hauteur demandées (viewBox)", () => {
    const spark = kpiSparkline([1, 2], { width: 60, height: 20, padding: 2 })!
    expect(spark.points[1]!.x).toBe(60)
    expect(spark.points[1]!.y).toBe(2)
    expect(spark.areaPath).toContain("L60,20")
  })
})

describe("kpiLastValue", () => {
  it("dernière valeur finie de la série", () => {
    expect(kpiLastValue([1, 2, 3])).toBe(3)
    expect(kpiLastValue([1, 2, Number.NaN])).toBe(2)
    expect(kpiLastValue([])).toBeUndefined()
    expect(kpiLastValue(undefined)).toBeUndefined()
  })
})
