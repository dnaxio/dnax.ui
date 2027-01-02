// QPlan — logique pure (statuts, comptage, i18n) + contrat des styles et de la
// composition (Steps ↔ Step, Steps → Plan.counts → Progress).
import { describe, expect, it } from "bun:test"
import {
  PLAN_I18N,
  PLAN_STEP_STATUSES,
  countPlanSteps,
  isPlanStepSettled,
  normalizePlanStatus,
  planProgressLabel,
  planTexts,
} from "./plan"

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

describe("statuts d'étape", () => {
  it("expose les quatre statuts dans l'ordre du parcours", () => {
    expect(PLAN_STEP_STATUSES).toEqual(["pending", "active", "done", "skipped"])
  })

  it("done et skipped comptent comme réglées, active et pending non", () => {
    expect(isPlanStepSettled("done")).toBe(true)
    expect(isPlanStepSettled("skipped")).toBe(true)
    expect(isPlanStepSettled("active")).toBe(false)
    expect(isPlanStepSettled("pending")).toBe(false)
    expect(isPlanStepSettled(undefined)).toBe(false)
  })

  it("retombe sur pending pour un statut absent ou inconnu", () => {
    expect(normalizePlanStatus("done")).toBe("done")
    expect(normalizePlanStatus("active")).toBe("active")
    expect(normalizePlanStatus("skipped")).toBe("skipped")
    expect(normalizePlanStatus("n'importe quoi")).toBe("pending")
    expect(normalizePlanStatus(null)).toBe("pending")
  })
})

describe("countPlanSteps", () => {
  it("compte les étapes réglées et le total", () => {
    expect(
      countPlanSteps([
        { status: "done" },
        { status: "done" },
        { status: "active" },
        { status: "skipped" },
      ]),
    ).toEqual({ done: 3, total: 4 })
  })

  it("un plan vide compte 0 / 0", () => {
    expect(countPlanSteps([])).toEqual({ done: 0, total: 0 })
  })

  it("une étape sans statut est pending (non réglée)", () => {
    expect(countPlanSteps([{}, { status: null }])).toEqual({ done: 0, total: 2 })
  })
})

describe("libellés i18n", () => {
  it("choisit la langue du provider (fr sinon en)", () => {
    expect(planTexts("fr")).toEqual(PLAN_I18N.fr)
    expect(planTexts("en")).toEqual(PLAN_I18N.en)
    expect(planTexts(undefined)).toEqual(PLAN_I18N.en)
  })

  it("remplace {done} et {total} dans la progression", () => {
    expect(planProgressLabel(PLAN_I18N.en, 2, 4)).toBe("2 of 4")
    expect(planProgressLabel(PLAN_I18N.fr, 3, 5)).toBe("3 sur 5")
  })

  it("ne rend rien sans étape à compter (0 of 0 est pire que le silence)", () => {
    expect(planProgressLabel(PLAN_I18N.en, 0, 0)).toBeNull()
  })
})

describe("contrat des styles QPlan", () => {
  it("chaque classe posée par les composants existe dans main.css", () => {
    const classes = [
      "q-plan",
      "q-plan__header",
      "q-plan__heading",
      "q-plan__icon",
      "q-plan__title",
      "q-plan__description",
      "q-plan__action",
      "q-plan__progress",
      "q-plan__trigger",
      "q-plan__chevron",
      "q-plan__content",
      "q-plan__content-inner",
      "q-plan__steps",
      "q-plan__step",
      "q-plan__rail",
      "q-plan__marker",
      "q-plan__check",
      "q-plan__dot",
      "q-plan__connector",
      "q-plan__body",
      "q-plan__body--last",
      "q-plan__step-title",
      "q-plan__step-description",
      "q-plan__meta",
      "q-plan__footer",
      "q-plan__footer--end",
      "q-plan__shimmer",
    ]
    for (const cls of classes) {
      expect({ cls, present: css.includes(`.${cls}`) }).toEqual({ cls, present: true })
    }
  })

  it("les quatre statuts sont stylés et le connecteur se remplit derrière une étape faite", () => {
    for (const status of PLAN_STEP_STATUSES) {
      expect(css).toContain(`.q-plan__step[data-status="${status}"] .q-plan__marker`)
    }
    expect(css).toContain('.q-plan__step[data-status="done"] .q-plan__connector')
    expect(css).toContain('.q-plan__step[data-status="skipped"] .q-plan__step-title')
    expect(css).toContain("text-decoration: line-through")
  })

  it("le shimmer utilise background-clip: text et se coupe sous prefers-reduced-motion", () => {
    expect(css).toContain("@keyframes q-shimmer")
    expect(css).toContain("-webkit-background-clip: text")
    const block = reducedMotionBlocks(css).find((b) => b.includes(".q-plan__shimmer"))
    expect(block).toBeDefined()
    expect(block!).toContain("animation: none")
  })

  it("le pied étire ses actions par défaut (stretch) et les tasse avec --end", () => {
    expect(css).toContain(".q-plan__footer > *")
    expect(css).toContain("flex: 1 1 0")
    expect(css).toContain(".q-plan__footer--end > *")
    expect(css).toContain("flex: 0 0 auto")
  })
})

