// QThinking — logique pure (états, réglages, maths 3D, image) + contrat des styles.
import { describe, expect, it } from "bun:test"
import {
  THINKING_BUCKETS,
  THINKING_LABELS,
  THINKING_PROFILES,
  THINKING_SMALL_MAX,
  THINKING_STATES,
  THINKING_STILL_FRAME,
  angleDelta,
  hashD,
  normalizeThinkingSize,
  normalizeThinkingSpeed,
  normalizeThinkingState,
  thinkingBucketOpacity,
  thinkingFrame,
  thinkingLabel,
  thinkingProfile,
  thinkingRadiusScale,
  thinkingStillFrame,
} from "./thinking"

const css = await Bun.file(new URL("../styles/main.css", import.meta.url)).text()
const src = async (name: string) =>
  Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()

describe("états", () => {
  it("expose les six états dans l'ordre de la doc", () => {
    expect(THINKING_STATES).toEqual(["working", "searching", "solving", "listening", "composing", "shaping"])
  })

  it("retombe sur working pour un état absent ou inconnu", () => {
    expect(normalizeThinkingState("searching")).toBe("searching")
    expect(normalizeThinkingState("shaping")).toBe("shaping")
    expect(normalizeThinkingState("n'importe quoi")).toBe("working")
    expect(normalizeThinkingState(null)).toBe("working")
  })

  it("a un libellé accessible par état, en et fr", () => {
    expect(thinkingLabel("working", "en")).toBe("Working")
    expect(thinkingLabel("searching", "fr")).toBe("Recherche")
    expect(thinkingLabel("working")).toBe("Working")
    expect(Object.keys(THINKING_LABELS.fr)).toEqual([...THINKING_STATES])
  })

  it("valide taille et vitesse", () => {
    expect(normalizeThinkingSize(140)).toBe(140)
    expect(normalizeThinkingSize(0)).toBe(64)
    expect(normalizeThinkingSize(-3)).toBe(64)
    expect(normalizeThinkingSize(Number.NaN)).toBe(64)
    expect(normalizeThinkingSpeed(2.5)).toBe(2.5)
    expect(normalizeThinkingSpeed(0)).toBe(1)
    expect(normalizeThinkingSpeed(undefined)).toBe(1)
    expect(normalizeThinkingSpeed(Number.POSITIVE_INFINITY)).toBe(1)
  })
})

describe("réglages par état et par taille", () => {
  it("≤ 32 px bascule sur le petit dessin, sinon le grand", () => {
    expect(thinkingProfile("working", 20)).toBe(THINKING_PROFILES.working.sm)
    expect(thinkingProfile("working", THINKING_SMALL_MAX)).toBe(THINKING_PROFILES.working.sm)
    expect(thinkingProfile("working", THINKING_SMALL_MAX + 1)).toBe(THINKING_PROFILES.working.md)
    expect(thinkingProfile("working", 140)).toBe(THINKING_PROFILES.working.md)
  })

  it("le petit dessin a moins de points, plus gros, plus rapides (une autre conception)", () => {
    for (const state of THINKING_STATES) {
      const { md, sm } = THINKING_PROFILES[state]
      expect(sm.density).toBeLessThan(md.density)
      expect(sm.radius).toBeGreaterThanOrEqual(md.radius)
      expect(sm.rows).toBeLessThanOrEqual(md.rows)
      expect(sm.speed).toBeGreaterThan(0)
      expect(md.speed).toBeGreaterThan(0)
    }
  })

  it("le rayon des points suit une loi sous-linéaire (anti tache / anti perle)", () => {
    expect(thinkingRadiusScale(300)).toBeCloseTo(1, 6)
    expect(thinkingRadiusScale(30)).toBeLessThan(0.3)
    expect(thinkingRadiusScale(30) / thinkingRadiusScale(20)).toBeGreaterThan(1)
    expect(thinkingRadiusScale(600) / thinkingRadiusScale(300)).toBeLessThan(2)
  })
})

describe("maths", () => {
  it("hashD est déterministe et reste dans [0, 1)", () => {
    for (let i = 0; i < 20; i++) {
      const a = hashD(i, 1.7)
      expect(a).toBe(hashD(i, 1.7))
      expect(a).toBeGreaterThanOrEqual(0)
      expect(a).toBeLessThan(1)
    }
  })

  it("angleDelta ramène la différence dans (-π, π]", () => {
    expect(angleDelta(0, 0)).toBeCloseTo(0, 9)
    expect(angleDelta(Math.PI * 2, 0)).toBeCloseTo(0, 6)
    expect(Math.abs(angleDelta(3, 0))).toBeLessThanOrEqual(Math.PI + 1e-9)
  })
})

