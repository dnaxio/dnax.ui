// heatmap — logique pure de QHeatmap (calendrier de contribution type GitHub /
// Naive UI) : remplissage des jours manquants, position dans la grille
// (semaines en colonnes, jours en lignes), paliers de couleur, libellés de mois et
// de jours, texte d'infobulle.
// Pur (aucun DOM) → testable hors navigateur, comme `lib/sectionRail.ts`.
import type { QAppLang } from "./config"
import { monthShortNames, weekdayNarrowNames, weekdayShortNames } from "./dateI18n"

/** Un point de données : un jour (timestamp) et sa valeur (null = pas de donnée) */
export interface HeatmapDataItem {
  timestamp: number
  value?: number | null
}

/** Thèmes de couleur intégrés (4 paliers, du plus clair au plus foncé) */
export const HEATMAP_COLOR_THEMES = {
  green: ["#c6e48b", "#7bc96f", "#239a3b", "#196127"],
  blue: ["#c0e7ff", "#73b3ff", "#0969da", "#0550ae"],
  orange: ["#fed7aa", "#fb923c", "#ea580c", "#c2410c"],
  purple: ["#e9d5ff", "#c084fc", "#9333ea", "#7c3aed"],
  red: ["#fecaca", "#f87171", "#dc2626", "#b91c1c"],
  /** Doré (façon « Chart scale ») — paliers 1 → 4 du plus sombre au plus vif */
  yellow: ["#6d6137", "#a08735", "#caa82c", "#f5c910"],
  /** Violet-indigo */
  violet: ["#363a67", "#424690", "#5254c5", "#625ff8"],
} as const

export type HeatmapColorTheme = keyof typeof HEATMAP_COLOR_THEMES

export interface HeatmapPalette {
  /** Couleur des jours sans valeur (0 / null) — `undefined` → couleur CSS par défaut */
  empty?: string
  /** Paliers de valeur, du plus faible au plus fort (≥ 1) */
  active: string[]
}

export interface HeatmapPaletteOptions {
  /** Thème intégré : green (défaut) | blue | orange | purple | red | yellow | violet */
  colorTheme?: HeatmapColorTheme
  /** Couleurs de paliers explicites (prioritaires sur `colorTheme`) */
  activeColors?: readonly string[]
  /** Couleur des jours à 0 / sans valeur (prioritaire sur le défaut CSS) */
  minimumColor?: string
  /**
   * Les **5 niveaux** d'un coup : `[vide, niveau 1 … niveau 4]` — prioritaire sur
   * `minimumColor` et `activeColors` (équivalent de `levelColors` de bklit).
   */
  levelColors?: readonly string[]
}

/** Palettes résolues : `active` = thème ou couleurs explicites, `empty` = minimumColor. */
export function heatmapPalette(options: HeatmapPaletteOptions = {}): HeatmapPalette {
  const levels = (options.levelColors ?? []).map((c) => String(c).trim())
  if (levels.length >= 5) {
    const [empty, ...active] = levels
    return empty ? { empty, active } : { active }
  }
  const active =
    options.activeColors && options.activeColors.length > 0
      ? options.activeColors.map((c) => String(c)).filter(Boolean)
      : [...HEATMAP_COLOR_THEMES[options.colorTheme ?? "green"]]
  const min = options.minimumColor?.trim()
  return { ...(min ? { empty: min } : {}), active }
}

// — Dates (jour local, indépendant des DST) —
const DAY_MS = 86_400_000

/** Minuit local du jour de `timestamp` */
export function heatmapDayStart(timestamp: number): number {
  const d = new Date(timestamp)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Numéro de jour calendaire (UTC normalisé) — sert aux différences en jours. */
function dayNumber(timestamp: number): number {
  const d = new Date(timestamp)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS)
}

/** Nombre de jours calendaires entre `a` et `b` (`a - b`), à l'abri des DST. */
export function heatmapDayDiff(a: number, b: number): number {
  return dayNumber(a) - dayNumber(b)
}

