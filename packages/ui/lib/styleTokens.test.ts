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
    ["components/QSwitch.vue", "q-switch__track", ".q-switch__track"],
    ["components/QSwitch.vue", "q-switch__thumb", ".q-switch__thumb"],
    ["components/QSwitch.vue", "q-switch__label", ".q-switch__label"],
    ["components/QSwitch.vue", "q-switch--on", ".q-switch--on .q-switch__track"],
    ["components/QSwitch.vue", "q-switch--keep-color", ".q-switch--keep-color .q-switch__track"],
    ["components/QSwitch.vue", "q-switch--dense", ".q-switch--dense .q-switch__label"],
    ["components/QFileFormat.vue", "q-file-format__sheet", ".q-file-format__sheet"],
    ["components/QFileFormat.vue", "q-file-format__fold", ".q-file-format__fold"],
    ["components/QFileFormat.vue", "q-file-format__glyph", ".q-file-format__glyph"],
    ["components/QFileFormat.vue", "q-file-format__label", ".q-file-format__label"],
    ["components/QFileFormat.vue", "q-file-format--soft", ".q-file-format--soft"],
    ["components/QFileFormat.vue", "q-file-format--neutral", ".q-file-format--neutral"],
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

describe("alignement des colonnes de tableau", () => {
  it("l'alignement de colonne l'emporte sur le `text-align: left` de base des `th`", () => {
    // `.q-table__table th { text-align: left }` (0,1,1) bat `.q-table__cell--align-right`
    // (0,1,0) : sans le sélecteur porté par le tableau, l'en-tête restait à gauche pendant
    // que les cellules passaient à droite/centre.
    for (const dir of ["left", "center", "right"]) {
      const selector = `.q-table__table .q-table__cell--align-${dir}`
      const block = blockAfter(css, selector)
      expect({ selector, defined: block !== undefined }).toEqual({ selector, defined: true })
      expect({ selector, align: block!.includes(`text-align: ${dir};`) }).toEqual({
        selector,
        align: true,
      })
    }
  })

  it("QDataGrid pose la classe d'alignement sur l'en-tête ET sur les cellules", async () => {
    const grid = await Bun.file(new URL("../components/QDataGrid.vue", import.meta.url)).text()
    // en-tête : `[col.headerClass, headerClass, alignClass(col)]`
    expect(grid).toContain("[col.headerClass, headerClass, alignClass(col)]")
    // cellules : `alignClass(col)` dans cellClasses
    expect(grid).toContain("alignClass(col),")
    // colonne numérique sans `align` → à droite, comme ses valeurs
    expect(grid).toContain('col.align ?? (col.type === "number" ? "right" : "left")')
  })
})

describe("QBottomSheet : swipe tactile par défaut", () => {
  it("le panneau capte le geste tactile et `swipeable` vaut true par défaut", async () => {
    const src = await Bun.file(new URL("../components/QBottomSheet.vue", import.meta.url)).text()
    expect(src).toContain("swipeable: true")
    expect(src).toContain('@touchstart="onTouchStart"')
    expect(src).toContain('@touchmove="onTouchMove"')
    expect(src).toContain('@touchend="onTouchEnd"')
    expect(src).toContain('@touchcancel="onTouchEnd"')
    // désactivé seulement si la prop vaut explicitement false
    expect(src).toContain("if (!props.swipeable || !open.value) return")
  })
})

describe("QBottomSheet : radius aligné sur q-config-provider", () => {
  it("les coins hauts lisent `--q-bottom-sheet-radius` (fallback 16px)", () => {
    const block = blockAfter(css, "\n.q-bottom-sheet__panel {")
    expect(block).toBeDefined()
    expect(block!).toContain(
      "border-radius: var(--q-bottom-sheet-radius, 16px) var(--q-bottom-sheet-radius, 16px) 0 0;",
    )
  })

  it("le composant lit le radius de q-config-provider via useRadius(\"QBottomSheet\")", async () => {
    const src = await Bun.file(new URL("../components/QBottomSheet.vue", import.meta.url)).text()
    expect(src).toContain('useRadius("QBottomSheet", () => props.radius)')
    expect(src).toContain('"--q-bottom-sheet-radius": style["--q-radius"]!')
    // `rounded` explicite reste prioritaire (carré / valeur CSS)
    expect(src).toContain('if (props.rounded === false) return { borderRadius: "0" }')
    expect(src).toContain("if (typeof props.rounded === \"string\") return { borderRadius: props.rounded }")
  })
})

