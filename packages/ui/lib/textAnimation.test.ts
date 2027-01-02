// QTextAnimation — logique pure (les cinq parties, formatage, échelle d'odomètre,
// résolution de la directive) + contrat des styles et des composants.
import { describe, expect, it } from "bun:test"
import {
  TA_DEFAULTS,
  TA_DIGIT_ROWS,
  TEXT_ANIMATION_DEFAULT_KIND,
  TEXT_ANIMATION_KINDS,
  clamp01,
  countValue,
  easeOutCubic,
  formatCount,
  normalizeTextAnimationKind,
  resolveTextAnimationDirective,
  scrollingScale,
  slidingParts,
  textAnimationPhrases,
  textAnimationStill,
} from "./textAnimation"

const css = await Bun.file(new URL("../styles/main.css", import.meta.url)).text()
const src = async (name: string) =>
  Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()

/** Tous les blocs `@media (prefers-reduced-motion: reduce) { … }` (accolades équilibrées).
 *  ⚠️ Ne jamais prendre le DERNIER bloc de la feuille : chaque composant a le sien. */
function reducedMotionBlocks(source: string): string[] {
  const out: string[] = []
  const re = /@media \(prefers-reduced-motion: reduce\)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(source))) {
    const open = source.indexOf("{", m.index)
    let depth = 0
    for (let i = open; i < source.length; i++) {
      if (source[i] === "{") depth++
      else if (source[i] === "}") {
        depth--
        if (depth === 0) {
          out.push(source.slice(open + 1, i))
          break
        }
      }
    }
  }
  return out
}
const reducedMotion = (selector: string) => reducedMotionBlocks(css).find((b) => b.includes(selector))

describe("les cinq parties", () => {
  it("expose les cinq parties, typing par défaut", () => {
    expect(TEXT_ANIMATION_KINDS).toEqual(["typing", "rotating", "counting", "sliding", "scrolling"])
    expect(TEXT_ANIMATION_DEFAULT_KIND).toBe("typing")
    expect(normalizeTextAnimationKind(undefined)).toBe("typing")
    expect(normalizeTextAnimationKind("counting")).toBe("counting")
    expect(normalizeTextAnimationKind("inconnu")).toBe("typing")
  })

  it("normalise le texte en liste de phrases", () => {
    expect(textAnimationPhrases("un")).toEqual(["un"])
    expect(textAnimationPhrases(["a", "", "b"])).toEqual(["a", "b"])
    expect(textAnimationPhrases(undefined)).toEqual([])
  })

  it("still = enabled false ou reduced-motion", () => {
    expect(textAnimationStill(undefined, false)).toBe(false)
    expect(textAnimationStill(true, false)).toBe(false)
    expect(textAnimationStill(false, false)).toBe(true)
    expect(textAnimationStill(true, true)).toBe(true)
    expect(textAnimationStill(undefined, true)).toBe(true)
  })

  it("les durées par défaut sont celles de panelui", () => {
    expect(TA_DEFAULTS.typingDuration).toBe(55)
    expect(TA_DEFAULTS.rotatingDuration).toBe(2200)
    expect(TA_DEFAULTS.countingDuration).toBe(1200)
    expect(TA_DEFAULTS.scrollingDuration).toBe(1400)
    expect(TA_DEFAULTS.hold).toBe(1400)
    expect(TA_DIGIT_ROWS).toBe(10)
  })
})

describe("compteur", () => {
  it("easeOutCubic est borné et accélère en fin de course", () => {
    expect(easeOutCubic(0)).toBe(0)
    expect(easeOutCubic(1)).toBe(1)
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 9)
    expect(clamp01(-2)).toBe(0)
    expect(clamp01(4)).toBe(1)
  })

  it("countValue va de from à to", () => {
    expect(countValue(0, 100, 0)).toBe(0)
    expect(countValue(0, 100, 1)).toBe(100)
    expect(countValue(10, 20, 0.5)).toBeCloseTo(18.75, 9)
    expect(countValue(100, 0, 0.5)).toBeLessThan(100)
  })

  it("formatCount : décimales, puis Intl (pourcentage, devise, milliers)", () => {
    expect(formatCount(2048, 0)).toBe("2048")
    expect(formatCount(99.44, 1)).toBe("99.4")
    expect(formatCount(99.44, 2)).toBe("99.44")
    const percent = formatCount(0.994, 1, { style: "percent", maximumFractionDigits: 1 })
    expect(percent).toMatch(/99[.,]4\s?%/)
    const grouped = formatCount(1024, 0, { useGrouping: true })
    expect(grouped.replace(/\s/g, " ")).not.toBe("1024")
    expect(formatCount(Number.NaN)).toBe("NaN")
  })
})