/** Décale d'un nombre de jours (minuit local conservé). */
export function heatmapAddDays(timestamp: number, days: number): number {
  const d = new Date(timestamp)
  d.setDate(d.getDate() + days)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Premier jour de la semaine de `timestamp` (0 = dimanche, 1 = lundi…), à minuit. */
export function heatmapStartOfWeek(timestamp: number, firstDayOfWeek = 1): number {
  const day = new Date(timestamp).getDay()
  const start = ((Math.floor(firstDayOfWeek) % 7) + 7) % 7
  const back = (day - start + 7) % 7
  return heatmapAddDays(timestamp, -back)
}

/** Dernier jour de la semaine de `timestamp` (six jours après le premier), à minuit. */
export function heatmapEndOfWeek(timestamp: number, firstDayOfWeek = 1): number {
  return heatmapAddDays(heatmapStartOfWeek(timestamp, firstDayOfWeek), 6)
}

export interface HeatmapCompleteOptions {
  /** Premier jour de la semaine (0 = dimanche … 6 = samedi, défaut 1 = lundi) */
  firstDayOfWeek?: number
  /** Remplit les jours d'avant le premier point (dans la première semaine) à 0 au lieu de null */
  fillCalendarLeading?: boolean
}

/**
 * Complète les jours manquants du calendrier :
 * - `[premier jour, dernier jour]` → les jours absents prennent la valeur 0 ;
 * - jours de début / fin de semaine autour (avant le premier, après le dernier) → null
 *   (cases vides) — ou 0 avant le premier point si `fillCalendarLeading`.
 * Les entrées fournies sont conservées (même timestamp), dédoublonnées par jour
 * (la dernière l'emporte) et triées.
 */
export function completeHeatmapData(
  data?: readonly HeatmapDataItem[] | null,
  options: HeatmapCompleteOptions = {},
): HeatmapDataItem[] {
  const firstDayOfWeek = options.firstDayOfWeek ?? 1
  const fillLeading = !!options.fillCalendarLeading

  const sorted = (data ?? [])
    .filter((item) => item && Number.isFinite(item.timestamp))
    .sort((a, b) => a.timestamp - b.timestamp)
  if (sorted.length === 0) return []

  const firstTs = sorted[0]!.timestamp
  const lastTs = sorted[sorted.length - 1]!.timestamp

  const from = heatmapStartOfWeek(firstTs, firstDayOfWeek)
  const to = heatmapEndOfWeek(lastTs, firstDayOfWeek)

  const byDay = new Map<number, HeatmapDataItem>()
  for (const item of sorted) byDay.set(heatmapDayStart(item.timestamp), item)

  const fillFrom = fillLeading ? from : heatmapDayStart(firstTs)
  const lastDay = heatmapDayStart(lastTs)

  const out: HeatmapDataItem[] = []
  for (let day = from; ; day = heatmapAddDays(day, 1)) {
    const key = heatmapDayStart(day)
    const hit = byDay.get(key)
    if (hit) {
      out.push(hit)
    } else {
      const inside = heatmapDayDiff(key, fillFrom) >= 0 && heatmapDayDiff(lastDay, key) >= 0
      out.push({ timestamp: key, value: inside ? 0 : null })
    }
    if (heatmapDayDiff(key, to) >= 0) break
  }
  return out
}

/** Valeur maximale positive des points (0 si aucune). */
export function heatmapMaxValue(items: readonly HeatmapDataItem[]): number {
  let max = 0
  for (const item of items) {
    const v = item?.value
    if (typeof v === "number" && Number.isFinite(v) && v > max) max = v
  }
  return max
}

/**
 * Couleur d'une case : `empty` pour null / 0 / négatif / max nul, sinon le palier
 * `ceil(valeur / max × paliers)` des couleurs actives. `undefined` → pas de couleur
 * inline (le CSS peint le vide).
 */
export function heatmapColorFor(
  palette: HeatmapPalette,
  value: number | null | undefined,
  maxValue: number,
): string | undefined {
  const active = palette.active
  if (!active.length) return palette.empty
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || maxValue <= 0) {
    return palette.empty
  }
  const ratio = Math.min(value / maxValue, 1)
  const level = Math.min(Math.ceil(ratio * active.length), active.length)
  return active[Math.max(0, level - 1)]
}

/** Une case du calendrier (jour ou case vide de début/fin de semaine) */
export interface HeatmapCell {
  timestamp: number
  value: number | null
  /** Couleur inline (absent = couleur CSS par défaut pour le vide) */
  color?: string
  /** Ligne dans la grille : 0 = premier jour de la semaine (selon `firstDayOfWeek`) */
  rowIndex: number
  /** Colonne dans la grille : 0 = première semaine */
  colIndex: number
}

