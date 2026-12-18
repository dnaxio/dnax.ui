// Contrat des **styles** (`styles/main.css` et les composants) :
//  1. tokens de thème (couche `@layer dnax-tokens`) — voir plus bas ;
//  2. classes de style **partagées** entre un composant et la feuille : une divergence des deux
//     côtés (classe renommée d'un seul côté) est un échec **silencieux** — aucune erreur, juste
//     un style qui ne s'applique plus.
//
// Test de contenu de fichier : la seule vérification possible sans navigateur (règle projet).
import { describe, expect, it } from "bun:test"

const css = await Bun.file(new URL("../styles/main.css", import.meta.url)).text()

/** Contenu d'un bloc `selector { … }` (accolades équilibrées), à partir de `from`. */
function blockAfter(source: string, selector: string, from = 0): string | undefined {
  const at = source.indexOf(selector, from)
  if (at === -1) return undefined
  const open = source.indexOf("{", at)
  if (open === -1) return undefined
  let depth = 0
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++
    else if (source[i] === "}") {
      depth--
      if (depth === 0) return source.slice(open + 1, i)
    }
  }
  return undefined
}

/** Propriétés personnalisées (`--x:`) déclarées dans un bloc. */
function tokensOf(block: string): Set<string> {
  const out = new Set<string>()
  for (const m of block.matchAll(/(--[\w-]+)\s*:/g)) out.add(m[1]!)
  return out
}

const tokensLayerAt = css.indexOf("@layer dnax-tokens")
const lightBlock = blockAfter(css, ":root", tokensLayerAt)
const darkBlock = blockAfter(css, ".dark", tokensLayerAt)

/** Tokens sémantiques (surfaces + texte) — doivent exister dans les deux thèmes. */
const SEMANTIC = ["--background", "--foreground", "--card", "--muted", "--muted-foreground", "--border"]

describe("tokens de thème (clair / sombre)", () => {
  it("la couche @layer dnax-tokens contient les deux thèmes", () => {
    expect(tokensLayerAt).toBeGreaterThan(-1)
    expect(lightBlock).toBeDefined()
    expect(darkBlock).toBeDefined()
  })

  it("clair et sombre définissent les mêmes tokens sémantiques", () => {
    const light = tokensOf(lightBlock!)
    const dark = tokensOf(darkBlock!)
    for (const token of SEMANTIC) {
      expect({ token, inLight: light.has(token) }).toEqual({ token, inLight: true })
      expect({ token, inDark: dark.has(token) }).toEqual({ token, inDark: true })
    }
  })

  it("tout `var(--muted-foreground…)` a un token défini (pas seulement un fallback)", () => {
    // Le token est référencé ailleurs dans la feuille : il doit exister en clair ET en sombre.
    expect(css.includes("var(--muted-foreground")).toBe(true)
    expect(tokensOf(lightBlock!)).toContain("--muted-foreground")
    expect(tokensOf(darkBlock!)).toContain("--muted-foreground")
  })

  it("les descriptions de dialog et de bottom sheet lisent le token (plus de noir en dur)", () => {
    for (const selector of [".q-dialog__description", ".q-bottom-sheet__description"]) {
      const block = blockAfter(css, selector)
      expect({ selector, defined: block !== undefined }).toEqual({ selector, defined: true })
      expect({ selector, usesToken: block!.includes("var(--muted-foreground") }).toEqual({
        selector,
        usesToken: true,
      })
      expect({ selector, hardcodedBlack: block!.includes("color: rgb(0 0 0 / 0.6)") }).toEqual({
        selector,
        hardcodedBlack: false,
      })
    }
  })

  it("plus aucune couleur de texte secondaire en noir codé en dur", () => {
    // Le token clair vaut exactement `rgb(0 0 0 / 0.6)` → la migration est transparente en clair
    // et corrige le sombre. On interdit donc la forme littérale (le fallback du token reste permis :
    // il s'écrit `var(--muted-foreground, rgb(0 0 0 / 0.6))`).
    // ⚠️ Lookbehind : `background-color: …` **contient** la sous-chaîne `color: …`.
    expect(/(?<!-)color: rgb\(0 0 0 \/ 0\.6\)/.test(css)).toBe(false)
  })
})

