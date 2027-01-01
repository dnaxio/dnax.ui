// Tests unitaires de la logique pure de QHeatmap (`lib/heatmap.ts`).
import { describe, expect, it } from "bun:test"
import {
  buildHeatmap,
  completeHeatmapData,
  createLoadingHeatmap,
  HEATMAP_COLOR_THEMES,
  heatmapAddDays,
  heatmapColorFor,
  heatmapDayDiff,
  heatmapDayStart,
  heatmapEndOfWeek,
  heatmapLabels,
  heatmapLoadingMonthLabels,
  heatmapMaxValue,
  heatmapMonthLabels,
  heatmapPalette,
  heatmapRange,
  heatmapStartOfWeek,
  heatmapTooltipText,
  heatmapTotal,
  heatmapWeekdayLabels,
} from "./heatmap"

/** Minuit local d'une date (mois 1-based pour lire les tests). */
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime()
const DAY = 86_400_000

describe("heatmapPalette", () => {
  it("green par défaut, thème intégré sinon", () => {
    expect(heatmapPalette().active).toEqual([...HEATMAP_COLOR_THEMES.green])
    expect(heatmapPalette({ colorTheme: "blue" }).active).toEqual([...HEATMAP_COLOR_THEMES.blue])
  })

  it("activeColors prioritaire sur colorTheme, minimumColor trimmé", () => {
    const p = heatmapPalette({ colorTheme: "red", activeColors: ["#111", "#222"], minimumColor: " #eee " })
    expect(p).toEqual({ empty: "#eee", active: ["#111", "#222"] })
  })

  it("sans minimumColor → pas de clé empty (le CSS décide)", () => {
    expect("empty" in heatmapPalette()).toBe(false)
    expect("empty" in heatmapPalette({ minimumColor: "   " })).toBe(false)
  })

  it("activeColors vide → repli sur le thème", () => {
    expect(heatmapPalette({ colorTheme: "purple", activeColors: [] }).active).toEqual([...HEATMAP_COLOR_THEMES.purple])
  })
})

describe("dates", () => {
  it("heatmapDayStart → minuit local", () => {
    const ts = new Date(2026, 5, 15, 13, 45, 30).getTime()
    expect(heatmapDayStart(ts)).toBe(day(2026, 6, 15))
  })

  it("heatmapDayDiff compte en jours calendaires (même à travers un changement d'heure)", () => {
    // mars 2026 : changement d'heure US le 8 mars ; juillet (heure d'été) → novembre
    expect(heatmapDayDiff(day(2026, 3, 9), day(2026, 3, 8))).toBe(1)
    expect(heatmapDayDiff(day(2026, 7, 1), day(2026, 3, 1))).toBe(122)
  })

  it("heatmapAddDays conserve minuit", () => {
    expect(heatmapAddDays(day(2026, 12, 31), 1)).toBe(day(2027, 1, 1))
    expect(heatmapAddDays(day(2026, 3, 1), -1)).toBe(day(2026, 2, 28))
  })

  it("heatmapStartOfWeek / heatmapEndOfWeek suivent firstDayOfWeek", () => {
    // 2026-01-07 est un mercredi
    expect(heatmapStartOfWeek(day(2026, 1, 7), 1)).toBe(day(2026, 1, 5)) // lundi
    expect(heatmapStartOfWeek(day(2026, 1, 7), 0)).toBe(day(2026, 1, 4)) // dimanche
    expect(heatmapEndOfWeek(day(2026, 1, 7), 1)).toBe(day(2026, 1, 11)) // dimanche
    // un dimanche avec semaine commençant lundi → début = lundi précédent (6 jours avant)
    expect(heatmapStartOfWeek(day(2026, 1, 11), 1)).toBe(day(2026, 1, 5))
  })
})