describe("QNotify : design « carte » des toasts", () => {
  const CLASSES = [
    "q-notify",
    "q-notify__badge",
    "q-notify__icon",
    "q-notify__spinner",
    "q-notify__body",
    "q-notify__message",
    "q-notify__caption",
    "q-notify__actions",
    "q-notify__action",
    "q-notify__close",
    "q-notify__close-icon",
    "q-notify__progress",
    "q-notify__progress--indeterminate",
  ]

  it("chaque classe du toast est posée par le composant ET stylée par le CSS", async () => {
    const vue = await Bun.file(new URL("../components/QNotifyToast.vue", import.meta.url)).text()
    for (const name of CLASSES) {
      expect({ name, inComponent: vue.includes(name) }).toEqual({ name, inComponent: true })
      expect({ name, inCss: css.includes(`.${name}`) }).toEqual({ name, inCss: true })
    }
  })

  it("la carte (thème `system`) lit les tokens (clair + sombre), pas une couleur en dur", () => {
    const block = blockAfter(css, "\n.q-notify {")
    expect(block).toBeDefined()
    // surface / texte / bordure / légende : variables du thème, remplies par les tokens
    expect(block!).toContain("--q-notify-bg: var(--card")
    expect(block!).toContain("--q-notify-fg: var(--card-foreground, var(--foreground")
    expect(block!).toContain("--q-notify-border: var(--border")
    expect(block!).toContain("--q-notify-muted: var(--muted-foreground")
    expect(block!).toContain("background-color: var(--q-notify-bg)")
    expect(block!).toContain("color: var(--q-notify-fg)")
    expect(block!).toContain("border: 1px solid var(--q-notify-border)")
    // la couleur de sévérité passe par la variable posée par le composant
    expect(block!).toContain("--q-notify-accent")
    // plus de fond sombre en dur (l'ancien design peignait `#1d1d1d` / `#fff`)
    expect(block!).not.toContain("background-color: #1d1d1d")
    expect(block!).not.toContain("background-color: #fff")
  })

  it("le composant compose le modificateur de barre par mode (`--determinate`, `--timer`…)", async () => {
    const vue = await Bun.file(new URL("../components/QNotifyToast.vue", import.meta.url)).text()
    expect(vue).toContain("`q-notify__progress--${progressMode}`")
  })

  it("la légende utilise la variable secondaire du thème (remplie par le token)", () => {
    const block = blockAfter(css, ".q-notify__caption {")
    expect(block).toBeDefined()
    expect(block!).toContain("var(--q-notify-muted)")
  })
})