describe("sliding — l'odomètre", () => {
  it("découpe la partie entière en chiffres, séparateur de milliers tous les 3", () => {
    const { tokens, label, negative } = slidingParts(1024, { thousandSeparator: "," })
    expect(tokens.map((t) => (t.kind === "digit" ? t.digit : t.char))).toEqual([1, ",", 0, 2, 4])
    expect(label).toBe("1024")
    expect(negative).toBe(false)
  })

  it("complète avec des zéros de tête (padStart) et la fraction (decimals)", () => {
    expect(slidingParts(7, { padStart: 3 }).tokens.map((t) => t.digit)).toEqual([0, 0, 7])
    const { tokens, label } = slidingParts(24.99, { decimals: 2, decimalSeparator: "," })
    expect(tokens.map((t) => (t.kind === "digit" ? t.digit : t.char))).toEqual([2, 4, ",", 9, 9])
    expect(label).toBe("24,99")
  })

  it("un nombre négatif porte un signe et un label signé (zéro négatif exclus)", () => {
    const neg = slidingParts(-12)
    expect(neg.negative).toBe(true)
    expect(neg.label).toBe("-12")
    expect(slidingParts(-0.0001, { decimals: 3 }).negative).toBe(false)
  })
})

describe("scrolling — l'échelle défilante", () => {
  it("montre `around` valeurs de chaque côté et se pose au milieu", () => {
    const scale = scrollingScale(120, 10, 2)
    expect(scale.values[0]).toBe(-20)
    expect(scale.values.at(-1)).toBe(140)
    expect(scale.rows).toBe(5)
    expect(scale.values[scale.target]).toBe(100) // la cible se pose au centre (2 rangs plus bas)
    expect(scale.values[scale.target + 2]).toBe(120)
    expect(scale.target).toBe(12)
  })

  it("la bande occupe le rang du milieu (1 rang sur rows)", () => {
    const scale = scrollingScale(45, 5, 2)
    expect(scale.rows).toBe(5)
    expect(scale.bandTop).toBeCloseTo(40, 9)
    expect(scale.bandHeight).toBeCloseTo(20, 9)
  })

  it("un pas invalide retombe sur 1 ; `around` 0 centre la valeur sur elle-même", () => {
    const safe = scrollingScale(3, 0, 1)
    expect(safe.values.every(Number.isFinite)).toBe(true)
    expect(safe.values).toContain(3)
    const flat = scrollingScale(2, 1, 0)
    expect(flat.rows).toBe(1)
    expect(flat.target).toBe(2)
  })
})

