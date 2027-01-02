// plan — logique pure de la famille QPlan (Plan des AI components, porté de
// panelui) : statuts d'étape, comptage des étapes « réglées », libellés i18n.
// Aucun DOM : testable hors navigateur.

/** Statut d'une étape du plan */
export type PlanStepStatus = "pending" | "active" | "done" | "skipped"

/** Les quatre statuts, dans l'ordre où ils se succèdent */
export const PLAN_STEP_STATUSES: readonly PlanStepStatus[] = ["pending", "active", "done", "skipped"]

/** Ce que `QPlanSteps` compte pour `QPlanProgress` */
export interface PlanStepCounts {
  /** Étapes réglées (done + skipped) */
  done: number
  /** Étapes au total */
  total: number
}

/**
 * Une étape est **réglée** quand elle est `done` OU `skipped` : un plan qui
 * annoncerait 2 sur 4 alors que deux étapes ont été volontairement passées
 * annoncerait le contraire de la vérité.
 */
export function isPlanStepSettled(status?: PlanStepStatus | null): boolean {
  return status === "done" || status === "skipped"
}

/** Statut compatible (inconnu / absent → `pending`) */
export function normalizePlanStatus(status?: string | null): PlanStepStatus {
  return status === "active" || status === "done" || status === "skipped" ? status : "pending"
}

/** Compte les étapes réglées et le total d'une liste */
export function countPlanSteps(steps: readonly { status?: PlanStepStatus | null }[]): PlanStepCounts {
  let done = 0
  for (const step of steps) if (isPlanStepSettled(step.status)) done += 1
  return { done, total: steps.length }
}

/** Textes de la famille Plan (surchargés via `texts` quand le composant le permet) */
export interface PlanTexts {
  /** aria-label du déclencheur quand le corps est replié */
  expand: string
  /** aria-label du déclencheur quand le corps est déplié */
  collapse: string
  /** Progression — `{done}` et `{total}` remplacés */
  progress: string
}

export const PLAN_I18N: Record<"en" | "fr", PlanTexts> = {
  en: { collapse: "Collapse plan", expand: "Expand plan", progress: "{done} of {total}" },
  fr: { collapse: "Réduire le plan", expand: "Développer le plan", progress: "{done} sur {total}" },
}

/** Langue de repli si le config provider n'en fournit pas */
export function planTexts(lang: string | undefined): PlanTexts {
  return lang === "fr" ? PLAN_I18N.fr : PLAN_I18N.en
}

/** Libellé de progression (`2 of 4` / `2 sur 4`). `null` s'il n'y a aucune étape à compter. */
export function planProgressLabel(texts: PlanTexts, done: number, total: number): string | null {
  if (!total) return null
  return texts.progress.replace("{done}", String(done)).replace("{total}", String(total))
}
