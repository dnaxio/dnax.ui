// QSectionProgress — logique pure (placement, couleurs, anneau, fraction, section
// active, libellé accessible) + contrat des styles et des composants.
import { describe, expect, it } from "bun:test"
import {
  SECTION_PROGRESS_COLORS,
  SECTION_PROGRESS_I18N,
  SECTION_PROGRESS_PLACEMENTS,
  SECTION_PROGRESS_TINTS,
  SP_PILL_HEIGHT,
  SP_RING_CIRCUMFERENCE,
  SP_RING_RADIUS,
  SP_RING_SIZE,
  SP_RING_STROKE,
  clampProgress,
  isAtScrollEnd,
  isTopPlacement,
  normalizeSectionProgressColor,
  normalizeSectionProgressPlacement,
  pickScrollSection,
  progressFraction,
  progressPercent,
  ringDash,
  sectionProgressAriaLabel,
  sectionProgressTexts,
  sectionProgressTint,
} from "./sectionProgress"

const css = await Bun.file(new URL("../styles/main.css", import.meta.url)).text()
const src = async (name: string) =>
  Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()

/** Tous les blocs `@media (prefers-reduced-motion: reduce) { … }` (accolades équilibrées). */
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

describe("placement", () => {
  it("expose les six placements, bottom-center par défaut", () => {
    expect(SECTION_PROGRESS_PLACEMENTS).toEqual([
      "top-left",
      "top-center",
      "top-right",
      "bottom-left",
      "bottom-center",
      "bottom-right",
    ])
    expect(normalizeSectionProgressPlacement(undefined)).toBe("bottom-center")
    expect(normalizeSectionProgressPlacement("top-right")).toBe("top-right")
    expect(normalizeSectionProgressPlacement("n'importe quoi")).toBe("bottom-center")
  })

  it("distingue le haut (la liste s'ouvre alors vers le bas)", () => {
    expect(isTopPlacement("top-left")).toBe(true)
    expect(isTopPlacement("top-center")).toBe(true)
    expect(isTopPlacement("bottom-center")).toBe(false)
  })
})

describe("couleurs", () => {
  it("mappe les six couleurs sur les jetons dnax (positive/negative, pas success/danger)", () => {
    expect(SECTION_PROGRESS_COLORS).toEqual(["primary", "success", "warning", "danger", "info", "foreground"])
    expect(SECTION_PROGRESS_TINTS.success).toContain("--positive")
    expect(SECTION_PROGRESS_TINTS.danger).toContain("--negative")
    expect(SECTION_PROGRESS_TINTS.primary).toContain("--primary")
    expect(SECTION_PROGRESS_TINTS.foreground).toContain("--foreground")
    for (const t of Object.values(SECTION_PROGRESS_TINTS)) expect(t).toContain("var(")
  })

  it("retombe sur le premier plan pour une couleur absente ou inconnue", () => {
    expect(normalizeSectionProgressColor(undefined)).toBe("foreground")
    expect(normalizeSectionProgressColor("violet")).toBe("foreground")
    expect(normalizeSectionProgressColor("info")).toBe("info")
    expect(sectionProgressTint("primary")).toBe("var(--primary, #1976d2)")
    expect(sectionProgressTint(null)).toBe("var(--foreground, #1d1d1d)")
  })
})

describe("géométrie de l'anneau", () => {
  it("rayon = (22 − 2,5) / 2 et circonférence 2πr", () => {
    expect(SP_RING_SIZE).toBe(22)
    expect(SP_RING_STROKE).toBe(2.5)
    expect(SP_RING_RADIUS).toBeCloseTo(9.75, 9)
    expect(SP_RING_CIRCUMFERENCE).toBeCloseTo(2 * Math.PI * 9.75, 9)
    expect(SP_PILL_HEIGHT).toBe(34)
  })

  it("le trait rempli est une fraction de la circonférence, bornée", () => {
    expect(ringDash(0)).toBe(0)
    expect(ringDash(1)).toBeCloseTo(SP_RING_CIRCUMFERENCE, 9)
    expect(ringDash(0.5)).toBeCloseTo(SP_RING_CIRCUMFERENCE / 2, 9)
    expect(ringDash(-3)).toBe(0)
    expect(ringDash(9)).toBeCloseTo(SP_RING_CIRCUMFERENCE, 9)
  })

  it("clampProgress borne et neutralise les valeurs non finies", () => {
    expect(clampProgress(0.4)).toBe(0.4)
    expect(clampProgress(-1)).toBe(0)
    expect(clampProgress(4)).toBe(1)
    expect(clampProgress(Number.NaN)).toBe(0)
  })
})

