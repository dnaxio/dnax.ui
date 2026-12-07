// Tests du générateur de valeurs aléatoires (colonnes `random`) — bun test.
import { describe, expect, it } from "bun:test"
import {
  INCREMENT_PAD_MAX,
  RANDOM_LENGTH_DEFAULT,
  RANDOM_LENGTH_MAX,
  RANDOM_LENGTH_MIN,
  formatIncrement,
  incrementValue,
  randomAlphabet,
  randomLength,
  randomValue,
  randomValueFor,
  randomValueUnique,
  randomValueUniqueFor,
  usedIncrements,
} from "./randomValue"

/** Générateur déterministe : rejoue les valeurs fournies (0 → premier caractère…). */
const seq = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]!
}

describe("randomLength", () => {
  it("défaut, bornes et valeurs invalides", () => {
    expect(randomLength()).toBe(RANDOM_LENGTH_DEFAULT)
    expect(randomLength({ length: 12 })).toBe(12)
    expect(randomLength({ length: 0 })).toBe(RANDOM_LENGTH_MIN)
    expect(randomLength({ length: -5 })).toBe(RANDOM_LENGTH_MIN)
    expect(randomLength({ length: 999 })).toBe(RANDOM_LENGTH_MAX)
    expect(randomLength({ length: 4.7 })).toBe(4)
    expect(randomLength({ length: Number.NaN })).toBe(RANDOM_LENGTH_DEFAULT)
  })
})

describe("randomAlphabet", () => {
  it("number / alpha / alphanumeric, casse", () => {
    expect(randomAlphabet({ charset: "number" })).toBe("0123456789")
    expect(randomAlphabet({ charset: "alpha" })).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
    expect(randomAlphabet({ charset: "alpha", uppercase: false })).toBe("abcdefghijklmnopqrstuvwxyz")
    const alphaNum = randomAlphabet()
    expect(alphaNum).toContain("0")
    expect(alphaNum).toContain("A")
    expect(alphaNum).toContain("Z")
  })
})

describe("randomValue", () => {
  it("respecte la longueur et les préfixe/suffixe", () => {
    const v = randomValue({ length: 5, prefix: "SO-", suffix: "-FR" })
    expect(v.startsWith("SO-")).toBe(true)
    expect(v.endsWith("-FR")).toBe(true)
    expect(v.slice(3, -3)).toHaveLength(5)
  })

  it("ne tire que des chiffres quand `charset: number`", () => {
    for (let i = 0; i < 50; i++) {
      expect(randomValue({ charset: "number", length: 10 })).toMatch(/^[0-9]{10}$/)
    }
  })

  it("ne tire que des lettres quand `charset: alpha`", () => {
    for (let i = 0; i < 50; i++) {
      expect(randomValue({ charset: "alpha", length: 6 })).toMatch(/^[A-Z]{6}$/)
      expect(randomValue({ charset: "alpha", length: 6, uppercase: false })).toMatch(/^[a-z]{6}$/)
    }
  })

  it("est déterministe avec un rng injecté", () => {
    // 0 → "0", 0.1 → "1"… alphabet = chiffres (0..9) sur 10
    expect(randomValue({ charset: "number", length: 3 }, seq([0, 0.15, 0.95]))).toBe("019")
  })

  it("un rng à 1 pile ne déborde pas de l'alphabet", () => {
    expect(randomValue({ charset: "number", length: 2 }, seq([1, 1]))).toBe("99")
  })
})

describe("randomValueUnique", () => {
  it("retire tant que la valeur existe", () => {
    const taken = new Set(["AB", "CD"])
    // alphabet alpha (26) : i/26 → lettre d'indice i
    const at = (i: number) => i / 26
    // tirage 1 : A B (pris) — tirage 2 : C D (libre)
    const value = randomValueUnique(
      { charset: "alpha", length: 2 },
      (v) => taken.has(v),
      seq([at(0), at(1), at(2), at(3)]),
    )
    expect(value).toBe("CD")
  })

  it("s'arrête après `maxTries` et renvoie le dernier tirage", () => {
    let calls = 0
    const value = randomValueUnique(
      { charset: "number", length: 1 },
      () => true,
      () => {
        calls += 1
        return 0
      },
      5,
    )
    expect(value).toBe("0")
    expect(calls).toBe(5)
  })

  it("une seule génération si la valeur est libre", () => {
    let calls = 0
    randomValueUnique({ length: 4 }, () => false, () => {
      calls += 1
      return 0.5
    })
    // `length` caractères → `length` appels au rng, et **une** seule génération
    expect(calls).toBe(4)
  })
})