describe("v-text-animation — résolution de la liaison", () => {
  it("sans valeur : tape le texte de l'élément", () => {
    expect(resolveTextAnimationDirective(undefined, undefined, "Bonjour")).toEqual({
      kind: "typing",
      props: { text: "Bonjour" },
    })
  })

  it("une chaîne tape cette chaîne, un tableau devient des phrases", () => {
    expect(resolveTextAnimationDirective(undefined, "Salut", "x")).toEqual({
      kind: "typing",
      props: { text: "Salut" },
    })
    expect(resolveTextAnimationDirective(undefined, ["a", "b"], "x")).toEqual({
      kind: "typing",
      props: { text: ["a", "b"] },
    })
  })

  it(":rotating prend le texte, :counting / :sliding / :scrolling prennent le nombre", () => {
    expect(resolveTextAnimationDirective("rotating", ["a", "b"], "x")).toEqual({
      kind: "rotating",
      props: { text: ["a", "b"] },
    })
    expect(resolveTextAnimationDirective("counting", 2048, "x")).toEqual({
      kind: "counting",
      props: { value: 2048 },
    })
    expect(resolveTextAnimationDirective("sliding", 12.5, "x")).toEqual({
      kind: "sliding",
      props: { value: 12.5 },
    })
    expect(resolveTextAnimationDirective("scrolling", 120, "x")).toEqual({
      kind: "scrolling",
      props: { value: 120 },
    })
  })

  it("un objet porte kind, la cible et les options de la partie", () => {
    expect(
      resolveTextAnimationDirective(undefined, { kind: "counting", value: 48, duration: 900, delay: 200 }, "x"),
    ).toEqual({ kind: "counting", props: { value: 48, duration: 900, delay: 200 } })
    expect(resolveTextAnimationDirective("sliding", { value: 1234.5, decimals: 2 }, "x")).toEqual({
      kind: "sliding",
      props: { value: 1234.5, decimals: 2 },
    })
    expect(resolveTextAnimationDirective("rotating", { text: ["a", "b"], duration: 1600 }, "x")).toEqual({
      kind: "rotating",
      props: { text: ["a", "b"], duration: 1600 },
    })
  })

  it("une valeur numérique illisible retombe sur 0 ; false éteint la directive", () => {
    expect(resolveTextAnimationDirective("counting", "beaucoup", "x")).toEqual({ kind: "counting", props: { value: 0 } })
    expect(resolveTextAnimationDirective("counting", undefined, "42")).toEqual({ kind: "counting", props: { value: 42 } })
    expect(resolveTextAnimationDirective(undefined, false, "Bonjour")).toBeNull()
  })
})

describe("contrat des styles QTextAnimation", () => {
  it("chaque classe posée par les composants existe dans main.css", () => {
    const classes = [
      "q-ta",
      "q-ta__typing",
      "q-ta__caret",
      "q-ta__caret--blink",
      "q-ta__rotating",
      "q-ta__phrase",
      "q-ta__phrase--active",
      "q-ta__phrase--leaving",
      "q-ta__phrase--still",
      "q-ta__counting",
      "q-ta__digits",
      "q-ta__column",
      "q-ta__zero",
      "q-ta__strip",
      "q-ta__strip--still",
      "q-ta__digit",
      "q-ta__char",
      "q-ta__scrolling",
      "q-ta__rows",
      "q-ta__value",
      "q-ta__band",
      "q-ta__fade",
      "q-ta__fade--top",
      "q-ta__fade--bottom",
    ]
    for (const cls of classes) {
      expect({ cls, present: css.includes(`.${cls}`) }).toEqual({ cls, present: true })
    }
  })

  it("les phrases tournent dans une seule cellule de grille (taille de la plus longue)", () => {
    const block = css.slice(css.indexOf(".q-ta__rotating {"), css.indexOf(".q-ta__phrase {"))
    expect(block).toContain("display: inline-grid")
    const phrase = css.slice(css.indexOf(".q-ta__phrase {"), css.indexOf(".q-ta__phrase--active"))
    expect(phrase).toContain("grid-area: 1 / 1")
    expect(css).toContain("@keyframes q-ta-rotating-in")
    expect(css).toContain("@keyframes q-ta-rotating-out")
  })

  it("l'odomètre se décale en pourcentage de la hauteur de la colonne", () => {
    const strip = css.slice(css.indexOf(".q-ta__strip {"), css.indexOf(".q-ta__strip--still"))
    expect(strip).toContain("translateY(var(--q-ta-shift")
    expect(strip).toContain("position: absolute")
    const zero = css.slice(css.indexOf(".q-ta__zero {"), css.indexOf(".q-ta__strip {"))
    expect(zero).toContain("visibility: hidden")
  })

  it("les nombres sont en chiffres tabulaires (pas de saut de largeur)", () => {
    expect(css).toContain("font-variant-numeric: tabular-nums")
  })

  it("le fondu est peint avec --q-ta-fade et la bande est derrière la colonne", () => {
    expect(css).toContain("linear-gradient(to bottom, var(--q-ta-fade")
    expect(css).toContain("linear-gradient(to top, var(--q-ta-fade")
    const scrolling = css.slice(css.indexOf(".q-ta__scrolling {"))
    expect(scrolling).toContain("overflow: hidden")
  })

  it("reduced-motion coupe curseur, phrases et roulades", () => {
    const block = reducedMotion(".q-ta__caret--blink")
    expect(block).toBeDefined()
    expect(block!).toContain(".q-ta__phrase--active")
    expect(block!).toContain(".q-ta__strip")
    expect(block!).toContain("transition: none")
  })
})