describe("images", () => {
  it("rend un chemin par niveau d'encre, tous les états, à deux échelles", () => {
    for (const size of [20, 64, 140]) {
      for (const state of THINKING_STATES) {
        const frame = thinkingFrame(state, size, 1.3)
        expect(frame.length).toBe(THINKING_BUCKETS)
        for (const d of frame) expect(typeof d).toBe("string")
        // au moins un point quelque part
        expect(frame.join("")).toContain("a")
      }
    }
  })

  it("est déterministe : même temps → même image", () => {
    expect(thinkingFrame("searching", 64, 2.4)).toEqual(thinkingFrame("searching", 64, 2.4))
  })

  it("les six états produisent six silhouettes différentes", () => {
    const frames = THINKING_STATES.map((s) => thinkingFrame(s, 64, 1.7).join("|"))
    expect(new Set(frames).size).toBe(THINKING_STATES.length)
  })

  it("l'image fixe est une image représentative (aucun état vide), à la même géométrie que l'animation", () => {
    for (const state of THINKING_STATES) {
      const still = thinkingStillFrame(state, 64)
      expect(still.join("")).not.toBe("")
      expect(still).toEqual(thinkingFrame(state, 64, THINKING_STILL_FRAME))
    }
  })

  it("les points sont des arcs de cercle et l'encre se répartit par niveau", () => {
    const frame = thinkingFrame("working", 64, 0.7)
    const d = frame.join("")
    // chaque sous-chemin : M x y a r r 0 1 0 dx 0 a r r 0 1 0 -dx 0
    expect(d).toMatch(/^M[\d.-]+ [\d.-]+a[\d.-]+ [\d.-]+ 0 1 0 [\d.-]+ 0a[\d.-]+ [\d.-]+ 0 1 0 -?[\d.-]+ 0/)
    // le niveau le plus fort porte des points (les particules brillantes), le plus faible aussi (les tracés)
    expect(frame[THINKING_BUCKETS - 1]!.length).toBeGreaterThan(0)
  })

  it("l'opacité des niveaux va de 1/16 à 15/16", () => {
    expect(thinkingBucketOpacity(0)).toBeCloseTo(1 / 16, 9)
    expect(thinkingBucketOpacity(THINKING_BUCKETS - 1)).toBeCloseTo(15 / 16, 9)
  })
})

describe("contrat des styles et du composant QThinking", () => {
  it("les classes du composant sont stylées", async () => {
    for (const cls of [".q-thinking", ".q-thinking__svg"]) {
      expect({ cls, present: css.includes(cls) }).toEqual({ cls, present: true })
    }
    const cssBlock = css.slice(css.indexOf(".q-thinking {"), css.indexOf(".q-thinking__svg {"))
    expect(cssBlock).toContain("display: inline-flex")
    expect(cssBlock).toContain("flex-shrink: 0")
  })

  it("le composant expose l'API de panelui (state, size, speed, paused, color, accessibilityLabel)", async () => {
    const source = await src("QThinking")
    for (const prop of ["state?: ThinkingState", "size?: number", "speed?: number", "paused?: boolean", "color?: string", "accessibilityLabel?: string"]) {
      expect({ prop, present: source.includes(prop) }).toEqual({ prop, present: true })
    }
    // état par défaut : working
    expect(source).toContain('state: "working"')
    expect(source).toContain("role=\"img\"")
    expect(source).toContain(":aria-label")
  })

  it("rend un <path> par niveau d'encre, rempli à l'opacité de son niveau", async () => {
    const source = await src("QThinking")
    expect(source).toContain("v-for=\"(_, index) in THINKING_BUCKETS\"")
    expect(source).toContain("thinkingBucketOpacity(index)")
    expect(source).toContain(":fill=\"ink\"")
    expect(source).toContain("var(--foreground")
  })

  it("anime avec requestAnimationFrame et se fige sur une image représentative", async () => {
    const source = await src("QThinking")
    expect(source).toContain("requestAnimationFrame(tick)")
    expect(source).toContain("cancelAnimationFrame")
    expect(source).toContain("prefers-reduced-motion: reduce")
    expect(source).toContain("thinkingStillFrame")
    expect(source).toContain("THINKING_STILL_FRAME")
    // le cumul de temps (delta plafonné à 48 ms) permet de changer `speed` sans saut
    expect(source).toContain("Math.min(now - last, 48)")
  })
})