describe("QNotify : thèmes (system | highlight | pastel | material | dark | slate)", () => {
  const THEMES = ["highlight", "pastel", "material", "dark", "slate"]

  it("chaque thème explicite a sa classe CSS (et le composant la compose)", async () => {
    const vue = await Bun.file(new URL("../components/QNotifyToast.vue", import.meta.url)).text()
    expect(vue).toContain("`q-notify--theme-${activeTheme}`")
    for (const theme of THEMES) {
      const selector = `.q-notify--theme-${theme}`
      const block = blockAfter(css, selector)
      expect({ theme, defined: block !== undefined }).toEqual({ theme, defined: true })
    }
  })

  it("`system` est le thème par défaut (normalizeNotifyTheme + ref partagée)", async () => {
    const mod = await import("./notify")
    expect(mod.normalizeNotifyTheme(undefined)).toBe("system")
    expect(mod.normalizeNotifyTheme("pastel")).toBe("pastel")
    expect(mod.normalizeNotifyTheme("nope")).toBe("system")
    expect(mod.NOTIFY_THEMES).toEqual(["system", "highlight", "pastel", "material", "dark", "slate"])
    expect(mod.notifyThemeSetting.value).toBe("system")
  })

  it("le provider expose la prop notifyTheme (défaut system) et la pousse dans le ref", async () => {
    const provider = await Bun.file(new URL("../components/QNotifyProvider.vue", import.meta.url)).text()
    expect(provider).toContain("notifyTheme: \"system\"")
    expect(provider).toContain("notifyThemeSetting.value = normalizeNotifyTheme(theme)")
    const q = await Bun.file(new URL("./q.ts", import.meta.url)).text()
    expect(q).toContain("notifyPlugin.setTheme = setNotifyTheme")
  })

  it("q-config-provider relaie notifyTheme au QNotifyProvider qu'il monte", async () => {
    const cfg = await Bun.file(new URL("../components/QConfigProvider.vue", import.meta.url)).text()
    expect(cfg).toContain('notifyTheme?: NotifyTheme')
    expect(cfg).toContain('notifyTheme: "system"')
    expect(cfg).toContain('<q-notify-provider :notify-theme="props.notifyTheme" />')
  })

  it("le radius suit le q-config-provider via `--q-notify-radius` (fallback 14px)", async () => {
    const block = blockAfter(css, "\n.q-notify {")
    expect(block).toBeDefined()
    expect(block!).toContain("border-radius: var(--q-notify-radius, 14px);")
    const vue = await Bun.file(new URL("../components/QNotifyToast.vue", import.meta.url)).text()
    expect(vue).toContain('useRadius("QNotifyToast", () => props.radius)')
    expect(vue).toContain('"--q-notify-radius": style["--q-radius"]!')
    const q = await Bun.file(new URL("./q.ts", import.meta.url)).text()
    expect(q).toContain("radius?: RadiusProp")
    expect(q).toContain("radius: current.radius ?? radius,")
  })

  it("material peint l'accent plein avec le texte contrasté, pas une couleur fixe", () => {
    const block = blockAfter(css, ".q-notify--theme-material {")
    expect(block).toBeDefined()
    expect(block!).toContain("--q-notify-bg: var(--q-notify-accent)")
    expect(block!).toContain("--q-notify-fg: var(--q-notify-accent-fg)")
    expect(block!).toContain("--q-notify-bar: var(--q-notify-accent-fg)")
  })

  it("dark et slate ont une surface sombre fixe avec texte clair", () => {
    const dark = blockAfter(css, ".q-notify--theme-dark {")
    expect(dark).toBeDefined()
    expect(dark!).toContain("--q-notify-bg: #1d1d1d")
    expect(dark!).toContain("--q-notify-fg: #fff")
    const slate = blockAfter(css, ".q-notify--theme-slate {")
    expect(slate).toBeDefined()
    expect(slate!).toContain("--q-notify-bg: #28313f")
    expect(slate!).toContain("--q-notify-fg: #f1f5f9")
  })

  it("pastel et highlight dérivent de l'accent (color-mix), sans couleur fixe", () => {
    const pastel = blockAfter(css, ".q-notify--theme-pastel {")
    expect(pastel).toBeDefined()
    expect(pastel!).toContain("color-mix(in srgb, var(--q-notify-accent)")
    const highlight = blockAfter(css, ".q-notify--theme-highlight {")
    expect(highlight).toBeDefined()
    expect(highlight!).toContain("--q-notify-badge-bg: var(--q-notify-accent)")
    expect(highlight!).toContain("border-left-color: var(--q-notify-accent)")
  })
})