describe("contrat des composants QTextAnimation", () => {
  it("la racine fournit le contexte et laisse les booléens undefined par défaut", async () => {
    const root = await src("QTextAnimation")
    expect(root).toContain("qTextAnimationKey")
    expect(root).toContain("loop: undefined")
    expect(root).toContain("enabled: undefined")
    expect(root).toContain("provide(")
  })

  it("les cinq parties lisent le contexte (props > racine > défaut)", async () => {
    for (const name of [
      "QTextAnimationTyping",
      "QTextAnimationRotating",
      "QTextAnimationCounting",
      "QTextAnimationSliding",
      "QTextAnimationScrolling",
    ]) {
      const source = await src(name)
      expect({ name, hasKey: source.includes("qTextAnimationKey") }).toEqual({ name, hasKey: true })
      expect({ name, hasStill: source.includes("textAnimationStill") }).toEqual({ name, hasStill: true })
    }
  })

  it("typing : curseur dans le flux, aria-hidden, `done` émis, nettoyage des timers", async () => {
    const source = await src("QTextAnimationTyping")
    expect(source).toContain("TA_CARET")
    expect(source).toContain('aria-hidden="true"')
    expect(source).toContain("onBeforeUnmount(clearTimers)")
    expect(source).toContain("emit(\"done\")")
    expect(source).toContain("q-ta__caret--blink")
  })

  it("rotating : la classe `leaving` joue la sortie, aria-hidden sur les phrases inactives", async () => {
    const source = await src("QTextAnimationRotating")
    expect(source).toContain("q-ta__phrase--leaving")
    expect(source).toContain(":aria-hidden=\"at === index ? undefined : 'true'\"")
    expect(source).toContain("setInterval")
  })

  it("counting : rAF, valeur arrondie, aria-label sur la valeur finale", async () => {
    const source = await src("QTextAnimationCounting")
    expect(source).toContain("requestAnimationFrame")
    expect(source).toContain("countValue")
    expect(source).toContain("formatCount")
    expect(source).toContain(':aria-label="finalLabel"')
  })

  it("sliding : une colonne par chiffre, aria-label sur le nombre entier", async () => {
    const source = await src("QTextAnimationSliding")
    expect(source).toContain("slidingParts")
    expect(source).toContain("TA_DIGIT_ROWS")
    expect(source).toContain('role="img"')
    expect(source).toContain(':aria-label="parts.label"')
    expect(source).toContain("--q-ta-shift")
  })

  it("scrolling : fenêtre de rows rangs, bande, fondu piloté par fadeColor", async () => {
    const source = await src("QTextAnimationScrolling")
    expect(source).toContain("scrollingScale")
    expect(source).toContain("q-ta__band")
    expect(source).toContain("q-ta__fade")
    expect(source).toContain("--q-ta-fade")
    expect(source).toContain("props.fadeColor === false")
    expect(source).toContain('role="img"')
    expect(source).toContain("requestAnimationFrame")
  })

  it("la directive monte la partie et rend le texte d'origine si on l'éteint", async () => {
    const directive = await Bun.file(new URL("./textAnimationDirective.ts", import.meta.url)).text()
    expect(directive).toContain("resolveTextAnimationDirective")
    expect(directive).toContain("render(null, el)")
    expect(directive).toContain("beforeUnmount")
    expect(directive).toContain("el.textContent = state.original")
    const runtime = await Bun.file(new URL("../runtime.ts", import.meta.url)).text()
    expect(runtime).toContain("vTextAnimation")
    const module = await Bun.file(new URL("../module.ts", import.meta.url)).text()
    expect(module).toContain('directive("text-animation", vTextAnimation)')
  })
})