describe("contrat de composition QPlan", () => {
  it("QPlan fournit le contexte (streaming, open, counts) et émet update:modelValue", async () => {
    const plan = await src("QPlan")
    expect(plan).toContain("qPlanKey")
    expect(plan).toContain('"update:modelValue"')
    expect(plan).toContain("isStreaming")
    expect(plan).toContain("reportCounts")
    // piège booléen : modelValue undefined pour que default-open marche sans v-model
    expect(plan).toContain("modelValue: undefined")
    expect(plan).toContain("defaultOpen: true")
  })

  it("QPlanSteps enregistre les étapes, les compte et rapporte au plan", async () => {
    const steps = await src("QPlanSteps")
    expect(steps).toContain("qPlanStepsKey")
    expect(steps).toContain("register")
    expect(steps).toContain("unregister")
    expect(steps).toContain("countPlanSteps")
    expect(steps).toContain("reportCounts")
    expect(steps).toContain('role="list"')
  })

  it("QPlanStep s'enregistre au montage, reçoit `last` du rail et porte data-status", async () => {
    const step = await src("QPlanStep")
    expect(step).toContain("steps?.register(uid, status)")
    expect(step).toContain("steps?.isLast(uid)")
    expect(step).toContain(':data-status="status"')
    expect(step).toContain('role="listitem"')
    expect(step).toContain("normalizePlanStatus")
    // seule l'étape active scintille
    expect(step).toContain("status.value !== \"active\"")
  })

  it("QPlanProgress lit le comptage du plan et n'affiche rien sans total", async () => {
    const progress = await src("QPlanProgress")
    expect(progress).toContain("plan?.counts.value")
    expect(progress).toContain('v-if="label"')
    expect(progress).toContain("planProgressLabel")
  })

  it("QPlanTrigger gère aria-expanded et retourne son chevron en ouvert", async () => {
    const trigger = await src("QPlanTrigger")
    expect(trigger).toContain("<button")
    expect(trigger).toContain(":aria-expanded")
    expect(trigger).toContain("aria-label")
    expect(trigger).toContain("icons.chevronDown")
    expect(css).toContain('.q-plan__trigger[aria-expanded="true"] .q-plan__chevron')
  })

  it("QPlanHeader trie icône / titres / action", async () => {
    const header = await src("QPlanHeader")
    expect(header).toContain("QPlanIcon")
    expect(header).toContain("QPlanAction")
    expect(header).toContain("RenderNodes")
    expect(header).toContain("q-plan__heading")
  })

  it("QPlanContent se replie sans être démonté (hauteur mesurée)", async () => {
    const content = await src("QPlanContent")
    expect(content).toContain("scrollHeight")
    expect(content).toContain("transitionend")
    expect(content).toContain("plan?.open")
  })

  it("QPlanTitle et QPlanDescription ne scintillent que sur du texte", async () => {
    for (const name of ["QPlanTitle", "QPlanDescription"]) {
      const source = await src(name)
      expect(source).toContain("isStreaming")
      expect(source).toContain("q-plan__shimmer")
      expect(source).toContain("isTextNode")
    }
  })

  it("les icônes utilisées par la famille sont dans le set embarqué", async () => {
    const set = await Bun.file(new URL("./iconSet.ts", import.meta.url)).text()
    for (const name of ["check", "chevron-down"]) {
      expect({ name, present: set.includes(`"${name}":`) }).toEqual({ name, present: true })
    }
  })
})