describe("QSwitch : interrupteur binaire", () => {
  const vue = () => Bun.file(new URL("../components/QSwitch.vue", import.meta.url)).text()

  it("le CSS lit les variables posées par le composant, avec les fallbacks de `md`", () => {
    const root = blockAfter(css, "\n.q-switch {")
    expect(root).toBeDefined()
    for (const token of [
      "--q-switch-w: 38px;",
      "--q-switch-h: 22px;",
      "--q-switch-pad: 2px;",
      "--q-switch-thumb:",
      "--q-switch-travel:",
      "--q-switch-color: var(--primary);",
      "--q-switch-off-bg:",
    ]) {
      expect({ token, inRoot: root!.includes(token) }).toEqual({ token, inRoot: true })
    }
  })

  it("l'état allumé prend la couleur de la prop, l'éteint une variable à part", () => {
    const track = blockAfter(css, ".q-switch__track {")
    expect(track).toBeDefined()
    expect(track!).toContain("background-color: var(--q-switch-off-bg);")
    const on = blockAfter(css, ".q-switch--on .q-switch__track {")
    expect(on).toBeDefined()
    expect(on!).toContain("background-color: var(--q-switch-color);")
    // le pouce glisse de la course posée par le composant
    const thumbOn = blockAfter(css, ".q-switch--on .q-switch__thumb {")
    expect(thumbOn).toBeDefined()
    expect(thumbOn!).toContain("transform: translateX(var(--q-switch-travel));")
    expect(thumbOn!).toContain("background-color: var(--q-switch-fg);")
    expect(thumbOn!).toContain("color: var(--q-switch-color);")
    // le pouce allumé ne peut pas rester blanc : en thème sombre `--primary` est clair
    const root = blockAfter(css, "\n.q-switch {")
    expect(root!).toContain("--q-switch-fg: var(--primary-foreground")
  })

  it("le mode sombre ne touche que la piste éteinte (l'état allumé reste intact)", () => {
    const dark = blockAfter(css, ".q-switch--dark {")
    expect(dark).toBeDefined()
    expect(dark!).toContain("--q-switch-off-bg: rgb(255 255 255 / 0.28);")
    expect(dark!).not.toContain("background-color")
    const themeDark = blockAfter(css, ".dark .q-switch {")
    expect(themeDark).toBeDefined()
    expect(themeDark!).toContain("--q-switch-off-bg: rgb(255 255 255 / 0.28);")
  })

  it("le focus clavier est visible et les transitions respectent reduced-motion", () => {
    const focus = blockAfter(css, ".q-switch:focus-visible .q-switch__track {")
    expect(focus).toBeDefined()
    expect(focus!).toContain("outline: 2px solid var(--q-switch-color);")
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.q-switch__track,\s*\.q-switch__thumb \{\s*transition: none;/,
    )
  })

  it("le composant pose les variables, le rôle switch et l'état ARIA", async () => {
    const src = await vue()
    expect(src).toContain('role="switch"')
    expect(src).toContain(':aria-checked="isOn ? \'true\' : \'false\'"')
    expect(src).toContain('"--q-switch-w": `${m.width}px`')
    expect(src).toContain('"--q-switch-thumb": `${m.thumb}px`')
    expect(src).toContain('"--q-switch-travel": `${m.travel}px`')
    expect(src).toContain('"--q-switch-color": colorValue(props.color)')
    expect(src).toContain('"--q-switch-fg": foregroundFor(props.color)')
    expect(src).toContain("switchMetrics(props.size, props.dense)")
  })

  it("l'API suit QCheckbox : true-value / false-value, disable, readonly, dense", async () => {
    const src = await vue()
    for (const prop of ["trueValue", "falseValue", "color", "keepColor", "dense", "dark", "disable", "readonly", "label", "leftLabel", "checkedIcon", "uncheckedIcon", "size"]) {
      expect({ prop, declared: src.includes(prop) }).toEqual({ prop, declared: true })
    }
    expect(src).toContain("trueValue ?? true")
    expect(src).toContain("falseValue ?? false")
    expect(src).toContain("const isDisabled = computed(() => props.disable || props.readonly)")
  })

  it("est exporté par le barrel et typé dans QSkeleton", async () => {
    const index = await Bun.file(new URL("../index.ts", import.meta.url)).text()
    expect(index).toContain('export { default as QSwitch } from "./components/QSwitch.vue"')
    const skeleton = await Bun.file(new URL("../components/QSkeleton.vue", import.meta.url)).text()
    expect(skeleton).toContain('| "QSwitch"')
    expect(css).toContain(".q-skeleton--QSwitch")
  })
})