describe("compteur incrémental (position dans le document)", () => {
  it("formatIncrement : zéros à gauche (padStart) et bornes", () => {
    expect(formatIncrement(1, 3)).toBe("001")
    expect(formatIncrement(42, 3)).toBe("042")
    expect(formatIncrement(12, 2)).toBe("12")
    expect(formatIncrement(7)).toBe("7")
    expect(formatIncrement(7, 0)).toBe("7")
    // Jamais de nombre négatif ni de remplissage démesuré
    expect(formatIncrement(-5, 3)).toBe("000")
    expect(formatIncrement(1, 999)).toHaveLength(INCREMENT_PAD_MAX)
  })

  it("incrementValue : from + index * step", () => {
    expect(incrementValue(0)).toBe(1)
    expect(incrementValue(1)).toBe(2)
    expect(incrementValue(5, { from: 10, step: 5 })).toBe(35)
    expect(incrementValue(2, { from: 0 })).toBe(2)
    // index invalide / pas nul → pas d'explosion
    expect(incrementValue(Number.NaN)).toBe(1)
    expect(incrementValue(1, { step: 0 })).toBe(2)
  })

  it("incrementValue : saute les numéros déjà pris (insertion au milieu)", () => {
    expect(incrementValue(1, {}, [2])).toBe(3)
    expect(incrementValue(1, {}, [2, 3])).toBe(4)
    expect(incrementValue(0, { step: 2 }, [1])).toBe(3)
  })

  it("randomLength : length 0 = séquence pure, uniquement avec `increment`", () => {
    expect(randomLength({ length: 0 })).toBe(RANDOM_LENGTH_MIN)
    expect(randomLength({ length: 0, increment: {} })).toBe(0)
  })

  it("randomValueFor : séquence pure `REG-001`, `REG-002`", () => {
    const options = { length: 0, prefix: "REG-", increment: { pad: 3 } }
    expect(randomValueFor(options, 0)).toBe("REG-001")
    expect(randomValueFor(options, 1)).toBe("REG-002")
    expect(randomValueFor(options, 9, [1, 2, 3])).toBe("REG-010")
  })

  it("randomValueFor : compteur en suffixe, séparé de la partie aléatoire", () => {
    const value = randomValueFor(
      { length: 4, increment: { position: "suffix", pad: 3 } },
      1,
      [],
      seq([0, 0, 0, 0]),
    )
    expect(value).toBe("0000-002")
  })

  it("randomValueFor : préfixe incrémental + tirage + préfixe/suffixe fixes", () => {
    const at = (i: number) => i / 26
    const value = randomValueFor(
      {
        charset: "alpha",
        length: 2,
        prefix: "RE-",
        suffix: "-X",
        increment: { pad: 2, separator: "/" },
      },
      2,
      [],
      seq([at(0), at(1)]),
    )
    expect(value).toBe("RE-03/AB-X")
  })

  it("randomValueFor : pas de séparateur orphelin sans partie aléatoire", () => {
    // position suffix mais aucune partie aléatoire → le compteur reste seul
    expect(
      randomValueFor({ length: 0, prefix: "REG-", increment: { position: "suffix", pad: 3 } }, 0),
    ).toBe("REG-001")
  })

  it("randomValueFor : séparateur vide = parties collées", () => {
    const at = (i: number) => i / 26
    expect(
      randomValueFor(
        { charset: "alpha", length: 2, increment: { separator: "", pad: 2 } },
        0,
        [],
        seq([at(0), at(1)]),
      ),
    ).toBe("01AB")
  })

  it("randomValueUniqueFor : compteur décalé puis tirage évité", () => {
    // index 1 → compteur 2 ; 2 est déjà pris → 3 ; "AB-003" est pris → nouveau tirage "AC"
    const taken = new Set(["AB-003"])
    const at = (i: number) => i / 26
    const value = randomValueUniqueFor(
      { charset: "alpha", length: 2, increment: { position: "suffix", pad: 3 } },
      1,
      [2],
      (v) => taken.has(v),
      seq([at(0), at(1), at(0), at(2)]),
    )
    expect(value).toBe("AC-003")
  })

  it("usedIncrements : lit les numéros existants (préfixe, séquence pure)", () => {
    const options = { length: 0, prefix: "REG-", suffix: "-FR", increment: { pad: 3 } }
    expect(usedIncrements(["REG-001-FR", "REG-002-FR", "oops", null, ""], options)).toEqual([1, 2])
  })

  it("usedIncrements : compteur derrière la partie aléatoire", () => {
    const options = { charset: "alpha", length: 2, increment: { position: "suffix" as const } }
    // Une valeur sans le séparateur (ou purement numérique) n'est **pas** un compteur
    expect(usedIncrements(["AB-004", "CD-005", "XX", 42], options)).toEqual([4, 5])
  })

  it("usedIncrements : séparateur personnalisé, cas non conformes ignorés", () => {
    const options = { length: 0, increment: { separator: "/", pad: 3 } }
    expect(usedIncrements(["007", "42/008", "009"], options)).toEqual([7, 9])
  })

  it("usedIncrements : sans `increment`, aucun numéro", () => {
    expect(usedIncrements(["REG-001"], { length: 4 })).toEqual([])
  })
})