describe("completeHeatmapData", () => {
  it("comble les jours manquants entre le premier et le dernier à 0", () => {
    const out = completeHeatmapData(
      [
        { timestamp: day(2026, 1, 5), value: 3 }, // lundi
        { timestamp: day(2026, 1, 9), value: 7 }, // vendredi
      ],
      { firstDayOfWeek: 1 },
    )
    // semaine complète du lun 5 au dim 11 : entre les deux = 0, après le dernier = null
    expect(out.map((d) => d.value)).toEqual([3, 0, 0, 0, 7, null, null])
  })

  it("les jours de début / fin de semaine autour des données restent null", () => {
    // données du mercredi 7 au jeudi 8 (semaine lun 5 → dim 11)
    const out = completeHeatmapData(
      [
        { timestamp: day(2026, 1, 7), value: 1 },
        { timestamp: day(2026, 1, 8), value: 2 },
      ],
      { firstDayOfWeek: 1 },
    )
    expect(out.map((d) => d.value)).toEqual([null, null, 1, 2, null, null, null])
    expect(out[0]!.timestamp).toBe(day(2026, 1, 5))
  })

  it("fillCalendarLeading remplace les jours d'avant par 0", () => {
    const out = completeHeatmapData(
      [
        { timestamp: day(2026, 1, 7), value: 1 },
        { timestamp: day(2026, 1, 8), value: 2 },
      ],
      { firstDayOfWeek: 1, fillCalendarLeading: true },
    )
    expect(out.map((d) => d.value)).toEqual([0, 0, 1, 2, null, null, null])
  })

  it("trie, dédoublonne par jour (dernière valeur gagnante) et garde le timestamp fourni", () => {
    const out = completeHeatmapData(
      [
        { timestamp: day(2026, 1, 6) + 3600_000, value: 5 },
        { timestamp: day(2026, 1, 5), value: 1 },
        { timestamp: day(2026, 1, 6) + 7200_000, value: 9 },
      ],
      { firstDayOfWeek: 1 },
    )
    expect(out[0]!.value).toBe(1)
    expect(out[1]!.value).toBe(9)
    expect(out[1]!.timestamp).toBe(day(2026, 1, 6) + 7200_000)
  })

  it("liste vide / absente → []", () => {
    expect(completeHeatmapData([])).toEqual([])
    expect(completeHeatmapData(undefined)).toEqual([])
    expect(completeHeatmapData(null)).toEqual([])
  })

  it("respecte firstDayOfWeek = 0 (dimanche en premier)", () => {
    // 7 janvier 2026 mercredi ; semaine dim 4 → sam 10
    const out = completeHeatmapData([{ timestamp: day(2026, 1, 7), value: 1 }], { firstDayOfWeek: 0 })
    expect(out).toHaveLength(7)
    expect(out[0]!.timestamp).toBe(day(2026, 1, 4))
  })
})

describe("heatmapMaxValue", () => {
  it("max des valeurs positives, 0 sinon", () => {
    expect(heatmapMaxValue([{ timestamp: 0, value: 3 }, { timestamp: 1, value: 9 }, { timestamp: 2, value: null }])).toBe(9)
    expect(heatmapMaxValue([{ timestamp: 0, value: -2 }])).toBe(0)
    expect(heatmapMaxValue([])).toBe(0)
  })
})

describe("heatmapColorFor", () => {
  const palette = { active: ["c1", "c2", "c3", "c4"], empty: "e0" }

  it("vide / 0 / négatif / max nul → couleur du vide", () => {
    expect(heatmapColorFor(palette, 0, 10)).toBe("e0")
    expect(heatmapColorFor(palette, null, 10)).toBe("e0")
    expect(heatmapColorFor(palette, -3, 10)).toBe("e0")
    expect(heatmapColorFor(palette, 4, 0)).toBe("e0")
  })

  it("paliers par quart du maximum (ceil)", () => {
    expect(heatmapColorFor(palette, 1, 40)).toBe("c1")
    expect(heatmapColorFor(palette, 10, 40)).toBe("c1")
    expect(heatmapColorFor(palette, 11, 40)).toBe("c2")
    expect(heatmapColorFor(palette, 20, 40)).toBe("c2")
    expect(heatmapColorFor(palette, 21, 40)).toBe("c3")
    expect(heatmapColorFor(palette, 40, 40)).toBe("c4")
  })

  it("valeur > max → dernier palier ; sans couleur de vide → undefined", () => {
    expect(heatmapColorFor(palette, 99, 40)).toBe("c4")
    expect(heatmapColorFor({ active: ["c1"] }, 0, 10)).toBeUndefined()
  })
})

