// task — logique pure de la famille QTask (Task des AI components de panelui) :
// statuts d'une étape d'agent, glyphe associé, correspondance avec l'état d'une
// partie d'outil du SDK IA. Aucun DOM : testable hors navigateur.

/** Statut d'une étape : où elle en est */
export type TaskStatus = "pending" | "running" | "complete" | "error"

/** Les quatre statuts, dans l'ordre du parcours */
export const TASK_STATUSES: readonly TaskStatus[] = ["pending", "running", "complete", "error"]

/** Statut par défaut (une étape sans statut est une étape faite) */
export const TASK_STATUS_DEFAULT: TaskStatus = "complete"

/** Glyphe d'attête par statut : cercle creux, loupe (une étape est une recherche),
 *  coche pleine, triangle d'alerte. Noms Iconify (lucide). */
export const TASK_STATUS_ICONS: Record<TaskStatus, string> = {
  pending: "lucide:circle",
  running: "lucide:search",
  complete: "lucide:circle-check",
  error: "lucide:triangle-alert",
}

/** Statut compatible : une valeur absente ou inconnue retombe sur `complete` */
export function normalizeTaskStatus(status?: string | null): TaskStatus {
  return status === "pending" || status === "running" || status === "error" ? status : TASK_STATUS_DEFAULT
}

/** Glyphe à afficher pour un statut (celui de la table, `complete` sinon) */
export function taskStatusIcon(status?: string | null): string {
  return TASK_STATUS_ICONS[normalizeTaskStatus(status)]
}

/**
 * Correspondance entre l'état d'une partie d'outil (`part.state` du SDK IA) et le
 * statut de l'étape : input-streaming → pending, input-available → running,
 * output-available → complete, output-error → error.
 */
export const TASK_PART_STATE_STATUS: Record<string, TaskStatus> = {
  "input-streaming": "pending",
  "input-available": "running",
  "output-available": "complete",
  "output-error": "error",
}

/** Traduit un état de partie d'outil en statut d'étape (`complete` si inconnu). */
export function taskStatusFromPartState(state?: string | null): TaskStatus {
  if (!state) return TASK_STATUS_DEFAULT
  return TASK_PART_STATE_STATUS[state] ?? TASK_STATUS_DEFAULT
}

/** Nom de l'outil à partir du type de partie (`tool-runCommand` → `runCommand`). */
export function taskToolName(partType?: string | null): string {
  const raw = String(partType ?? "")
  return raw.startsWith("tool-") ? raw.slice("tool-".length) : raw
}
