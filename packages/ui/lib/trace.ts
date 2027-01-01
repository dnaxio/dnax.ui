// trace — logique pure de la famille QTrace (Trace shadcn-svelte) et du pattern
// QTraceQueue (agent todo list). Aucun DOM : testable hors navigateur.

/** État d'une ligne de trace (aligné sur `data-status` de la ligne) */
export type TraceLineStatus = "running" | "error" | "pending"

/** Statut d'une tâche de la file (agent todo) */
export type TraceTodoStatus = "pending" | "in_progress" | "completed"

/** Une tâche de la file — `description` optionnelle (rend la ligne repliable) */
export interface TraceTodo {
  /** Libellé de la tâche */
  content: string
  /** Avancement */
  status?: TraceTodoStatus
  /** Détail révélé au clic (absent → la ligne reste une simple ligne) */
  description?: string
}

/** Tâche normalisée : contenu / statut / description (tous définis) */
export interface TraceTodoEntry {
  content: string
  status: TraceTodoStatus
  description: string
}

/** Icône (nom Iconify) par statut — lucide par défaut */
export const TRACE_TODO_ICONS: Record<TraceTodoStatus, string> = {
  pending: "lucide:circle",
  in_progress: "lucide:circle-dot",
  completed: "lucide:circle-check",
}

/** Icône d'un en-tête de section */
export const TRACE_SECTION_ICONS = {
  pending: "lucide:list-todo",
  completed: "lucide:list-checks",
} as const

/** Statut de ligne (`data-status`) d'une tâche : seule la tâche EN COURS « court », et
 *  seulement pendant que l'agent travaille (sinon son titre resterait à scintiller). */
export function traceTodoLineStatus(
  status: TraceTodoStatus,
  streaming = false,
): TraceLineStatus | undefined {
  if (status === "in_progress" && streaming) return "running"
  return undefined
}

/** Icône d'une tâche selon son statut */
export function traceTodoIcon(status: TraceTodoStatus): string {
  return TRACE_TODO_ICONS[status] ?? TRACE_TODO_ICONS.pending
}

/**
 * Normalise la liste brute : retire les entrées sans contenu, complète le statut
 * (`pending` par défaut) et la description (`""`), accepte un statut inconnu comme
 * `pending`. L'ordre courant est conservé (la file se réordonne par son propre filtre).
 */
export function normalizeTodos(todos?: readonly (TraceTodo | string | null | undefined)[] | null): TraceTodoEntry[] {
  const out: TraceTodoEntry[] = []
  for (const raw of todos ?? []) {
    if (raw == null) continue
    const item = typeof raw === "string" ? { content: raw } : raw
    const content = String(item.content ?? "").trim()
    if (!content) continue
    const status: TraceTodoStatus =
      item.status === "in_progress" || item.status === "completed" || item.status === "pending"
        ? item.status
        : "pending"
    out.push({ content, status, description: String(item.description ?? "").trim() })
  }
  return out
}

/** Sépare la file : `pending` = tout ce qui n'est PAS terminé (y compris en cours), dans
 *  l'ordre d'origine ; `completed` = les tâches finies. */
export function splitTodos(todos: readonly TraceTodoEntry[]): {
  pending: TraceTodoEntry[]
  completed: TraceTodoEntry[]
} {
  const pending: TraceTodoEntry[] = []
  const completed: TraceTodoEntry[] = []
  for (const todo of todos) (todo.status === "completed" ? completed : pending).push(todo)
  return { pending, completed }
}

/** Textes de la file (surchargables via la prop `texts`) */
export interface TraceQueueTexts {
  /** En-tête de la section « à faire » — `{n}` remplacé par le nombre */
  pending: string
  /** En-tête de la section « terminées » */
  completed: string
}

export const TRACE_QUEUE_I18N: Record<"en" | "fr", TraceQueueTexts> = {
  en: { pending: "{n} to do", completed: "{n} completed" },
  fr: { pending: "{n} à faire", completed: "{n} terminé" },
}

/** Langue de repli si le config provider n'en fournit pas */
export function traceQueueTexts(lang: string | undefined): TraceQueueTexts {
  return lang === "fr" ? TRACE_QUEUE_I18N.fr : TRACE_QUEUE_I18N.en
}

/** Libellé d'en-tête : `{n}` remplacé (et le pluriel français du participe : terminés). */
export function traceCountLabel(
  template: string,
  count: number,
  kind: "pending" | "completed" = "pending",
): string {
  let text = String(template).replace("{n}", String(count))
  // français : « 1 terminé » / « 2 terminés » (le modèle porte la forme du singulier).
  // ⚠️ Pas de `\b` ici : en JS il est ASCII, donc `terminé\b` ne matche jamais après le « é ».
  if (kind === "completed" && count > 1) text = text.replace(/terminé(?![a-zà-ÿ])/i, "terminés")
  return text
}
