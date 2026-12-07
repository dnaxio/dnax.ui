import { describe, expect, test } from "bun:test"
import {
  TEXTAREA_DEFAULT_ROWS,
  TEXTAREA_MAX_ROWS,
  TEXTAREA_MIN_ROWS,
  textareaRows,
  textareaStats,
} from "./textareaField"

describe("textareaRows > lignes de l'éditeur", () => {
  test("sans configuration : la valeur par défaut", () => {
    expect(textareaRows(undefined, "")).toBe(TEXTAREA_DEFAULT_ROWS)
  })

  test("la configuration de la colonne est respectée", () => {
    expect(textareaRows(5, "")).toBe(5)
    expect(textareaRows(2, "a")).toBe(2)
  })

  test("le contenu agrandit l'éditeur au-delà de la configuration", () => {
    expect(textareaRows(3, "a\nb\nc\nd\ne")).toBe(5)
  })

  test("jamais moins que le minimum", () => {
    expect(textareaRows(1, "")).toBe(TEXTAREA_MIN_ROWS)
    expect(textareaRows(0, "")).toBe(TEXTAREA_DEFAULT_ROWS)
  })

  test("jamais plus que le maximum", () => {
    const long = Array.from({ length: 40 }, (_, i) => `line ${i}`).join("\n")
    expect(textareaRows(undefined, long)).toBe(TEXTAREA_MAX_ROWS)
    expect(textareaRows(99, "")).toBe(TEXTAREA_MAX_ROWS)
  })

  test("valeur non finie ou négative ignorée", () => {
    expect(textareaRows(Number.NaN, "")).toBe(TEXTAREA_DEFAULT_ROWS)
    expect(textareaRows(Number.POSITIVE_INFINITY, "")).toBe(TEXTAREA_DEFAULT_ROWS)
    expect(textareaRows(-4, "")).toBe(TEXTAREA_DEFAULT_ROWS)
  })

  test("CRLF : une ligne CRLF ne compte pas double", () => {
    expect(textareaRows(2, "a\r\nb\r\nc")).toBe(3)
  })

  test("arrondit une valeur décimale", () => {
    expect(textareaRows(4.6, "")).toBe(5)
  })
})

describe("textareaStats > compteurs du dialogue de lecture", () => {
  test("vide : zéro ligne et zéro caractère", () => {
    expect(textareaStats("")).toEqual({ lines: 0, chars: 0 })
    expect(textareaStats(null)).toEqual({ lines: 0, chars: 0 })
  })

  test("compte les lignes et les caractères", () => {
    expect(textareaStats("a\nb\nc")).toEqual({ lines: 3, chars: 5 })
  })

  test("CRLF compté comme un seul saut de ligne", () => {
    expect(textareaStats("a\r\nb")).toEqual({ lines: 2, chars: 3 })
  })

  test("un emoji vaut un caractère (points de code)", () => {
    expect(textareaStats("ok 🎉")).toEqual({ lines: 1, chars: 4 })
  })

  test("ligne vide finale comptée", () => {
    expect(textareaStats("a\n")).toEqual({ lines: 2, chars: 2 })
  })
})