describe("classes de style (composant ↔ CSS)", () => {
  /** `[fichier du composant, classe, sélecteur CSS attendu]` */
  const CONTRACTS: [string, string, string][] = [
    [
      "components/QDialogHeader.vue",
      "q-dialog__header-text--with-description",
      ".q-dialog__header-text--with-description .q-dialog__title",
    ],
    [
      "components/QBottomSheetHeader.vue",
      "q-bottom-sheet__header-text--with-description",
      ".q-bottom-sheet__header-text--with-description .q-bottom-sheet__title",
    ],
    ["components/QCollapse.vue", "q-collapse--guide", ".q-collapse--guide .q-collapse__inner"],
    ["components/QTabs.vue", "q-tabs--arrows", ".q-tabs--arrows .q-tabs__content"],
    [
      "components/QTabs.vue",
      "q-tabs--scroll-start",
      ".q-tabs--arrows.q-tabs--scroll-start .q-tabs__content",
    ],
    [
      "components/QTabs.vue",
      "q-tabs--scroll-end",
      ".q-tabs--arrows.q-tabs--scroll-end .q-tabs__content",
    ],
    ["components/QTable.vue", "q-table__rows-native", ".q-table__rows-native"],
    ["components/internal/QTimeRow.vue", "q-datetime-picker__select", ".q-datetime-picker__select"],
    ["components/internal/QTimeRow.vue", "q-datetime-picker__time", ".q-datetime-picker__time"],
    ["components/QDateTimePicker.vue", "q-datetime-picker__done", ".q-datetime-picker__done"],
  ]

  for (const [file, className, selector] of CONTRACTS) {
    it(`« ${className} » est posée par le composant ET stylée par le CSS`, async () => {
      const vue = await Bun.file(new URL(`../${file}`, import.meta.url)).text()
      expect({ file, inComponent: vue.includes(className) }).toEqual({ file, inComponent: true })
      expect({ selector, inCss: css.includes(selector) }).toEqual({ selector, inCss: true })
    })
  }

  it("une description ajoute aussi de l'air AVANT le séparateur (padding-bottom)", () => {
    // Le séparateur est le `border-bottom` de l'en-tête : sans ce padding, le trait colle
    // au texte de la description.
    for (const selector of [
      ".q-dialog__header-text--with-description",
      ".q-bottom-sheet__header-text--with-description",
    ]) {
      const block = blockAfter(css, selector)
      expect({ selector, defined: block !== undefined }).toEqual({ selector, defined: true })
      expect({ selector, padded: block!.includes("padding-bottom") }).toEqual({
        selector,
        padded: true,
      })
    }
  })
})

describe("fondu de défilement des tabs (thème-agnostique)", () => {
  const block = blockAfter(css, ".q-tabs--arrows .q-tabs__content")

  it("le fondu est un masque alpha (`#fff`), sans couleur de thème", () => {
    // `#fff` est opaque en mode `alpha` ET `luminance` (ancien WebKit).
    expect({ defined: block !== undefined }).toEqual({ defined: true })
    expect({ hasMask: block!.includes("mask-image") }).toEqual({ hasMask: true })
    expect({ opaque: block!.includes("#fff") }).toEqual({ opaque: true })
    // Aucune couleur de surface : le fondu ne peut pas se désaligner d'un thème à l'autre.
    expect({ themeColor: block!.includes("var(--card") }).toEqual({ themeColor: false })
    expect({ hardcodedBlack: block!.includes("rgb(0 0 0") }).toEqual({ hardcodedBlack: false })
  })

  it("le fondu suit l'axe des tabs (horizontal → to right, vertical → to bottom)", () => {
    const vertical = blockAfter(css, ".q-tabs--vertical.q-tabs--arrows .q-tabs__content")
    expect({ defined: vertical !== undefined }).toEqual({ defined: true })
    expect({ right: block!.includes("to right") }).toEqual({ right: true })
    expect({ bottom: vertical!.includes("to bottom") }).toEqual({ bottom: true })
  })
})

describe("pagination de QTable", () => {
  it("le sélecteur « lignes par page » est un `<select>` natif stylé, sans QSelect", async () => {
    const vue = await Bun.file(new URL("../components/QTable.vue", import.meta.url)).text()
    // Un composant de champ (QSelect) réserve label + hint → footer trop haut et mal aligné.
    expect({ nativeSelect: /<select\b/.test(vue) }).toEqual({ nativeSelect: true })
    expect({ usesQSelect: vue.includes("<q-select") }).toEqual({ usesQSelect: false })
    expect({ class: vue.includes("q-table__rows-native") }).toEqual({ class: true })
    expect({ styled: css.includes(".q-table__rows-native") }).toEqual({ styled: true })
  })

  it("la liste vient de la prop publique `rows-per-page-options` (aucun tableau dérivé)", async () => {
    const vue = await Bun.file(new URL("../components/QTable.vue", import.meta.url)).text()
    expect({ fromProp: vue.includes('v-for="opt in rowsPerPageOptions"') }).toEqual({
      fromProp: true,
    })
    expect({ derived: vue.includes("rowsPerPageChoices") }).toEqual({ derived: false })
  })
})