describe("QFileFormat : marqueur de type de fichier", () => {
  const vue = () => Bun.file(new URL("../components/QFileFormat.vue", import.meta.url)).text()

  it("la page lit les variables du format (fond, trait, encre, pli)", () => {
    const root = blockAfter(css, "\n.q-file-format {")
    expect(root).toBeDefined()
    for (const token of [
      "--qff-size: 40px;",
      "--qff-accent",
      "--qff-tone: var(--qff-accent",
      "--qff-page: var(--qff-tone)",
      "--qff-stroke: var(--qff-tone)",
      "--qff-ink: var(--qff-tone-fg)",
      "--qff-fold:",
    ]) {
      expect({ token, inRoot: root!.includes(token) }).toEqual({ token, inRoot: true })
    }
  })

  it("chaque variante redéfinit la page sans couleur en dur", () => {
    const soft = blockAfter(css, "\n.q-file-format--soft {")
    expect(soft).toBeDefined()
    expect(soft!).toContain("--qff-page: color-mix(in srgb, var(--qff-tone) 14%, transparent)")
    expect(soft!).toContain("--qff-ink: var(--qff-tone)")
    const outline = blockAfter(css, "\n.q-file-format--outline {")
    expect(outline).toBeDefined()
    expect(outline!).toContain("--qff-page: transparent")
    const neutral = blockAfter(css, "\n.q-file-format--neutral {")
    expect(neutral).toBeDefined()
    expect(neutral!).toContain("--qff-tone: var(--muted-foreground")
  })

  it("le composant pose les variables, le rôle img et l'aria-label, sans être focusable", async () => {
    const src = await vue()
    expect(src).toContain('"--qff-size": sizeValue.value')
    expect(src).toContain('"--qff-accent": tone.value')
    expect(src).toContain('"--qff-accent-fg": toneFg.value')
    expect(src).toContain('role="img"')
    expect(src).toContain(':aria-label="ariaLabel"')
    expect(src).toContain("`${text.value} file`")
    // pas de tabindex : marqueur passif
    expect(src).not.toContain("tabindex")
  })

  it("les helpers sont exportés par le barrel et consommés par les listes de fichiers", async () => {
    const index = await Bun.file(new URL("../index.ts", import.meta.url)).text()
    expect(index).toContain('export { default as QFileFormat } from "./components/QFileFormat.vue"')
    expect(index).toContain("fileFormatLabel")
    expect(index).toContain("FILE_FORMAT_COLORS")
    for (const file of [
      "../components/QFilePicker.vue",
      "../components/QUploader.vue",
      "../components/QSpreadsheet.vue",
    ]) {
      const vue = await Bun.file(new URL(file, import.meta.url)).text()
      expect({ file, uses: vue.includes("QFileFormat") }).toEqual({ file, uses: true })
    }
  })
})

describe("QFileFormat : le radius de q-config-provider s'applique à la page", () => {
  const vue = () => Bun.file(new URL("../components/QFileFormat.vue", import.meta.url)).text()

  it("le composant lit le radius de q-config-provider via useRadius(\"QFileFormat\")", async () => {
    const src = await vue()
    expect(src).toContain('useRadius("QFileFormat", () => props.radius)')
    // la prop `radius` existe (échelle ou booléen, comme les autres composants)
    expect(src).toContain("radius?: RadiusProp")
    // `true` = md (forme native inexistante ici)
    expect(src).toContain('effectiveRadius.value === true ? "md" : effectiveRadius.value')
    // le rayon passe par `radiusValue` (px de l'échelle) puis les unités du viewBox
    expect(src).toContain("radiusValue(scale)")
    expect(src).toContain("fileFormatCornerUnits(sizeValue.value, Number.parseFloat(px))")
    // le chemin du SVG est calculé, plus figé dans le template
    expect(src).toContain('<path class="q-file-format__sheet" :d="pagePath" />')
    expect(src).not.toContain("M6 4a2 2 0 0 1 2-2h20l10 10v32")
  })
})