export interface HeatmapLayout {
  cells: HeatmapCell[]
  /** Nombre de colonnes (semaines) */
  columns: number
  maxValue: number
  palette: HeatmapPalette
}

export interface HeatmapBuildOptions extends HeatmapPaletteOptions, HeatmapCompleteOptions {}

/**
 * Construit la grille : chaque jour du calendrier complété reçoit sa ligne
 * (jour de la semaine relatif à `firstDayOfWeek`) et sa colonne (semaine), sa
 * couleur et sa valeur. Sortie dans l'ordre chronologique (ligne 0 → 6 par semaine).
 */
export function buildHeatmap(
  data?: readonly HeatmapDataItem[] | null,
  options: HeatmapBuildOptions = {},
): HeatmapLayout {
  const palette = heatmapPalette(options)
  const items = completeHeatmapData(data, options)
  if (items.length === 0) return { cells: [], columns: 0, maxValue: 0, palette }

  const firstDayOfWeek = options.firstDayOfWeek ?? 1
  const start = items[0]!.timestamp
  const maxValue = heatmapMaxValue(items)

  const cells: HeatmapCell[] = items.map((item) => {
    const offset = heatmapDayDiff(item.timestamp, start)
    const colIndex = Math.floor(offset / 7)
    const dayOfWeek = new Date(item.timestamp).getDay()
    const rowIndex = ((dayOfWeek - firstDayOfWeek) % 7 + 7) % 7
    const value = item.value ?? null
    const color = heatmapColorFor(palette, value, maxValue)
    return {
      timestamp: item.timestamp,
      value,
      ...(color !== undefined ? { color } : {}),
      rowIndex,
      colIndex,
    }
  })

  return { cells, columns: Math.ceil(items.length / 7), maxValue, palette }
}

/** Grille de chargement : 7 lignes × `columns` colonnes (53 par défaut, une année). */
export function createLoadingHeatmap(columns = 53): HeatmapCell[] {
  const cells: HeatmapCell[] = []
  const count = Math.max(1, Math.floor(columns))
  for (let col = 0; col < count; col++) {
    for (let row = 0; row < 7; row++) {
      cells.push({ timestamp: 0, value: 0, rowIndex: row, colIndex: col })
    }
  }
  return cells
}

export interface HeatmapMonthLabel {
  /** Texte affiché (mois abrégé : « janv. » / « Jan ») */
  label: string
  /** Colonne de départ (0-based) */
  start: number
  /** Nombre de colonnes couvertes */
  span: number
}

/**
 * Libellés de mois au-dessus de la grille : chaque mois occupe les colonnes dont la
 * première case non vide tombe dans ce mois ; les mois trop courts (< `minWeeks`
 * colonnes) ne sont pas étiquetés pour ne pas se chevaucher.
 */
