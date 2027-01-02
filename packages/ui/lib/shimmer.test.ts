// QShimmer — logique pure (options, géométrie de bande, sens) + contrat des styles.
import { describe, expect, it } from "bun:test"
import {
  SHIMMER_DURATION,
  SHIMMER_SPREAD,
  SHIMMER_SPREAD_MAX,
  SHIMMER_SPREAD_MIN,
  normalizeShimmerDuration,
  normalizeShimmerSpread,
  shimmerBandGeometry,
  shimmerRun,
} from "./shimmer"

const css = await Bun.file(new URL("../styles/main.css", import.meta.url)).text()

/** Tous les blocs `@media (prefers-reduced-motion: reduce) { … }` (accolades équilibrées).
 *  ⚠️ Ne jamais prendre le DERNIER bloc de la feuille : chaque composant a le sien
 *  et l'ordre change à chaque ajout. On cherche celui qui contient le sélecteur visé. */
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

const src = async (name: string) =>
  Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()

describe("normalizeShimmerDuration", () => {
  it("garde une durée positive, retombe sur 2000", () => {
    expect(normalizeShimmerDuration(1400)).toBe(1400)
    expect(normalizeShimmerDuration(0)).toBe(SHIMMER_DURATION)
    expect(normalizeShimmerDuration(-4)).toBe(SHIMMER_DURATION)
    expect(normalizeShimmerDuration(undefined)).toBe(SHIMMER_DURATION)
    expect(normalizeShimmerDuration(Number.NaN)).toBe(SHIMMER_DURATION)
    expect(normalizeShimmerDuration(Number.POSITIVE_INFINITY)).toBe(SHIMMER_DURATION)
  })
})

describe("normalizeShimmerSpread", () => {
  it("borne la largeur de bande entre 0.25 et 10, retombe sur 2", () => {
    expect(normalizeShimmerSpread(4)).toBe(4)
    expect(normalizeShimmerSpread(0)).toBe(SHIMMER_SPREAD)
    expect(normalizeShimmerSpread(-1)).toBe(SHIMMER_SPREAD)
    expect(normalizeShimmerSpread(100)).toBe(SHIMMER_SPREAD_MAX)
    expect(normalizeShimmerSpread(0.01)).toBe(SHIMMER_SPREAD_MIN)
    expect(normalizeShimmerSpread(undefined)).toBe(SHIMMER_SPREAD)
  })
})

describe("shimmerBandGeometry", () => {
  it("image = (2 + spread) × contenu, demi-bande = 50·spread/(2+spread) %", () => {
    expect(shimmerBandGeometry(2)).toEqual({ size: 400, half: 25 })
    expect(shimmerBandGeometry(1)).toEqual({ size: 300, half: 50 / 3 })
    expect(shimmerBandGeometry(4)).toEqual({ size: 600, half: 100 / 3 })
  })

  it("la bande tient entièrement hors cadre aux deux extrémités du balayage", () => {
    // Départ (background-position 100%) : centre de bande à -spread/2 × W,
    // soit un bord droit au bord gauche du contenu.
    // Arrivée (0%) : centre à W + spread/2 × W, bord gauche au bord droit.
    for (const spread of [0.5, 1, 2, 3, 5]) {
      const { size, half } = shimmerBandGeometry(spread)
      const width = size / 100 // largeur de l'image en unités de W
      const halfWidth = (half / 100) * width // demi-bande en unités de W
      expect(halfWidth).toBeCloseTo(spread / 2, 6)
      // position 100% : offset = (W - X) = 1 - width ; centre = offset + width / 2
      const centerAt100 = 1 - width + width / 2
      expect(centerAt100 + halfWidth).toBeCloseTo(0, 6)
      // position 0% : offset = 0 ; centre = width / 2
      const centerAt0 = width / 2
      expect(centerAt0 - halfWidth).toBeCloseTo(1, 6)
    }
  })
})