describe("QMap — les marqueurs stylés (lib/mapMarker.ts) sont bien stylés par le CSS", () => {
  const marker = () => Bun.file(new URL("./mapMarker.ts", import.meta.url)).text()

  it("chaque classe émise par `markerMarkup` a sa règle dans main.css", async () => {
    const classes = [
      "q-map__marker",
      "q-map__marker-inner",
      "q-map__marker-shape",
      "q-map__marker-pin",
      "q-map__marker-head",
      "q-map__marker-icon",
      "q-map__marker-img",
      "q-map__marker-badge",
      "q-map__marker-pulse",
    ]
    const src = await marker()
    for (const cls of classes) {
      expect({ cls, inMarkup: src.includes(cls) }).toEqual({ cls, inMarkup: true })
      expect({ cls, inCss: css.includes(`.${cls}`) }).toEqual({ cls, inCss: true })
    }
  })

  it("les quatre formes ont leur règle CSS", () => {
    for (const shape of ["pin", "dot", "square", "avatar"]) {
      expect({ shape, rule: css.includes(`.q-map__marker--${shape}`) }).toEqual({
        shape,
        rule: true,
      })
    }
  })

  it("la racine du marqueur ne porte Ni position Ni transform (MapLibre y pose son transform)", () => {
    const root = blockAfter(css, "\n.q-map__marker {")
    expect(root).toBeDefined()
    expect(root!).not.toContain("position:")
    expect(root!).not.toContain("transform:")
    expect(root!).toContain("--q-map-marker-size")
    expect(root!).toContain("--q-map-marker-bg")
    expect(root!).toContain("--q-map-marker-fg")
  })

  it("l'épingle a le bon ratio et une ombre qui suit la forme", () => {
    const pin = blockAfter(css, "\n.q-map__marker--pin {")
    expect(pin).toBeDefined()
    expect(pin!).toContain("calc(var(--q-map-marker-size) * 1.3125)")
    const shape = blockAfter(css, "\n.q-map__marker-shape {")
    expect(shape!).toContain("drop-shadow")
  })

  it("le halo pulsant respecte prefers-reduced-motion", () => {
    expect(css).toContain("@keyframes q-map-marker-pulse")
    expect(css).toContain("prefers-reduced-motion")
  })
})

describe("QMap — le moteur consomme les nouveaux marqueurs", () => {
  it("MapLibre et Leaflet passent par `createMarkerElement` et l'ancre suit la forme", async () => {
    const engine = await Bun.file(new URL("./mapEngine.ts", import.meta.url)).text()
    const leaflet = await Bun.file(new URL("./mapLeaflet.ts", import.meta.url)).text()
    expect(engine).toContain("createMarkerElement(mark, input.colors(mark.color))")
    expect(engine).toContain("anchor: markerAnchor(mark)")
    expect(leaflet).toContain("createMarkerElement(mark, input.colors(mark.color))")
    // plus d'ancienne épingle monochrome
    expect(leaflet).not.toContain("pinIcon")
    expect(engine).not.toContain("input.color(")
  })

  it("QMap résout fond + encre (token → variable CSS qui suit le thème)", async () => {
    const map = await Bun.file(new URL("../components/QMap.vue", import.meta.url)).text()
    expect(map).toContain("colors: colorsOf")
    expect(map).toContain("var(--${value}-foreground, #fff)")
    expect(map).toContain("contrastText(raw)")
  })
})

describe("QMap — marqueur sans contenu : un point par défaut", () => {
  it("la tête vide reçoit un point plein (classe `.q-map__marker-head:empty::after`)", () => {
    expect(css).toContain(".q-map__marker-head:empty::after")
    expect(css).toContain("background: var(--q-map-marker-fg)")
  })
})

describe("QMap — la silhouette de l'épingle reste SOUS la tête (piège Leaflet)", () => {
  it("Leaflet met z-index 200 sur les svg → nos règles l'écrasent explicitement", () => {
    expect(css).toContain(".q-map .q-map__marker-shape {")
    expect(css).toContain(".q-map .q-map__marker-head {")
    const shape = blockAfter(css, "\n.q-map .q-map__marker-shape {")
    const head = blockAfter(css, "\n.q-map .q-map__marker-head {")
    expect(shape).toContain("z-index: 0")
    expect(head).toContain("z-index: 1")
  })
})

