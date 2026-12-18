// Tests unitaires de la logique pure de QIndexBar (`lib/indexBar.ts`).
import { describe, expect, it } from "bun:test"
import {
  defaultIndexList,
  indexBarIndexAtY,
  indexBarScrollTop,
  indexBarSidebarPosition,
  indexKey,
  normalizeIndexList,
  pickIndexAnchor,
} from "./indexBar"

describe("defaultIndexList", () => {
  it("donne A–Z (26 lettres, la liste est neuve à chaque appel)", () => {
    expect(defaultIndexList()).toHaveLength(26)
    expect(defaultIndexList()[0]).toBe("A")
    expect(defaultIndexList()[25]).toBe("Z")
    const a = defaultIndexList()
    a.push("?")
    expect(defaultIndexList()).toHaveLength(26)
  })
})

describe("indexKey", () => {
  it("normalise en chaîne trimmée (nombre et chaîne se comparent)", () => {
    expect(indexKey(1)).toBe("1")
    expect(indexKey(" A ")).toBe("A")
  })
})

describe("normalizeIndexList", () => {
  it("écarte vides / non finis, dédoublonne, garde l'ordre", () => {
    expect(normalizeIndexList(["A", " ", "", "B", "A", "C"])).toEqual(["A", "B", "C"])
    expect(normalizeIndexList([2, 1, 2, Number.NaN, 3])).toEqual([2, 1, 3])
    expect(normalizeIndexList([" A ", "A"])).toEqual(["A"])
  })

  it("undefined / null → A–Z ; [] reste vide", () => {
    expect(normalizeIndexList(undefined)).toHaveLength(26)
    expect(normalizeIndexList(null)).toHaveLength(26)
    expect(normalizeIndexList([])).toEqual([])
  })

  it("accepte les nombres (index-list numérique)", () => {
    expect(normalizeIndexList([1, 2, 3])).toEqual([1, 2, 3])
  })
})

describe("pickIndexAnchor", () => {
  it("renvoie la dernière ancre au-dessus de la ligne d'accroche", () => {
    // tops relatifs au bord haut visible ; ligne d'accroche à 0
    expect(pickIndexAnchor([-300, -120, 40, 260], 0)).toBe(1)
    expect(pickIndexAnchor([0, 40, 260], 0)).toBe(0)
  })

  it("tolère la ligne d'accroche décalée (offset sticky)", () => {
    expect(pickIndexAnchor([-300, 60, 200], 60 + 1)).toBe(1)
  })

  it("aucune ancre atteinte → -1", () => {
    expect(pickIndexAnchor([40, 200, 400], 0)).toBe(-1)
    expect(pickIndexAnchor([], 0)).toBe(-1)
  })

  it("en bas de page, la dernière ancre existante l'emporte", () => {
    expect(pickIndexAnchor([-300, -120, 40, 260], 0, true)).toBe(3)
    expect(pickIndexAnchor([-300, -120, 40], 0, true)).toBe(2)
  })

  it("une ancre introuvable (Infinity) est ignorée", () => {
    expect(pickIndexAnchor([-300, Number.POSITIVE_INFINITY, 40], 0)).toBe(0)
    expect(pickIndexAnchor([Number.POSITIVE_INFINITY], 0, true)).toBe(-1)
  })
})

describe("indexBarIndexAtY", () => {
  const rects = [
    { top: 100, bottom: 118 },
    { top: 118, bottom: 136 },
    { top: 136, bottom: 154 },
  ]

  it("renvoie l'entrée sous le doigt", () => {
    expect(indexBarIndexAtY(rects, 100)).toBe(0)
    expect(indexBarIndexAtY(rects, 110)).toBe(0)
    expect(indexBarIndexAtY(rects, 125)).toBe(1)
    expect(indexBarIndexAtY(rects, 150)).toBe(2)
  })

  it("clamp au-dessus / en dessous (le doigt peut sortir de la barre)", () => {
    expect(indexBarIndexAtY(rects, 20)).toBe(0)
    expect(indexBarIndexAtY(rects, 900)).toBe(2)
  })

  it("interstice → entrée suivante", () => {
    expect(indexBarIndexAtY([{ top: 100, bottom: 110 }, { top: 130, bottom: 140 }], 120)).toBe(1)
  })

  it("liste vide ou y illisible → -1", () => {
    expect(indexBarIndexAtY([], 100)).toBe(-1)
    expect(indexBarIndexAtY(rects, Number.NaN)).toBe(-1)
  })
})

describe("indexBarScrollTop", () => {
  it("fenêtre : scroll actuel + haut de l'ancre − offset", () => {
    expect(indexBarScrollTop({ anchorTop: 300, scrollTop: 200, offset: 0 })).toBe(500)
    expect(indexBarScrollTop({ anchorTop: 300, scrollTop: 200, offset: 44 })).toBe(456)
  })

  it("conteneur : position relative à son bord haut", () => {
    expect(
      indexBarScrollTop({ anchorTop: 160, viewportTop: 100, scrollTop: 40, offset: 0 }),
    ).toBe(100)
  })

  it("borné à 0 et au scroll maximum", () => {
    expect(indexBarScrollTop({ anchorTop: -250, scrollTop: 0 })).toBe(0)
    expect(indexBarScrollTop({ anchorTop: 900, scrollTop: 0, maxScroll: 500 })).toBe(500)
  })

  it("entrée illisible → 0", () => {
    expect(indexBarScrollTop({ anchorTop: Number.NaN })).toBe(0)
  })
})

describe("indexBarSidebarPosition", () => {
  const viewport = { width: 1000, height: 800 }

  it("centre sur la partie visible du conteneur, au bord droit", () => {
    // conteneur de 200 à 600 (centre 400), bord droit 800 → 1000 − 800 + 12
    expect(
      indexBarSidebarPosition({ top: 200, bottom: 600, left: 100, right: 800 }, viewport),
    ).toEqual({ top: 400, height: 400, right: 212 })
  })

  it("placement left → collé au bord gauche du conteneur", () => {
    expect(
      indexBarSidebarPosition({ top: 200, bottom: 600, left: 100, right: 800 }, viewport, "left"),
    ).toEqual({ top: 400, height: 400, left: 112 })
  })

  it("conteneur qui dépasse la fenêtre → on intersecte", () => {
    // top −200 → visible à partir de 0 ; bottom 1200 → visible jusqu'à 800
    expect(
      indexBarSidebarPosition({ top: -200, bottom: 1200, left: 0, right: 400 }, viewport),
    ).toEqual({ top: 400, height: 800, right: 612 })
  })

  it("zone visible trop courte → null (barre masquée)", () => {
    expect(
      indexBarSidebarPosition({ top: 760, bottom: 800, left: 0, right: 400 }, viewport),
    ).toBeNull()
    expect(
      indexBarSidebarPosition({ top: -80, bottom: -20, left: 0, right: 400 }, viewport),
    ).toBeNull()
  })

  it("valeurs illisibles → null", () => {
    expect(
      indexBarSidebarPosition({ top: Number.NaN, bottom: 600, left: 0, right: 400 }, viewport),
    ).toBeNull()
  })
})