export function heatmapMonthLabels(
  cells: readonly HeatmapCell[],
  columns: number,
  locale: string,
  minWeeks = 3,
): HeatmapMonthLabel[] {
  if (!cells.length || columns <= 0) return []

  // Mois de la première case non vide de chaque colonne
  const monthOfCol = new Map<number, { year: number; month: number }>()
  for (const cell of cells) {
    if (cell.colIndex < 0 || cell.colIndex >= columns) continue
    if (cell.value === null) continue
    if (monthOfCol.has(cell.colIndex)) continue
    const d = new Date(cell.timestamp)
    monthOfCol.set(cell.colIndex, { year: d.getFullYear(), month: d.getMonth() })
  }
  if (monthOfCol.size === 0) return []

  const names = monthShortNames(locale)
  interface Stats {
    label: string
    start: number
    end: number
    count: number
  }
  const stats = new Map<string, Stats>()
  for (const [col, { year, month }] of monthOfCol) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}`
    const current = stats.get(key)
    if (current) {
      current.start = Math.min(current.start, col)
      current.end = Math.max(current.end, col)
      current.count += 1
    } else {
      stats.set(key, { label: names[month] ?? String(month + 1), start: col, end: col, count: 1 })
    }
  }

  return [...stats.entries()]
    .filter(([, s]) => s.count >= Math.max(1, minWeeks))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, s]) => ({ label: s.label, start: s.start, span: s.end - s.start + 1 }))
}

/** Largeur (en colonnes) des mois d'une grille de chargement — 53 colonnes au total. */
const LOADING_MONTH_SPANS = [5, 4, 5, 4, 5, 4, 5, 4, 4, 5, 4, 4]

/**
 * Libellés de mois d'une grille de chargement (53 colonnes) : les 12 mois de
 * l'année, répartis sur toute la largeur — mêmes libellés qu'une année pleine.
 */
export function heatmapLoadingMonthLabels(locale: string): HeatmapMonthLabel[] {
  const names = monthShortNames(locale)
  let start = 0
  return names.map((label, i) => {
    const span = LOADING_MONTH_SPANS[i] ?? 4
    const res = { label, start, span }
    start += span
    return res
  })
}

/** Quelles lignes de la grille reçoivent un libellé de jour. */
export type HeatmapTickFilter = "all" | "odd" | "even"

/** Forme du libellé de jour : complet (`Mon`) ou initiale (`M`). */
export type HeatmapLabelFormat = "full" | "initial"

/**
 * Libellés des jours. Index 0 = premier jour de la semaine selon `firstDayOfWeek` ;
 * `null` = pas de libellé pour cette ligne.
 *
 * - `tickFilter` : `odd` (défaut — lignes 1, 3, 5, comme GitHub/Naive), `even`
 *   (lignes 0, 2, 4) ou `all` (les sept). L'ancien booléen `everyOther` reste
 *   accepté : `true` → `odd`, `false` → `all`.
 * - `labelFormat` : `full` (`Mon`) ou `initial` (`M`).
 */
export function heatmapWeekdayLabels(
  locale: string,
  firstDayOfWeek = 1,
  tickFilter: HeatmapTickFilter | boolean = "odd",
  labelFormat: HeatmapLabelFormat = "full",
): (string | null)[] {
  const filter: HeatmapTickFilter =
    tickFilter === true ? "odd" : tickFilter === false ? "all" : tickFilter
  const names =
    labelFormat === "initial"
      ? weekdayNarrowNames(locale, firstDayOfWeek)
      : weekdayShortNames(locale, firstDayOfWeek)
  return names.map((name, i) => {
    if (filter === "all") return name
    if (filter === "odd") return i % 2 === 0 ? null : name
    return i % 2 === 1 ? null : name
  })
}

/** Libellés d'interface (indicateur de couleur, total). */
export interface HeatmapLabels {
  less: string
  more: string
  total: string
  empty: string
}

const HEATMAP_UI: Record<QAppLang, HeatmapLabels> = {
  en: { less: "Less", more: "More", total: "Total", empty: "No data" },
  fr: { less: "Moins", more: "Plus", total: "Total", empty: "Aucune donnée" },
}

export function heatmapLabels(lang: QAppLang): HeatmapLabels {
  return HEATMAP_UI[lang] ?? HEATMAP_UI.en
}

/** Date lisible d'une case (« 18 déc. 2026 » / « Dec 18, 2026 »). */
export function heatmapDateText(timestamp: number, locale: string): string {
  const d = new Date(timestamp)
  if (!Number.isFinite(d.getTime())) return ""
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d)
}

/** Texte d'infobulle par défaut d'une case : date, puis valeur si elle existe. */
export function heatmapTooltipText(item: HeatmapDataItem, locale: string): string {
  const date = heatmapDateText(item.timestamp, locale)
  const value = item.value
  if (value === null || value === undefined) return date
  return `${date} — ${value}`
}

/** Somme des valeurs positives du calendrier (pour le libellé accessible). */
export function heatmapTotal(cells: readonly HeatmapCell[]): number {
  let total = 0
  for (const cell of cells) {
    const v = cell.value
    if (typeof v === "number" && Number.isFinite(v) && v > 0) total += v
  }
  return total
}

/** Bornes de dates du calendrier (premier / dernier jour, null si vide). */
export function heatmapRange(cells: readonly HeatmapCell[]): { from: number; to: number } | null {
  let from = Number.POSITIVE_INFINITY
  let to = Number.NEGATIVE_INFINITY
  for (const cell of cells) {
    if (cell.value === null) continue
    if (cell.timestamp < from) from = cell.timestamp
    if (cell.timestamp > to) to = cell.timestamp
  }
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null
  return { from, to }
}
