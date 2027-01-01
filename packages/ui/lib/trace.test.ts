// QTrace / QTraceQueue — logique pure de la file de tâches + contrat des styles.
import { describe, expect, it } from "bun:test"
import {
  TRACE_QUEUE_I18N,
  TRACE_SECTION_ICONS,
  TRACE_TODO_ICONS,
  normalizeTodos,
  splitTodos,
  traceCountLabel,
  traceQueueTexts,
  traceTodoIcon,
  traceTodoLineStatus,
} from "./trace"

const css = await Bun.file(new URL("../styles/main.css", import.meta.url)).text()
const src = async (name: string) =>
  Bun.file(new URL(`../components/${name}.vue`, import.meta.url)).text()

describe("normalizeTodos", () => {
  it("complète statut et description, et accepte une simple chaîne", () => {
    expect(normalizeTodos(["Écrire le test", { content: "Relire" }])).toEqual([
      { content: "Écrire le test", status: "pending", description: "" },
      { content: "Relire", status: "pending", description: "" },
    ])
  })

  it("garde les statuts connus, retombe sur pending pour un statut inconnu ou vide", () => {
    const out = normalizeTodos([
      { content: "a", status: "completed" },
      { content: "b", status: "in_progress" },
      { content: "c", status: "n'importe quoi" as never },
    ])
    expect(out.map((t) => t.status)).toEqual(["completed", "in_progress", "pending"])
  })

  it("retire les entrées sans contenu et les valeurs nulles", () => {
    expect(normalizeTodos([null, undefined, "", "   ", { content: "  " }, { content: " ok " }])).toEqual([
      { content: "ok", status: "pending", description: "" },
    ])
  })

  it("trim aussi la description", () => {
    expect(normalizeTodos([{ content: "x", description: "  détail  " }])[0]!.description).toBe("détail")
  })

  it("supporte une liste absente", () => {
    expect(normalizeTodos()).toEqual([])
    expect(normalizeTodos(null)).toEqual([])
  })
})

describe("splitTodos", () => {
  it("met dans « à faire » tout ce qui n'est pas terminé, en cours compris, dans l'ordre", () => {
    const { pending, completed } = splitTodos(normalizeTodos([
      { content: "a", status: "completed" },
      { content: "b", status: "in_progress" },
      { content: "c", status: "pending" },
      { content: "d", status: "completed" },
    ]))
    expect(pending.map((t) => t.content)).toEqual(["b", "c"])
    expect(completed.map((t) => t.content)).toEqual(["a", "d"])
  })
})

describe("statuts et icônes", () => {
  it("la tâche en cours ne court que pendant le streaming", () => {
    expect(traceTodoLineStatus("in_progress", true)).toBe("running")
    expect(traceTodoLineStatus("in_progress", false)).toBeUndefined()
    expect(traceTodoLineStatus("pending", true)).toBeUndefined()
    expect(traceTodoLineStatus("completed", true)).toBeUndefined()
  })

  it("associe une icône à chaque statut et à chaque section", () => {
    expect(TRACE_TODO_ICONS).toEqual({
      pending: "lucide:circle",
      in_progress: "lucide:circle-dot",
      completed: "lucide:circle-check",
    })
    expect(traceTodoIcon("completed")).toBe("lucide:circle-check")
    expect(traceTodoIcon("inconnu" as never)).toBe("lucide:circle")
    expect(TRACE_SECTION_ICONS).toEqual({ pending: "lucide:list-todo", completed: "lucide:list-checks" })
  })
})

describe("libellés des sections", () => {
  it("remplace {n} et accorde le participe français au pluriel", () => {
    expect(traceCountLabel("{n} to do", 2)).toBe("2 to do")
    expect(traceCountLabel("{n} à faire", 1)).toBe("1 à faire")
    expect(traceCountLabel("{n} terminé", 1, "completed")).toBe("1 terminé")
    expect(traceCountLabel("{n} terminé", 3, "completed")).toBe("3 terminés")
  })

  it("choisit la langue du provider (fr sinon en)", () => {
    expect(traceQueueTexts("fr")).toEqual(TRACE_QUEUE_I18N.fr)
    expect(traceQueueTexts("en")).toEqual(TRACE_QUEUE_I18N.en)
    expect(traceQueueTexts(undefined)).toEqual(TRACE_QUEUE_I18N.en)
  })
})

describe("contrat des styles QTrace", () => {
  it("chaque classe posée par les composants existe dans main.css", async () => {
    const classes = [
      "q-trace",
      "q-trace__line",
      "q-trace__icon",
      "q-trace__title",
      "q-trace__description",
      "q-trace__collapsible",
      "q-trace__trigger",
      "q-trace__trigger--open",
      "q-trace__chevron",
      "q-trace__content",
      "q-trace__content-inner",
    ]
    for (const cls of classes) {
      expect({ cls, present: css.includes(`.${cls}`) }).toEqual({ cls, present: true })
    }
  })

  it("les statuts de ligne sont stylés (error, pending, running + shimmer)", () => {
    expect(css).toContain('.q-trace__line[data-status="error"]')
    expect(css).toContain('.q-trace__line[data-status="pending"]')
    expect(css).toContain('.q-trace__line[data-status="running"] .q-trace__title')
    expect(css).toContain("@keyframes q-trace-shimmer")
    expect(css).toContain("background-clip: text")
  })

  it("le shimmer est coupé quand l'utilisateur préfère réduire les animations", () => {
    const at = css.indexOf(".q-trace__line[data-status=\"running\"] .q-trace__title", css.indexOf("prefers-reduced-motion"))
    expect(at).toBeGreaterThan(-1)
  })

  it("la ligne est un span sans tabindex, le déclencheur un vrai bouton", async () => {
    const line = await src("QTraceLine")
    expect(line).toContain("<span")
    expect(line).not.toContain("tabindex")
    expect(line).toContain(":data-status=\"status\"")
    const trigger = await src("QTraceCollapsibleTrigger")
    expect(trigger).toContain("<button")
    expect(trigger).toContain(":aria-expanded")
    expect(trigger).toContain(":aria-controls")
    expect(trigger).toContain("q-trace__chevron")
  })

  it("l'icône est décorative (aria-hidden) et les icônes par défaut sont embarquées", async () => {
    expect(await src("QTraceIcon")).toContain('aria-hidden="true"')
    const set = await Bun.file(new URL("./iconSet.ts", import.meta.url)).text()
    for (const name of ["circle", "circle-check", "circle-dot", "list-todo", "list-checks"]) {
      expect({ name, present: set.includes(`"${name}":`) }).toEqual({ name, present: true })
    }
  })

  it("le repli est mesuré (hauteur scrollHeight) et initialisé par default-open", async () => {
    const content = await src("QTraceCollapsibleContent")
    expect(content).toContain("scrollHeight")
    expect(content).toContain("transitionend")
    const collapsible = await src("QTraceCollapsible")
    expect(collapsible).toContain("defaultOpen")
    expect(collapsible).toContain('"update:modelValue"')
    // ids ARIA stables au SSR et uniques par instance (pas de compteur de setup)
    expect(collapsible).toContain("useId()")
    expect(collapsible).not.toContain("traceSeq")
  })

  it("la file rend les deux sections et ne met `running` que si streaming", async () => {
    const queue = await src("QTraceQueue")
    expect(queue).toContain("traceTodoLineStatus(todo.status, props.streaming)")
    expect(queue).toContain("traceCountLabel")
    expect(queue).toContain("q-trace--nested")
    // une tâche avec description se déplie ; sans description, c'est une simple ligne
    expect(queue).toContain("v-if=\"todo.description\"")
  })
})
