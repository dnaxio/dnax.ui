// Tests unitaires de la logique pure de QSectionRail (`lib/sectionRail.ts`).
import { describe, expect, it } from "bun:test"
import {
  isScrolledToBottom,
  normalizeSectionRailItems,
  pickActiveSectionIndex,
  SECTION_RAIL_BAR_SIZES,
  sectionRailBarState,
  sectionRailBarWidth,
  sectionRailBox,
  sectionRailScrollTop,
} from "./sectionRail"

describe("normalizeSectionRailItems", () => {
  it("garde id / libellé / niveau, libellé par défaut = id", () => {
    expect(normalizeSectionRailItems([{ id: "intro", label: "Introduction" }, { id: "setup", level: 1 }])).toEqual([
      { id: "intro", label: "Introduction", level: 0 },
      { id: "setup", label: "setup", level: 1 },
    ])
  })

  it("accepte des chaînes (id seul)", () => {
    expect(normalizeSectionRailItems(["intro", "setup"])).toEqual([
      { id: "intro", label: "intro", level: 0 },
      { id: "setup", label: "setup", level: 0 },
    ])
  })

  it("filtre les entrées vides et dédoublonne par id (premier gagnant)", () => {
    expect(
      normalizeSectionRailItems([
        { id: "a", label: "A" },
        { id: "  " },
        { id: "" },
        { id: "a", label: "A bis" },
        null as any,
        { id: "b", label: "  " },
      ]),
    ).toEqual([
      { id: "a", label: "A", level: 0 },
      { id: "b", label: "b", level: 0 },
    ])
  })

  it("borne le niveau : entier ≥ 0, illisible → 0", () => {
    expect(
      normalizeSectionRailItems([
        { id: "a", level: -3 },
        { id: "b", level: 2.7 },
        { id: "c", level: Number.NaN },
      ]).map((i) => i.level),
    ).toEqual([0, 2, 0])
  })

  it("liste absente ou vide → []", () => {
    expect(normalizeSectionRailItems()).toEqual([])
    expect(normalizeSectionRailItems(null)).toEqual([])
    expect(normalizeSectionRailItems([])).toEqual([])
  })
})

describe("sectionRailBarState", () => {
  it("active = index courant, near = ±1, sinon repos", () => {
    expect(sectionRailBarState(2, 2)).toBe("active")
    expect(sectionRailBarState(1, 2)).toBe("near")
    expect(sectionRailBarState(3, 2)).toBe("near")
    expect(sectionRailBarState(0, 2)).toBe("rest")
    expect(sectionRailBarState(5, 2)).toBe("rest")
  })

  it("aucune active (-1) → toutes au repos", () => {
    expect(sectionRailBarState(0, -1)).toBe("rest")
  })
})

describe("sectionRailBarWidth", () => {
  it("active > near > rest", () => {
    const { active, near, rest } = SECTION_RAIL_BAR_SIZES
    expect(sectionRailBarWidth("active")).toBe(active)
    expect(sectionRailBarWidth("near")).toBe(near)
    expect(sectionRailBarWidth("rest")).toBe(rest)
    expect(active).toBeGreaterThan(near)
    expect(near).toBeGreaterThan(rest)
  })

  it("chaque niveau raccourcit la barre jusqu'au minimum", () => {
    expect(sectionRailBarWidth("rest", 1)).toBe(SECTION_RAIL_BAR_SIZES.rest - SECTION_RAIL_BAR_SIZES.levelStep)
    expect(sectionRailBarWidth("active", 1)).toBeLessThan(sectionRailBarWidth("active", 0))
    expect(sectionRailBarWidth("rest", 99)).toBe(SECTION_RAIL_BAR_SIZES.min)
  })

  it("niveau illisible ou négatif → traité comme 0", () => {
    expect(sectionRailBarWidth("rest", -2)).toBe(SECTION_RAIL_BAR_SIZES.rest)
    expect(sectionRailBarWidth("rest", Number.NaN)).toBe(SECTION_RAIL_BAR_SIZES.rest)
  })
})