describe("buildHeatmap", () => {
  it("place chaque jour à sa ligne (jour de semaine) et sa colonne (semaine)", () => {
    const layout = buildHeatmap(
      [
        { timestamp: day(2026, 1, 5), value: 4 }, // lundi
        { timestamp: day(2026, 1, 7), value: 8 }, // mercredi
        { timestamp: day(2026, 1, 12), value: 2 }, // lundi suivant
      ],
      { firstDayOfWeek: 1 },
    )
    expect(layout.columns).toBe(2)
    expect(layout.cells).toHaveLength(14)
    const monday = layout.cells.find((c) => c.timestamp === day(2026, 1, 5))!
    const wednesday = layout.cells.find((c) => c.timestamp === day(2026, 1, 7))!
    const nextMonday = layout.cells.find((c) => c.timestamp === day(2026, 1, 12))!
    expect([monday.rowIndex, monday.colIndex]).toEqual([0, 0])
    expect([wednesday.rowIndex, wednesday.colIndex]).toEqual([2, 0])
    expect([nextMonday.rowIndex, nextMonday.colIndex]).toEqual([0, 1])
    expect(wednesday.color).toBeDefined()
  })

  it("les cases vides (null) n'ont pas de couleur et gardent leur position", () => {
    // données uniquement le mercredi 7 janvier → les jours précédents (lun, mar) sont null
    const layout = buildHeatmap([{ timestamp: day(2026, 1, 7), value: 5 }], { firstDayOfWeek: 1 })
    expect(layout.columns).toBe(1)
    const empties = layout.cells.filter((c) => c.value === null)
    // avant la donnée : lundi, mardi ; après : jeudi → dimanche
    expect(empties.map((c) => c.rowIndex)).toEqual([0, 1, 3, 4, 5, 6])
    expect(empties.every((c) => c.color === undefined)).toBe(true)
  })

  it("firstDayOfWeek = 0 décale les lignes (dimanche = ligne 0)", () => {
    const layout = buildHeatmap([{ timestamp: day(2026, 1, 7), value: 5 }], { firstDayOfWeek: 0 })
    const wed = layout.cells.find((c) => c.value === 5)!
    expect(wed.rowIndex).toBe(3) // dim, lun, mar, mer
  })

  it("applique la palette : thème, couleurs explicites, minimumColor", () => {
    const layout = buildHeatmap(
      [
        { timestamp: day(2026, 1, 5), value: 0 },
        { timestamp: day(2026, 1, 6), value: 10 },
      ],
      { colorTheme: "blue", minimumColor: "#eee" },
    )
    const zero = layout.cells.find((c) => c.value === 0)!
    expect(zero.color).toBe("#eee")
    expect(layout.palette.active).toEqual([...HEATMAP_COLOR_THEMES.blue])
  })

  it("données vides → grille vide", () => {
    expect(buildHeatmap([])).toMatchObject({ cells: [], columns: 0, maxValue: 0 })
  })
})

describe("heatmapMonthLabels", () => {
  it("étiquette les mois assez longs et leur donne la colonne de départ + la portée", () => {
    // 1er janvier 2026 (jeudi) → 31 décembre 2026 (jeudi), semaines lun → dim
    const data = []
    for (let d = day(2026, 1, 1); d <= day(2026, 12, 31); d = heatmapAddDays(d, 1)) {
      data.push({ timestamp: d, value: 1 })
    }
    const layout = buildHeatmap(data, { firstDayOfWeek: 1 })
    const labels = heatmapMonthLabels(layout.cells, layout.columns, "en-US")

    expect(labels.length).toBeGreaterThanOrEqual(11)
    // premier et dernier couverts, pas de chevauchement
    let prevEnd = -1
    for (const l of labels) {
      expect(l.start).toBeGreaterThan(prevEnd)
      expect(l.span).toBeGreaterThan(0)
      prevEnd = l.start + l.span - 1
    }
    expect(labels.some((l) => l.label === "Jan")).toBe(true)
    expect(labels.every((l) => l.start >= 0 && l.start + l.span <= layout.columns)).toBe(true)
  })

  it("filtre les mois trop courts (minWeeks)", () => {
    // 2 semaines seulement en janvier → un seul mois concerné
    const layout = buildHeatmap(
      [
        { timestamp: day(2026, 1, 5), value: 1 },
        { timestamp: day(2026, 1, 18), value: 1 },
      ],
      { firstDayOfWeek: 1 },
    )
    expect(heatmapMonthLabels(layout.cells, layout.columns, "en-US", 3)).toEqual([])
    expect(heatmapMonthLabels(layout.cells, layout.columns, "en-US", 1)).toHaveLength(1)
  })

  it("grille vide → []", () => {
    expect(heatmapMonthLabels([], 0, "en-US")).toEqual([])
  })
})