describe("champs — placement du label", () => {
  const FIELDS = [
    "QInput",
    "QSelect",
    "QAutocomplete",
    "QInputPassword",
    "QInputTextarea",
    "QDatePicker",
    "QCountryPicker",
    "QInputTag",
    "QInputCurrency",
    "QInputChat",
  ]

  for (const name of FIELDS) {
    it(`${name} expose la prop labelPlacement`, async () => {
      const vue = await Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()
      expect({ name, prop: vue.includes("labelPlacement") }).toEqual({ name, prop: true })
    })
  }

  it("le placement `inside` pose la classe `q-field--label-inside`", async () => {
    for (const name of [
      "QInput",
      "QSelect",
      "QAutocomplete",
      "QInputTextarea",
      "QDatePicker",
      "QCountryPicker",
      "QInputTag",
      "QInputCurrency",
      "QInputChat",
    ]) {
      const vue = await Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()
      expect({ name, inside: vue.includes('labelPlacement === "inside"') }).toEqual({
        name,
        inside: true,
      })
      expect({ name, cls: vue.includes("q-field--label-inside") }).toEqual({
        name,
        cls: true,
      })
    }
  })

  it("`stack-label` ne pilote que l'état, jamais le placement", async () => {
    for (const name of [
      "QInput",
      "QSelect",
      "QAutocomplete",
      "QInputTextarea",
      "QDatePicker",
      "QCountryPicker",
      "QInputTag",
      "QInputCurrency",
      "QInputChat",
    ]) {
      const vue = await Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()
      // Le placement ne dépend QUE de `labelPlacement` (plus d'implication `stack-label ⇒ inside`)
      expect({
        name,
        placement: vue.includes(
          'const labelInside = computed(() => props.labelPlacement === "inside")',
        ),
      }).toEqual({ name, placement: true })
      expect({
        name,
        implication: vue.includes('props.labelPlacement === "inside" || props.stackLabel'),
      }).toEqual({ name, implication: false })
      // `stack-label` reste lu pour l'état de flottement (floatActive)
      expect({ name, state: vue.includes("props.stackLabel") }).toEqual({ name, state: true })
    }
  })

  it("le label flottant est stylé pour chaque variante", () => {
    for (const selector of [
      ".q-field--label-inside.q-field--float:not(.q-field--filled):not(.q-field--borderless) .q-field__label",
      ".q-field--label-inside.q-field--float.q-field--filled .q-field__label",
      ".q-field--label-inside.q-field--float.q-field--borderless .q-field__label",
    ]) {
      expect({ selector, present: css.includes(selector) }).toEqual({ selector, present: true })
    }
  })
})

describe("mode sombre des contrôles", () => {
  it("la bordure noire du checkbox / radio décoché est corrigée en sombre", () => {
    // Base claire : bordure codée en dur (le variant `--dark` du composant la corrige, mais
    // il faut aussi le **mode sombre du thème**) — sinon le contrôle est invisible en dark.
    expect(css.includes("border: 2px solid rgb(0 0 0 / 0.45)")).toBe(true)
    for (const selector of [".dark .q-checkbox__box", ".dark .q-radio__circle"]) {
      expect({ selector, present: css.includes(selector) }).toEqual({ selector, present: true })
    }
  })
})

describe("en-têtes de panneau : safe-area", () => {
  // La safe-area doit **s'ajouter** au padding de base, jamais le remplacer : sinon, sans
  // encoche (`env()` = 0), le titre et le × collent au bord haut.
  const PANEL_HEADERS = [
    ".q-select__sheet--dialog .q-select__sheet-header",
    ".q-date-picker__sheet--dialog .q-date-picker__sheet-header",
    ".q-country-picker__sheet--dialog .q-country-picker__sheet-header",
  ]

  for (const selector of PANEL_HEADERS) {
    it(`« ${selector} » ajoute la safe-area à un padding de base`, () => {
      const block = blockAfter(css, selector)
      expect({ selector, defined: block !== undefined }).toEqual({ selector, defined: true })
      expect({ selector, adds: block!.includes("calc(env(safe-area-inset-top) + 16px)") }).toEqual({
        selector,
        adds: true,
      })
      expect({ selector, bare: block!.includes("padding-top: env(safe-area-inset-top);") }).toEqual({
        selector,
        bare: false,
      })
    })
  }
})
