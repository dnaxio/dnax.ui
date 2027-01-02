// QTask — logique pure (statuts, glyphes, correspondance SDK IA) + contrat des styles.
import { describe, expect, it } from "bun:test"
import {
  TASK_PART_STATE_STATUS,
  TASK_STATUSES,
  TASK_STATUS_DEFAULT,
  TASK_STATUS_ICONS,
  normalizeTaskStatus,
  taskStatusFromPartState,
  taskStatusIcon,
  taskToolName,
} from "./task"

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
  it("expose les quatre statuts dans l'ordre du parcours, complete par défaut", () => {
    expect(TASK_STATUSES).toEqual(["pending", "running", "complete", "error"])
    expect(TASK_STATUS_DEFAULT).toBe("complete")
  })

  it("retombe sur complete pour un statut absent ou inconnu", () => {
    expect(normalizeTaskStatus("pending")).toBe("pending")
    expect(normalizeTaskStatus("running")).toBe("running")
    expect(normalizeTaskStatus("error")).toBe("error")
    expect(normalizeTaskStatus("complete")).toBe("complete")
    expect(normalizeTaskStatus("n'importe quoi")).toBe("complete")
    expect(normalizeTaskStatus(null)).toBe("complete")
    expect(normalizeTaskStatus(undefined)).toBe("complete")
  })
})

describe("glyphes par statut", () => {
  it("cercle creux, loupe, coche, triangle d'alerte", () => {
    expect(TASK_STATUS_ICONS).toEqual({
      pending: "lucide:circle",
      running: "lucide:search",
      complete: "lucide:circle-check",
      error: "lucide:triangle-alert",
    })
    expect(taskStatusIcon("running")).toBe("lucide:search")
    expect(taskStatusIcon("inconnu")).toBe("lucide:circle-check")
  })
})

describe("correspondance avec les parties d'outil du SDK IA", () => {
  it("mappe les quatre états d'une partie d'outil", () => {
    expect(TASK_PART_STATE_STATUS).toEqual({
      "input-streaming": "pending",
      "input-available": "running",
      "output-available": "complete",
      "output-error": "error",
    })
    expect(taskStatusFromPartState("input-streaming")).toBe("pending")
    expect(taskStatusFromPartState("input-available")).toBe("running")
    expect(taskStatusFromPartState("output-available")).toBe("complete")
    expect(taskStatusFromPartState("output-error")).toBe("error")
  })

  it("un état inconnu ou absent retombe sur complete", () => {
    expect(taskStatusFromPartState("quelque-chose")).toBe("complete")
    expect(taskStatusFromPartState(undefined)).toBe("complete")
    expect(taskStatusFromPartState("")).toBe("complete")
  })

  it("retire le préfixe tool- du type de partie", () => {
    expect(taskToolName("tool-runCommand")).toBe("runCommand")
    expect(taskToolName("runCommand")).toBe("runCommand")
    expect(taskToolName(undefined)).toBe("")
  })
})

describe("contrat des styles QTask", () => {
  it("chaque classe posée par les composants existe dans main.css", () => {
    const classes = [
      "q-task",
      "q-task__trigger",
      "q-task__glyph",
      "q-task__title",
      "q-task__title--running",
      "q-task__chevron",
      "q-task__content",
      "q-task__content-inner",
      "q-task__item",
      "q-task__file",
      "q-task__file-icon",
      "q-task__file-label",
    ]
    for (const cls of classes) {
      expect({ cls, present: css.includes(`.${cls}`) }).toEqual({ cls, present: true })
    }
  })

  it("les quatre statuts teintent le glyphe / le titre", () => {
    expect(css).toContain('.q-task[data-status="complete"] .q-task__glyph')
    expect(css).toContain('.q-task[data-status="error"] .q-task__glyph')
    expect(css).toContain('.q-task[data-status="pending"] .q-task__title')
    expect(css).toContain('.q-task[data-status="error"] .q-task__title')
  })

  it("le corps est en retrait derrière un filet vertical", () => {
    const start = css.indexOf(".q-task__content-inner {")
    expect(start).toBeGreaterThan(-1)
    const block = css.slice(start, css.indexOf("}", start))
    expect(block).toContain("border-inline-start: 1px solid var(--border")
    expect(block).toContain("padding-inline-start: 16px")
    expect(block).toContain("margin-inline-start: 8px")
  })

  it("le chevron pivote quand le corps est ouvert", () => {
    expect(css).toContain('.q-task__trigger[aria-expanded="true"] .q-task__chevron')
    expect(css).toContain("transform: rotate(180deg)")
  })

  it("le contenu se replie (transition de hauteur) et se coupe sous reduced-motion", () => {
    expect(css).toContain(".q-task__content {")
    expect(css).toContain("transition: height 0.2s ease")
    const block = reducedMotionBlocks(css).find((b) => b.includes(".q-task__content"))
    expect(block).toBeDefined()
    expect(block!).toContain(".q-task__chevron")
    expect(block!).toContain("transition: none")
  })
})

describe("contrat de composition QTask", () => {
  it("QTask fournit le contexte (status, open, setOpen) et émet update:modelValue", async () => {
    const task = await src("QTask")
    expect(task).toContain("qTaskKey")
    expect(task).toContain('"update:modelValue"')
    expect(task).toContain("normalizeTaskStatus")
    expect(task).toContain(':data-status="safeStatus"')
    // piège booléen : modelValue undefined pour que default-open marche sans v-model
    expect(task).toContain("modelValue: undefined")
    expect(task).toContain("defaultOpen: true")
    expect(task).toContain('status: "complete"')
  })

  it("QTaskTrigger porte le glyphe du statut, le titre et le chevron", async () => {
    const trigger = await src("QTaskTrigger")
    expect(trigger).toContain("<button")
    expect(trigger).toContain(":aria-expanded")
    expect(trigger).toContain("taskStatusIcon")
    expect(trigger).toContain("QShimmer")
    expect(trigger).toContain('status.value === "running"')
    expect(trigger).toContain("icons.chevronDown")
    expect(trigger).toContain('name="icon"')
  })

  it("QTaskContent se replie sans être démonté (hauteur mesurée)", async () => {
    const content = await src("QTaskContent")
    expect(content).toContain("scrollHeight")
    expect(content).toContain("transitionend")
    expect(content).toContain("task?.open.value")
  })

  it("QTaskFile rend un chip labellisé, avec glyphe optionnel", async () => {
    const file = await src("QTaskFile")
    expect(file).toContain("q-task__file")
    expect(file).toContain("q-task__file-label")
    expect(file).toContain('v-if="icon"')
  })

  it("les glyphes du composant sont dans le set embarqué", async () => {
    const set = await Bun.file(new URL("./iconSet.ts", import.meta.url)).text()
    for (const name of ["circle", "search", "circle-check", "triangle-alert", "chevron-down"]) {
      expect({ name, present: set.includes(`"${name}":`) }).toEqual({ name, present: true })
    }
  })
})