describe("heatmapLoadingMonthLabels", () => {
  it("12 mois contigus qui couvrent les 53 colonnes", () => {
    const labels = heatmapLoadingMonthLabels("en-US")
    expect(labels).toHaveLength(12)
    expect(labels[0]!.start).toBe(0)
    let prevEnd = -1
    for (const l of labels) {
      expect(l.start).toBe(prevEnd + 1)
      prevEnd = l.start + l.span - 1
    }
    expect(prevEnd + 1).toBe(53)
    expect(labels[0]!.label).toBe("Jan")
  })
})

describe("heatmapWeekdayLabels", () => {
  it("une ligne sur deux (1, 3, 5), selon firstDayOfWeek", () => {
    expect(heatmapWeekdayLabels("en-US", 1)).toEqual([null, "Tue", null, "Thu", null, "Sat", null])
    expect(heatmapWeekdayLabels("en-US", 0)).toEqual([null, "Mon", null, "Wed", null, "Fri", null])
  })

  it("everyOther=false → les 7 libellés", () => {
    expect(heatmapWeekdayLabels("en-US", 1, false)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])
  })

  it("suit la langue (fr)", () => {
    const fr = heatmapWeekdayLabels("fr-FR", 1)
    expect(fr[1]).toBe("Mar")
    expect(fr[5]).toBe("Sam")
  })
})

describe("libellés & infobulle", () => {
  it("heatmapLabels par langue", () => {
    expect(heatmapLabels("en")).toEqual({ less: "Less", more: "More", total: "Total", empty: "No data" })
    expect(heatmapLabels("fr")).toEqual({ less: "Moins", more: "Plus", total: "Total", empty: "Aucune donnée" })
    expect(heatmapLabels("xx" as any)).toEqual(heatmapLabels("en"))
  })

  it("heatmapTooltipText : date + valeur, date seule si null", () => {
    const ts = day(2026, 12, 18)
    expect(heatmapTooltipText({ timestamp: ts, value: 12 }, "en-US")).toContain("2026")
    expect(heatmapTooltipText({ timestamp: ts, value: 12 }, "en-US")).toContain("— 12")
    expect(heatmapTooltipText({ timestamp: ts, value: null }, "en-US")).not.toContain("—")
  })
})

describe("heatmapTotal / heatmapRange / createLoadingHeatmap", () => {
  it("somme les valeurs positives", () => {
    expect(
      heatmapTotal([
        { timestamp: 1, value: 3, rowIndex: 0, colIndex: 0 },
        { timestamp: 2, value: null, rowIndex: 1, colIndex: 0 },
        { timestamp: 3, value: 4, rowIndex: 2, colIndex: 0 },
      ]),
    ).toBe(7)
  })

  it("borne les dates sur les cases non nulles", () => {
    expect(
      heatmapRange([
        { timestamp: 100, value: null, rowIndex: 0, colIndex: 0 },
        { timestamp: 200, value: 0, rowIndex: 1, colIndex: 0 },
        { timestamp: 300, value: 5, rowIndex: 2, colIndex: 0 },
      ]),
    ).toEqual({ from: 200, to: 300 })
    expect(heatmapRange([])).toBeNull()
  })

  it("grille de chargement : 7 lignes × colonnes", () => {
    const cells = createLoadingHeatmap(10)
    expect(cells).toHaveLength(70)
    expect(cells.every((c) => c.value === 0 && c.color === undefined)).toBe(true)
    expect(createLoadingHeatmap().length).toBe(53 * 7)
  })
})