describe("progression lue", () => {
  it("offset / (content − viewport), bornée 0..1, 0 sans débordement", () => {
    expect(progressFraction(0, 800, 1600)).toBe(0)
    expect(progressFraction(400, 800, 1600)).toBe(0.5)
    expect(progressFraction(800, 800, 1600)).toBe(1)
    expect(progressFraction(1200, 800, 1600)).toBe(1)
    // contenu plus court que la fenêtre → pas de fraction
    expect(progressFraction(100, 800, 600)).toBe(0)
    expect(progressFraction(0, 800, 800)).toBe(0)
  })

  it("le pourcentage annoncé est arrondi au pas de 5", () => {
    expect(progressPercent(0)).toBe(0)
    expect(progressPercent(0.02)).toBe(0)
    expect(progressPercent(0.03)).toBe(5)
    expect(progressPercent(0.5)).toBe(50)
    expect(progressPercent(0.99)).toBe(100)
    expect(progressPercent(1.4)).toBe(100)
  })
})

describe("section active (scrollspy)", () => {
  const ids = ["intro", "setup", "usage"]
  const tops = { intro: 0, setup: 400, usage: 900 }

  it("prend la dernière section dont le haut a passé la ligne de lecture", () => {
    expect(pickScrollSection(ids, tops, 100)).toBe("intro")
    expect(pickScrollSection(ids, tops, 400)).toBe("setup")
    expect(pickScrollSection(ids, tops, 899)).toBe("setup")
    expect(pickScrollSection(ids, tops, 900)).toBe("usage")
  })

  it("sans position connue, reste sur la première ; liste vide → undefined", () => {
    expect(pickScrollSection(ids, {}, 500)).toBe("intro")
    expect(pickScrollSection([], tops, 500)).toBeUndefined()
  })

  it("« au bout » : last section, même si son haut n'a jamais atteint la ligne", () => {
    expect(isAtScrollEnd(1200, 800, 2000, 24)).toBe(true)
    expect(isAtScrollEnd(1100, 800, 2000, 24)).toBe(false)
    expect(isAtScrollEnd(0, 800, 700, 24)).toBe(true) // contenu plus court que la fenêtre
  })
})

describe("libellé accessible", () => {
  it("nom du contrôle, section lue, pourcentage lu — dans cet ordre", () => {
    expect(sectionProgressAriaLabel(SECTION_PROGRESS_I18N.en, "Installation", 45)).toBe(
      "Sections. Installation. 45% read.",
    )
    expect(sectionProgressAriaLabel(SECTION_PROGRESS_I18N.fr, "Installation", 45)).toBe(
      "Sections. Installation. 45 % lu.",
    )
  })

  it("sans section active : le nom seul ; la langue du provider choisit les textes", () => {
    expect(sectionProgressAriaLabel(SECTION_PROGRESS_I18N.en, undefined, 10)).toBe("Sections")
    expect(sectionProgressTexts("fr")).toEqual(SECTION_PROGRESS_I18N.fr)
    expect(sectionProgressTexts(undefined)).toEqual(SECTION_PROGRESS_I18N.en)
  })
})

describe("contrat des styles QSectionProgress", () => {
  it("chaque classe posée par les composants existe dans main.css", () => {
    const classes = [
      "q-section-progress",
      "q-section-progress--contained",
      "q-section-progress--hidden",
      "q-section-progress--top-left",
      "q-section-progress--top-center",
      "q-section-progress--top-right",
      "q-section-progress--bottom-left",
      "q-section-progress--bottom-center",
      "q-section-progress--bottom-right",
      "q-section-progress__dismiss",
      "q-section-progress__card",
      "q-section-progress__card--open",
      "q-section-progress__wash",
      "q-section-progress__pill",
      "q-section-progress__ring",
      "q-section-progress__track",
      "q-section-progress__fill",
      "q-section-progress__label",
      "q-section-progress__list",
      "q-section-progress__item",
      "q-section-progress__item--active",
      "q-section-progress__item-dot",
      "q-section-progress__item-label",
    ]
    for (const cls of classes) {
      expect({ cls, present: css.includes(`.${cls}`) }).toEqual({ cls, present: true })
    }
  })

  it("la pastille est plaquée à un bord : safe-area en chaîne 0 → constant() → env()", () => {
    const block = css.slice(css.indexOf(".q-section-progress {"), css.indexOf(".q-section-progress--contained"))
    expect(block).toContain("padding-top: var(--q-sp-offset)")
    expect(block).toContain("padding-top: calc(constant(safe-area-inset-top) + var(--q-sp-offset))")
    expect(block).toContain("padding-top: calc(env(safe-area-inset-top) + var(--q-sp-offset))")
    expect(block).toContain("padding-bottom: calc(env(safe-area-inset-bottom)")
    expect(block).toContain("padding-left: calc(env(safe-area-inset-left)")
    expect(block).toContain("padding-right: calc(env(safe-area-inset-right)")
    expect(block).toContain("position: fixed")
  })

  it("la racine ancrée reste fixe, bornée au rectangle du conteneur (overflow hidden)", () => {
    const block = css.slice(css.indexOf(".q-section-progress--contained {"), css.indexOf(".q-section-progress--top-left"))
    expect(block).toContain("overflow: hidden")
    expect(block).not.toContain("position: absolute")
    const root = Bun.file(new URL("../components/QSectionProgress.vue", import.meta.url))
    return root.text().then((source) => {
      // position recopiée sur le rectangle du conteneur
      expect(source).toContain("getBoundingClientRect()")
      expect(source).toContain('style.top = `${b.top}px`')
      expect(source).toContain('style.width = `${b.width}px`')
      expect(source).toContain("ResizeObserver")
    })
  })

  it("la carte seule porte bordure, fond et ombre ; le voile est en couleur-mix", () => {
    const card = css.slice(css.indexOf(".q-section-progress__card {"), css.indexOf(".q-section-progress__card--open"))
    expect(card).toContain("border: 1px solid var(--border")
    expect(card).toContain("background-color: var(--card")
    expect(card).toContain("box-shadow:")
    expect(card).not.toContain("background-color: var(--q-sp-tint)")
    expect(css).toContain("background-color: var(--q-sp-tint)")
    expect(css).toContain("opacity: 0.09")
  })

  it("l'anneau : piste + trait rempli par stroke-dasharray, teinté par --q-sp-tint", () => {
    expect(css).toContain("transition:\n    stroke-dasharray 160ms linear,\n    stroke 240ms ease;")
    expect(css).toContain("stroke: var(--q-sp-tint)")
    expect(css).toContain("stroke: var(--border")
  })

  it("la liste plafonne à ~six rangs et défile au-delà", () => {
    const list = css.slice(css.indexOf(".q-section-progress__list {"), css.indexOf("@keyframes q-sp-list-in"))
    expect(list).toContain("max-height: 260px")
    expect(list).toContain("overflow-y: auto")
  })

  it("reduced-motion coupe transitions et animation", () => {
    const block = reducedMotionBlocks(css).find((b) => b.includes(".q-section-progress__card"))
    expect(block).toBeDefined()
    expect(block!).toContain("transition: none")
    expect(block!).toContain("animation: none")
  })
})