describe("échelle de hauteur des contrôles (--q-control-h) — bouton = champ", () => {
  it("les deux tokens existent dans :root", () => {
    const root = blockAfter(css, "\n:root {", css.indexOf("===== Tokens globaux ====="))
    expect(root).toBeDefined()
    expect(root!).toContain("--q-control-h: 36px;")
    expect(root!).toContain("--q-control-h-dense: 30px;")
  })

  it("le bouton par défaut (md) et le contrôle de champ lisent la MÊME variable", () => {
    const btn = blockAfter(css, "\n.q-btn {")
    const md = blockAfter(css, "\n.q-btn--md {")
    const denseBtn = blockAfter(css, "\n.q-btn--dense {")
    const control = blockAfter(css, "\n.q-field__control {")
    const denseControl = blockAfter(css, "\n.q-field--dense .q-field__control {")
    expect(btn!).toContain("--q-btn-h: var(--q-control-h);")
    expect(md!).toContain("--q-btn-h: var(--q-control-h);")
    expect(denseBtn!).toContain("--q-btn-h: var(--q-control-h-dense);")
    expect(control!).toContain("min-height: var(--q-control-h);")
    expect(denseControl!).toContain("min-height: var(--q-control-h-dense);")
  })

  it("plus aucune hauteur de contrôle en dur (40 px / 38 px / 32 px)", () => {
    const control = blockAfter(css, "\n.q-field__control {")
    expect(control!).not.toContain("min-height: 40px")
    const native = blockAfter(css, "\n.q-input .q-field__native {")
    // le natif lit la hauteur de contenu du contrôle (34 px par défaut)
    expect(native!).toContain("height: var(--q-field-content-h);")
    expect(native!).not.toContain("height: 38px")
    const controlBlock = blockAfter(css, "\n.q-field__control {")
    expect(controlBlock!).toContain("--q-field-content-h: calc(var(--q-control-h) - 2px);")
    const dense = blockAfter(css, "\n.q-field--dense .q-field__control {")
    expect(dense!).not.toContain("min-height: 32px")
  })

  it("les champs composites (label-inside, textarea, tag, chat, otp) suivent les tokens", () => {
    // label-inside : plus de surbaute — le label flotte sur la bordure ou dans le haut du fond
    expect(blockAfter(css, "\n.q-field--label-inside .q-field__control {")).toContain(
      "min-height: var(--q-control-h);",
    )
    expect(blockAfter(css, "\n.q-field--label-inside.q-field--dense .q-field__control {")).toContain(
      "min-height: var(--q-control-h-dense);",
    )
    // filled : le haut du fond porte le label → le contenu se raccourcit
    expect(blockAfter(css, "\n.q-field--label-inside.q-field--filled .q-field__control {")).toContain(
      "--q-field-content-h: calc(var(--q-control-h) - 14px);",
    )
    expect(blockAfter(css, "\n.q-input-textarea .q-field__control {")).toContain("padding: 7px 12px;")
    expect(blockAfter(css, "\n.q-input-tag__control {")).toContain("padding-top: 4px;")
    expect(blockAfter(css, "\n.q-field--dense.q-input-tag .q-input-tag__control {")).toContain(
      "padding-top: 2px;",
    )
    const otp = blockAfter(css, "\n.q-input-otp__box {")
    expect(otp!).toContain("height: var(--q-control-h);")
    expect(otp!).toContain("width: var(--q-control-h);")
    const chat = Bun.file(new URL("../components/QInputChat.vue", import.meta.url)).text()
    return chat.then((src) => {
      expect(src).toContain("--q-input-chat-field-height: calc(var(--q-control-h) - 2px);")
      expect(src).toContain("--q-input-chat-field-height: calc(var(--q-control-h-dense) - 2px);")
    })
  })
})

describe("QMap / champs : le texte du contrôle ne suit pas le line-height de la page", () => {
  it("`.q-field__control` fixe son line-height (un thème à 1,75 débordait la zone de contenu)", () => {
    const control = blockAfter(css, "\n.q-field__control {")
    expect(control).toBeDefined()
    expect(control!).toContain("line-height: 1.25;")
  })
})