describe("shimmerRun", () => {
  it("boucle par défaut, sans direction forcée", () => {
    expect(shimmerRun({})).toEqual({ active: true, direction: "normal", iteration: "infinite" })
  })

  it("reverse inverse le sens, ping-pong alterne (et reverse alterne en sens inverse)", () => {
    expect(shimmerRun({ reverse: true }).direction).toBe("reverse")
    expect(shimmerRun({ mode: "ping-pong" }).direction).toBe("alternate")
    expect(shimmerRun({ mode: "ping-pong", reverse: true }).direction).toBe("alternate-reverse")
  })

  it("once : un seul passage ; enabled false : rien ne tourne", () => {
    expect(shimmerRun({ once: true }).iteration).toBe("1")
    expect(shimmerRun({ enabled: false }).active).toBe(false)
  })
})

describe("contrat des styles QShimmer", () => {
  it("chaque classe posée par le composant existe dans main.css", () => {
    const classes = [
      "q-shimmer",
      "q-shimmer--text",
      "q-shimmer--view",
      "q-shimmer--animate",
      "q-shimmer--once",
      "q-shimmer--reverse",
      "q-shimmer--ping-pong",
    ]
    for (const cls of classes) {
      expect({ cls, present: css.includes(`.${cls}`) }).toEqual({ cls, present: true })
    }
  })

  it("le mode texte découpe le balayage aux glyphes (background-clip: text)", () => {
    const block = css.slice(css.indexOf(".q-shimmer--text {"), css.indexOf("@keyframes q-shimmer-text"))
    expect(block).toContain("background-clip: text")
    expect(block).toContain("-webkit-background-clip: text")
    expect(block).toContain("--q-shimmer-base")
    expect(block).toContain("--q-shimmer-hi")
    expect(block).toContain("var(--q-shimmer-size")
    expect(block).toContain("var(--q-shimmer-half")
    expect(block).toContain("background-position: 100% 0")
  })

  it("les animations sont nommées sans collision avec le shimmer de QPlan", () => {
    expect(css).toContain("@keyframes q-shimmer-text")
    expect(css).toContain("@keyframes q-shimmer-view")
    expect(css).toContain(".q-shimmer--text.q-shimmer--animate")
    expect(css).toContain(".q-shimmer--view.q-shimmer--animate::after")
  })

  it("le mode vue passe une bande au-dessus avec backdrop-filter", () => {
    const start = css.indexOf(".q-shimmer--view {")
    expect(start).toBeGreaterThan(-1)
    const block = css.slice(start, css.indexOf(".q-shimmer--view.q-shimmer--animate::after"))
    expect(block).toContain("backdrop-filter: brightness(var(--q-shimmer-boost))")
    expect(block).toContain("mask-image: linear-gradient(")
    expect(block).toContain("width: calc(100% * var(--q-shimmer-spread))")
    expect(block).toContain("translateX(-100%)")
    expect(block).toContain("isolation: isolate")
  })

  it("le facteur de luminosité suit le thème (foncer en clair, éclairer en sombre)", () => {
    expect(css).toContain("--q-shimmer-boost: 0.55")
    expect(css).toContain(".dark .q-shimmer {\n  --q-shimmer-boost: 1.75;")
  })

  it("le balayage se coupe sous prefers-reduced-motion", () => {
    const block = reducedMotionBlocks(css).find((b) => b.includes(".q-shimmer--text.q-shimmer--animate"))
    expect(block).toBeDefined()
    expect(block!).toContain(".q-shimmer--view.q-shimmer--animate::after")
    expect(block!).toContain("animation: none")
  })

  it("le composant expose les props de panelui et passe la géométrie en variables", async () => {
    const shimmer = await src("QShimmer")
    for (const prop of [
      "as?: ShimmerAs",
      "duration?: number",
      "spread?: number",
      "baseColor?: string",
      "shimmerColor?: string",
      "mode?: ShimmerMode",
      "once?: boolean",
      "reverse?: boolean",
      "enabled?: boolean",
    ]) {
      expect({ prop, present: shimmer.includes(prop) }).toEqual({ prop, present: true })
    }
    expect(shimmer).toContain("shimmerBandGeometry")
    expect(shimmer).toContain("--q-shimmer-size")
    expect(shimmer).toContain("--q-shimmer-half")
    expect(shimmer).toContain("--q-shimmer-duration")
    expect(shimmer).toContain("shimmerRun")
    expect(shimmer).toContain("v-bind=\"$attrs\"")
  })

  it("QPlan n'est pas affecté : son shimmer garde ses propres classes", () => {
    expect(css).toContain(".q-plan__shimmer")
    expect(css).toContain("@keyframes q-shimmer {")
  })
})