describe("contrat des composants QSectionProgress", () => {
  it("la racine expose l'API de panelui et les conventions dnax (v-model, modelValue undefined)", async () => {
    const root = await src("QSectionProgress")
    for (const prop of [
      "modelValue?: string",
      "defaultValue?: string",
      "scroll?: ScrollSectionsPosition",
      "progress?: number",
      "open?: boolean",
      "defaultOpen?: boolean",
      "placement?: SectionProgressPlacement",
      "offset?: number",
      "revealAt?: number",
      "haptics?: boolean",
      "label?: string",
    ]) {
      expect({ prop, present: root.includes(prop) }).toEqual({ prop, present: true })
    }
    expect(root).toContain("modelValue: undefined")
    expect(root).toContain("open: undefined")
    expect(root).toContain('"update:modelValue"')
    expect(root).toContain('"value-change"')
    expect(root).toContain('"update:open"')
    expect(root).toContain('"open-change"')
  })

  it("lit ses items dans le slot (valeur, couleur, texte) — la pastille montre la section lue", async () => {
    const root = await src("QSectionProgress")
    expect(root).toContain("slots.default")
    expect(root).toContain("QSectionProgressItem")
    expect(root).toContain("activeItem()")
    expect(root).toContain("sectionProgressAriaLabel")
    // le contexte est bien fourni aux items (sinon : aucun item actif)
    expect(root).toContain("provide(")
    expect(root).toContain("qSectionProgressKey")
  })

  it("anneau : deux cercles SVG, le rempli en stroke-dasharray tourné de -90°", async () => {
    const root = await src("QSectionProgress")
    expect(root).toContain("q-section-progress__track")
    expect(root).toContain("q-section-progress__fill")
    expect(root).toContain("stroke-dasharray")
    expect(root).toContain("rotate(-90")
  })

  it("se referme : voile cliquable, Échap, bouton retour (useOverlayBack)", async () => {
    const root = await src("QSectionProgress")
    expect(root).toContain("q-section-progress__dismiss")
    expect(root).toContain("useOverlayBack")
    expect(root).toContain('event.key === "Escape"')
    expect(root).toContain("SP_JUMP_TIMEOUT")
  })

  it("l'item appelle choose(value) et porte aria-current + sa teinte", async () => {
    const item = await src("QSectionProgressItem")
    expect(item).toContain("ctx?.choose(props.value)")
    expect(item).toContain("qSectionProgressKey")
    expect(item).toContain(':aria-current="selected')
    expect(item).toContain('role="menuitem"')
    expect(item).toContain("--q-sp-item-tint")
  })

  it("useScrollSections : la règle du bas de page et le garde de saut sont dans le composable", async () => {
    const hook = await Bun.file(new URL("./scrollSections.ts", import.meta.url)).text()
    expect(hook).toContain("isAtScrollEnd")
    expect(hook).toContain("pickScrollSection")
    expect(hook).toContain("progressFraction")
    expect(hook).toContain("SP_JUMP_TIMEOUT")
    expect(hook).toContain("scrollend")
    expect(hook).toContain("onMounted")
  })
})
