// notify — logique pure des notifications `$q.notify` : sévérité, icône, couleur
// d'accent, mode de la barre de progression, clé anti-doublon et résolution des
// messages d'une promesse. Aucun DOM → testable sous Bun, comme `lib/pagination.ts`.
//
// Le rendu vit dans `components/QNotifyToast.vue` (design « carte ») et l'empilement
// dans vue-sonner (via `toast.custom`, un toast par notification).
import { ref } from "vue"

export type NotifySeverity = "default" | "success" | "error" | "warning" | "info"

/** Types acceptés : les nôtres + les alias Quasar (`positive`, `negative`). */
export type NotifyType = NotifySeverity | "positive" | "negative"

const SEVERITIES: Record<string, NotifySeverity> = {
  default: "default",
  success: "success",
  error: "error",
  warning: "warning",
  info: "info",
  positive: "success",
  negative: "error",
}

/** Ramène n'importe quel type (Quasar ou sonner) à une sévérité canonique. */
export function notifySeverity(type?: string | null): NotifySeverity {
  return (type && SEVERITIES[type]) || "default"
}

/** Icône par défaut (Iconify) d'une sévérité. */
export const NOTIFY_ICONS: Record<NotifySeverity, string> = {
  success: "lucide:circle-check",
  error: "lucide:circle-x",
  warning: "lucide:triangle-alert",
  info: "lucide:info",
  default: "lucide:bell",
}

/** Icône effective : l'icône explicite l'emporte, sinon celle de la sévérité. */
export function notifyIcon(severity: NotifySeverity, icon?: string): string {
  return icon && icon.trim() !== "" ? icon : NOTIFY_ICONS[severity]
}

/** Couleur d'accent (token CSS) d'une sévérité — pastille, bouton d'action, barre. */
export const NOTIFY_ACCENTS: Record<NotifySeverity, string> = {
  success: "var(--positive, #21ba45)",
  error: "var(--negative, #c10015)",
  warning: "var(--warning, #f2c037)",
  info: "var(--info, #31ccec)",
  default: "var(--primary, #1976d2)",
}

/** Couleur d'accent effective : la couleur explicite l'emporte sur celle du type. */
export function notifyAccent(severity: NotifySeverity, color?: string): string {
  return color && color.trim() !== "" ? color : NOTIFY_ACCENTS[severity]
}

/**
 * Valeur de l'option `progress` :
 * - `false` (ou absent) — **aucune barre** (le défaut) ;
 * - un nombre 0–100 — barre déterminée à cette largeur (pilotée par `update()`) ;
 * - `true` — barre du **temps restant** (elle se vide avec le `timeout`) ;
 * - `"indeterminate"` — barre qui balaie (activité, sans pourcentage).
 */
export type NotifyProgress = number | boolean | "indeterminate"

/**
 * Mode de la barre de progression :
 * - `none` — `progress` absent ou `false` → aucune barre (défaut) ;
 * - `determinate` — `progress` est un nombre 0–100 → largeur pilotée ;
 * - `timer` — `progress: true` → barre du temps restant (se vide avec `timeout`) ;
 * - `indeterminate` — `progress: "indeterminate"` ou `loading: true` → barre qui balaie.
 */
export type NotifyProgressMode = "none" | "timer" | "determinate" | "indeterminate"

export interface NotifyProgressInput {
  /** Voir `NotifyProgress` — absent ou `false` = aucune barre (défaut) */
  progress?: NotifyProgress
  /** Toast en cours de chargement (spinner + barre indéterminée) */
  loading?: boolean
  /** Durée d'affichage en ms (0 ou absent = pas de fermeture automatique) */
  timeout?: number
}

export function notifyProgressMode(input: NotifyProgressInput = {}): NotifyProgressMode {
  const { progress, loading } = input
  if (typeof progress === "number" && Number.isFinite(progress)) return "determinate"
  if (progress === "indeterminate") return "indeterminate"
  if (progress === true) return "timer"
  if (progress === false) return "none"
  // rien de précisé : un toast de chargement montre sa barre d'activité, sinon aucune barre
  return loading ? "indeterminate" : "none"
}

/** Borne une progression à [0, 100] (arrondie) ; non fini → 0. */
export function clampNotifyProgress(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

/** Largeur (%) de la barre « temps restant » : 100 au départ, 0 à l'expiration. */
export function notifyTimerPercent(leftMs: number, totalMs: number): number {
  if (!(totalMs > 0)) return 0
  const left = Math.max(0, Math.min(totalMs, leftMs))
  return (left / totalMs) * 100
}

/**
 * Clé anti-doublon d'une notification : `id` explicite s'il est fourni, sinon
 * `type | message | caption`. Ré-émettre une notification de même clé **met à jour**
 * le toast affiché (et relance son minuteur) au lieu d'en empiler un second.
 */
export function notifyKey(o: {
  id?: string | number
  type?: string
  message?: string
  caption?: string
}): string {
  if (o.id !== undefined && o.id !== null && `${o.id}` !== "") return `${o.id}`
  return `q-notify:${notifySeverity(o.type)}:${o.message ?? ""}|${o.caption ?? ""}`
}

/** Contenu d'une notification (message + options de style). */
export interface NotifyMessage {
  message?: string
  caption?: string
  icon?: string
  color?: string
  type?: NotifyType
}

/** Message d'une étape de `$q.notify.promise` : chaîne, objet ou fonction de la valeur. */
export type NotifyMessageSpec<T> =
  | string
  | Partial<NotifyMessage>
  | ((value: T) => string | Partial<NotifyMessage>)

/** Résout le message d'une étape de promesse (chaîne, objet ou fonction). */
export function resolveNotifyMessage<T>(
  spec: NotifyMessageSpec<T> | undefined,
  value: T,
  fallback: Partial<NotifyMessage> = {},
): Partial<NotifyMessage> {
  const raw =
    typeof spec === "function"
      ? (spec as (value: T) => string | Partial<NotifyMessage>)(value)
      : spec
  if (typeof raw === "string") return { ...fallback, message: raw }
  if (!raw || typeof raw !== "object") return { ...fallback }
  return { ...fallback, ...raw }
}

/** Thèmes visuels d'un toast : `system` suit le thème clair/sombre de l'application
 *  (tokens `q-config-provider`) ; les autres sont des variantes explicites. */
export type NotifyTheme = "system" | "highlight" | "pastel" | "material" | "dark" | "slate"

/** Thèmes disponibles, dans l'ordre de la doc. */
export const NOTIFY_THEMES: readonly NotifyTheme[] = [
  "system",
  "highlight",
  "pastel",
  "material",
  "dark",
  "slate",
]

/** Ramène une valeur inconnue (ou absente) au thème par défaut : `system`. */
export function normalizeNotifyTheme(value?: string | null): NotifyTheme {
  return value && (NOTIFY_THEMES as readonly string[]).includes(value) ? (value as NotifyTheme) : "system"
}

/** Thème courant — réglé par `QNotifyProvider` (prop `notifyTheme`) ou par
 *  `$q.notify.setTheme()`. `system` = suit le clair/sombre de l'app. */
export const notifyThemeSetting = ref<NotifyTheme>("system")

/** Change le thème global des notifications (`system` par défaut). */
export function setNotifyTheme(theme?: string | null): NotifyTheme {
  notifyThemeSetting.value = normalizeNotifyTheme(theme)
  return notifyThemeSetting.value
}