// Un garde-fou : un jour aléatoire du calendrier doit retomber sur la bonne ligne
describe("cohérence des positions sur une année", () => {
  it("rowIndex correspond au jour de la semaine pour chaque case non nulle", () => {
    const data = []
    for (let d = day(2025, 12, 15); d <= day(2026, 12, 18); d = heatmapAddDays(d, 1)) {
      data.push({ timestamp: d, value: 1 })
    }
    const layout = buildHeatmap(data, { firstDayOfWeek: 1 })
    for (const cell of layout.cells) {
      if (cell.value === null) continue
      expect(cell.rowIndex).toBe((new Date(cell.timestamp).getDay() + 6) % 7) // lundi = 0
    }
    expect(layout.columns).toBe(Math.ceil(layout.cells.length / 7))
    expect(layout.cells.length % 7).toBe(0)
  })
})

describe("intégrité des thèmes", () => {
  it("chaque thème a 4 couleurs distinctes", () => {
    for (const colors of Object.values(HEATMAP_COLOR_THEMES)) {
      expect(colors).toHaveLength(4)
      expect(new Set(colors).size).toBe(4)
    }
  })
})

// (garde un `DAY` utilisé pour d'éventuels calculs de plage)
void DAY

describe("nouvelles options (config bklit adaptée)", () => {
  it("levelColors : 5 entrées [vide, niveau 1 … 4], prioritaire sur minimumColor/activeColors", () => {
    const p = heatmapPalette({
      colorTheme: "red",
      activeColors: ["#111", "#222"],
      minimumColor: "#eee",
      levelColors: ["#000", "#111", "#222", "#333", "#444"],
    })
    expect(p).toEqual({ empty: "#000", active: ["#111", "#222", "#333", "#444"] })
  })

  it("levelColors incomplet (< 5) → ignoré, repli sur le thème", () => {
    const p = heatmapPalette({ colorTheme: "blue", levelColors: ["#000", "#111"] })
    expect(p.active).toEqual([...HEATMAP_COLOR_THEMES.blue])
    expect("empty" in p).toBe(false)
  })

  it("thèmes yellow et violet (4 paliers distincts)", () => {
    for (const name of ["yellow", "violet"] as const) {
      expect(HEATMAP_COLOR_THEMES[name]).toHaveLength(4)
      expect(new Set(HEATMAP_COLOR_THEMES[name]).size).toBe(4)
    }
  })

  it("buildHeatmap passe levelColors à la palette et colore les cases", () => {
    const layout = buildHeatmap([{ timestamp: day(2026, 1, 5), value: 0 }, { timestamp: day(2026, 1, 6), value: 10 }], {
      levelColors: ["#eee", "#a", "#b", "#c", "#d"],
    })
    expect(layout.palette.empty).toBe("#eee")
    expect(layout.cells.find((c) => c.value === 0)!.color).toBe("#eee")
    expect(layout.cells.find((c) => c.value === 10)!.color).toBe("#d")
  })

  it("tickFilter : odd (défaut), even, all", () => {
    const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].slice(0, 7)
    expect(heatmapWeekdayLabels("en-US", 1, "odd").filter(Boolean)).toEqual(["Tue", "Thu", "Sat"])
    expect(heatmapWeekdayLabels("en-US", 1, "even").filter(Boolean)).toEqual(["Mon", "Wed", "Fri", "Sun"])
    expect(heatmapWeekdayLabels("en-US", 1, "all").filter(Boolean)).toEqual(names)
    expect(heatmapWeekdayLabels("en-US", 1)).toEqual(heatmapWeekdayLabels("en-US", 1, "odd"))
  })

  it("labelFormat : initial → une lettre", () => {
    expect(heatmapWeekdayLabels("en-US", 1, "all", "initial")).toEqual(["M", "T", "W", "T", "F", "S", "S"])
    expect(heatmapWeekdayLabels("en-US", 1, "odd", "initial")).toEqual([null, "T", null, "T", null, "S", null])
  })
})