describe("QHeatmap — options bklit (survol, opacité de ligne, légende)", () => {
  it("l'opacité de ligne passe par une variable pour que le survol la multiplie", () => {
    const block = blockAfter(css, ".q-heatmap__grid:has(.q-heatmap__cell:hover)")
    expect(block).toBeDefined()
    expect(block!).toContain("--q-heatmap-row-opacity")
    expect(block!).toContain("--q-heatmap-inactive-opacity")
    expect(block!).toContain("calc(")
  })

  it("la case lit `--q-heatmap-row-opacity` (pas d'opacity inline qui écraserait le survol)", async () => {
    const sfc = await Bun.file(new URL("../components/QHeatmap.vue", import.meta.url)).text()
    const cellStyle = blockAfter(sfc, "const cellStyle = (cell: HeatmapCell)")
    expect(cellStyle).toBeDefined()
    expect(cellStyle!).toContain('style["--q-heatmap-row-opacity"]')
    expect(cellStyle!).not.toContain("style.opacity =")
  })

  it("la légende dégradée existe et mesure 5 cases + 4 gouttières", () => {
    const block = blockAfter(css, ".q-heatmap__gradient {")
    expect(block).toBeDefined()
    expect(block!).toContain("calc(var(--q-heatmap-cell) * 5")
  })

  it("l'animation d'apparition utilise `backwards` (le survol reste maître après)", () => {
    const block = blockAfter(css, ".q-heatmap__cell[style*=\"--q-heatmap-delay\"] {")
    expect(block).toBeDefined()
    expect(block!).toContain("backwards")
    expect(block!).not.toContain("both")
  })
})

describe("QChoropleth — carte choroplèthe", () => {
  it("les classes du composant sont stylées (régions, graticule, marqueurs, tooltip)", () => {
    const selectors = [
      ".q-choropleth__svg",
      ".q-choropleth__region",
      ".q-choropleth__graticule",
      ".q-choropleth__marker-shape",
      ".q-choropleth__marker-pulse",
      ".q-choropleth__tooltip",
      ".q-choropleth__indicator",
    ]
    for (const selector of selectors) expect({ selector, present: css.includes(selector) }).toEqual({ selector, present: true })
  })

  it("l'atténuation au survol lit `--q-choropleth-faded-opacity` (pas une valeur en dur)", () => {
    const block = blockAfter(css, ".q-choropleth__regions:hover .q-choropleth__region:not(:hover)")
    expect(block).toBeDefined()
    expect(block!).toContain("var(--q-choropleth-faded-opacity")
  })

  it("le composant pose les classes attendues et lit la prop `faded-opacity`", async () => {
    const vue = await Bun.file(new URL("../components/QChoropleth.vue", import.meta.url)).text()
    for (const cls of ["q-choropleth__region", "q-choropleth__graticule", "q-choropleth__markers", "q-choropleth__tooltip"]) {
      expect({ cls, present: vue.includes(cls) }).toEqual({ cls, present: true })
    }
    expect(vue).toContain("--q-choropleth-faded-opacity")
  })
})

describe("QGlobe — globe orthographique + carte plate", () => {
  it("les classes du composant sont stylées", () => {
    const selectors = [
      ".q-globe__svg",
      ".q-globe__sphere",
      ".q-globe__region",
      ".q-globe__graticule",
      ".q-globe__marker-dot",
      ".q-globe__marker-pulse",
      ".q-globe__tooltip",
      ".q-globe__toggle",
      ".q-globe__zoom",
    ]
    for (const selector of selectors) expect({ selector, present: css.includes(selector) }).toEqual({ selector, present: true })
  })

  it("la caméra zoome autour du centre du cadre", async () => {
    const src = await Bun.file(new URL("../lib/globe.ts", import.meta.url)).text()
    expect(src).toContain("translate(${round2(cx + px)} ${round2(cy + py)}) scale(${round2(k)})")
  })

  it("le composant pose les classes attendues et le fondu globe ↔ carte", async () => {
    const vue = await Bun.file(new URL("../components/QGlobe.vue", import.meta.url)).text()
    for (const cls of ["q-globe__regions", "q-globe__markers", "q-globe__toggle", "q-globe__zoom"]) {
      expect({ cls, present: vue.includes(cls) }).toEqual({ cls, present: true })
    }
    expect(vue).toContain("q-globe-fade")
    expect(css).toContain(".q-globe-fade-enter-active")
  })
})
