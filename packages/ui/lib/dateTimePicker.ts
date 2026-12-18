// dateTimePicker — logique pure de QDateTimePicker : parties horaires (h/m/s),
// fusion d'un jour avec une heure, listes des heures / minutes / secondes
// (avec pas) et formatage par défaut du champ.
// Pur (aucun DOM) → testable hors navigateur, comme `lib/datePicker.ts`.

/** Parties horaires d'un `Date` (heures / minutes / secondes) */
export interface TimeParts {
  h: number
  m: number
  s: number
}

/** Deux chiffres (`5` → `"05"`). */
export const pad2 = (n: number): string => {
  const v = Number.isFinite(n) ? Math.trunc(Math.abs(n)) : 0
  return String(v).padStart(2, "0")
}

const clampInt = (value: unknown, min: number, max: number): number => {
  const n = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, Math.trunc(n)))
}

/** Borne chaque partie : heures 0–23, minutes et secondes 0–59. */
export function normalizeTimeParts(
  parts?: Partial<TimeParts> | null,
  withSeconds = true,
): TimeParts {
  const p = parts ?? {}
  return {
    h: clampInt(p.h ?? 0, 0, 23),
    m: clampInt(p.m ?? 0, 0, 59),
    s: withSeconds ? clampInt(p.s ?? 0, 0, 59) : 0,
  }
}

/** Parties horaires d'une date ; à zéro quand la date est absente / illisible. */
export function timePartsOf(date: Date | null | undefined): TimeParts {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return { h: 0, m: 0, s: 0 }
  return { h: date.getHours(), m: date.getMinutes(), s: date.getSeconds() }
}

/**
 * Fusionne un jour avec des parties horaires : nouvel objet `Date` à la date de
 * `day` (année/mois/jour locaux) et à l'heure donnée. Secondes ramenées à 0 quand
 * `withSeconds` est faux. `day` n'est pas modifié.
 */
export function mergeDateTime(
  day: Date,
  parts: Partial<TimeParts> | null | undefined,
  withSeconds = true,
): Date {
  const p = normalizeTimeParts(parts, withSeconds)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), p.h, p.m, p.s)
}

/** Minuit local du jour de `date`. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/**
 * Valeurs d'une liste à pas : `0, step, 2·step, …` strictement sous `count`.
 * Le pas est un entier ≥ 1 (illisible → 1). Une valeur courante (`current`)
 * hors pas est ajoutée pour que le `<select>` puisse toujours l'afficher.
 */
export function timeStepValues(count: number, step = 1, current?: number): number[] {
  const total = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
  const s = Number.isFinite(step) && step >= 1 ? Math.floor(step) : 1
  const values: number[] = []
  for (let v = 0; v < total; v += s) values.push(v)
  if (
    typeof current === "number" &&
    Number.isFinite(current) &&
    current >= 0 &&
    current < total &&
    !values.includes(current)
  ) {
    values.push(Math.floor(current))
    values.sort((a, b) => a - b)
  }
  return values
}

/** Heures (0–23) au pas donné. */
export const hourValues = (step = 1, current?: number): number[] => timeStepValues(24, step, current)

/** Minutes (0–59) au pas donné. */
export const minuteValues = (step = 1, current?: number): number[] => timeStepValues(60, step, current)

/** Secondes (0–59) au pas donné. */
export const secondValues = (step = 1, current?: number): number[] => timeStepValues(60, step, current)

export interface DateTimeFormatOptions {
  /** Locale BCP 47 (déterministe : fournie par `dateLocale(lang)`) */
  locale: string
  /** Ajoute les secondes à l'affichage */
  withSeconds?: boolean
}

/**
 * Format d'affichage par défaut du champ : date (jour, mois abrégé, année) + heure
 * sur 24 h (`HH:MM`, ou `HH:MM:SS` avec les secondes), dans la locale donnée.
 * Ex. : « Dec 18, 2026 at 14:30 » / « 18 déc. 2026 à 14:30 ».
 */
export function formatDateTime(date: Date, options: DateTimeFormatOptions): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ""
  const fmt = new Intl.DateTimeFormat(options.locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(options.withSeconds ? { second: "2-digit" } : {}),
    hourCycle: "h23",
  })
  return fmt.format(date)
}