describe("pickActiveSectionIndex", () => {
  it("choisit la dernière section dont le haut est au-dessus de la ligne de lecture", () => {
    // pixels relatifs au haut de la vue ; ligne de lecture à 100
    expect(pickActiveSectionIndex([-400, -100, 20, 300], 100)).toBe(2)
    expect(pickActiveSectionIndex([-400, -100, 101, 300], 100)).toBe(1)
    expect(pickActiveSectionIndex([50, 200, 400], 100)).toBe(0)
  })

  it("en bas de page, la dernière section gagne", () => {
    expect(pickActiveSectionIndex([-900, -500, -100], 100, true)).toBe(2)
    expect(pickActiveSectionIndex([50, 200, 400], 100, true)).toBe(2)
  })

  it("section introuvable (Infinity) → ignorée", () => {
    expect(pickActiveSectionIndex([-100, 50, Number.POSITIVE_INFINITY], 100)).toBe(1)
    expect(pickActiveSectionIndex([-100, Number.POSITIVE_INFINITY, 50], 100)).toBe(2)
  })

  it("liste vide → -1", () => {
    expect(pickActiveSectionIndex([], 100)).toBe(-1)
  })
})

describe("isScrolledToBottom", () => {
  it("vrai quand le bas du contenu est atteint (tolérance près)", () => {
    expect(isScrolledToBottom(800, 400, 1200)).toBe(true)
    expect(isScrolledToBottom(798, 400, 1200)).toBe(true) // 1198 ≥ 1200 − 2
    expect(isScrolledToBottom(797, 400, 1200)).toBe(false)
    expect(isScrolledToBottom(795, 400, 1200)).toBe(false)
    expect(isScrolledToBottom(795, 400, 1200, 10)).toBe(true)
  })

  it("faux si le contenu ne déborde pas, ou valeurs illisibles", () => {
    expect(isScrolledToBottom(0, 400, 400)).toBe(false)
    expect(isScrolledToBottom(0, 400, 300)).toBe(false)
    expect(isScrolledToBottom(Number.NaN, 400, 1200)).toBe(false)
  })
})

describe("sectionRailScrollTop", () => {
  it("fenêtre : scroll actuel + haut de la section − offset", () => {
    expect(sectionRailScrollTop({ sectionTop: 300, scrollTop: 200, offset: 16 })).toBe(484)
    expect(sectionRailScrollTop({ sectionTop: 300, scrollTop: 0 })).toBe(300)
  })

  it("conteneur : la position de la section est relative à son bord haut", () => {
    // section à 60px sous le bord haut du conteneur, scroll 40 → cible 40+60-0
    expect(sectionRailScrollTop({ sectionTop: 160, viewportTop: 100, scrollTop: 40, offset: 0 })).toBe(100)
  })

  it("borné à 0 et au scroll maximum", () => {
    expect(sectionRailScrollTop({ sectionTop: -250, scrollTop: 0 })).toBe(0)
    expect(sectionRailScrollTop({ sectionTop: 900, scrollTop: 0, maxScroll: 500 })).toBe(500)
  })

  it("entrée illisible → 0", () => {
    expect(sectionRailScrollTop({ sectionTop: Number.NaN })).toBe(0)
  })
})

describe("sectionRailBox", () => {
  it("prend la partie visible du conteneur", () => {
    expect(sectionRailBox({ top: 100, bottom: 500 }, 800)).toEqual({ top: 100, height: 400 })
    expect(sectionRailBox({ top: -200, bottom: 500 }, 800)).toEqual({ top: 0, height: 500 })
    expect(sectionRailBox({ top: 100, bottom: 1200 }, 800)).toEqual({ top: 100, height: 700 })
  })

  it("retire les marges du chrome flottant (edges)", () => {
    expect(sectionRailBox({ top: -200, bottom: 800 }, 800, { top: 64, bottom: 40 })).toEqual({
      top: 64,
      height: 696,
    })
  })

  it("zone trop courte (< minHeight) → null (rail masqué)", () => {
    expect(sectionRailBox({ top: 720, bottom: 800 }, 800)).toBeNull()
    expect(sectionRailBox({ top: 100, bottom: 180 }, 800)).toBeNull()
    expect(sectionRailBox({ top: -50, bottom: 20 }, 800)).toBeNull()
  })
})
