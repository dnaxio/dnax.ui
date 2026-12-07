import { describe, expect, it } from "bun:test"
import {
  LABEL_CONTENT_SELECTOR,
  LABEL_INSET_DEFAULT,
  labelInsetFromRects,
  labelStyle,
} from "./fieldLabel"

describe("labelInsetFromRects — alignement du label « inside »", () => {
  it("colle au début du contenu, bordure gauche exclue", () => {
    // contrôle à 40, bordure 1px, contenu à 53 → 53 - 40 - 1 = 12
    expect(labelInsetFromRects(53, 40, 1)).toBe(12)
    // avec une icône de 20px + gaps : le contenu commence 26px plus loin
    expect(labelInsetFromRects(79, 40, 1)).toBe(38)
  })

  it("jamais moins que le minimum (contenu collé au bord)", () => {
    expect(labelInsetFromRects(41, 40, 1)).toBe(LABEL_INSET_DEFAULT)
    expect(labelInsetFromRects(40, 40)).toBe(LABEL_INSET_DEFAULT)
    expect(labelInsetFromRects(53, 40, 1, 0)).toBe(12)
  })

  it("arrondit au pixel (rects fractionnaires)", () => {
    expect(labelInsetFromRects(66.4, 40, 1)).toBe(25)
    expect(labelInsetFromRects(66.6, 40, 1)).toBe(26)
  })

  it("le sélecteur de contenu couvre tous les champs (après prepend/icône/flag)", () => {
    for (const selector of [
      ".q-field__native",
      ".q-select__display",
      ".q-select__chip",
      ".q-input-tag__chip",
      ".q-country-picker__label",
    ]) {
      expect({ selector, present: LABEL_CONTENT_SELECTOR.includes(selector) }).toEqual({
        selector,
        present: true,
      })
    }
  })

  it("labelStyle : largeur bornée pour que le fond ne couvre que le texte", () => {
    expect(labelStyle(12)).toEqual({ left: "12px", maxWidth: "calc(100% - 24px)" })
    expect(labelStyle(40)).toEqual({ left: "40px", maxWidth: "calc(100% - 52px)" })
    // Le label n'a jamais de `right` : il épouse son texte (encoche = texte + padding)
    expect("right" in labelStyle(40)).toBe(false)
  })
})
