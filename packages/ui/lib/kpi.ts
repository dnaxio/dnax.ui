// kpi — logique pure de QKpi (carte de métrique : tendance teintée par le sens,
// libellé lu par les lecteurs d'écran, part de progression, tracé de sparkline lissé).
// Pur (aucun DOM) → testable hors navigateur, comme `lib/heatmap.ts`.

import type { QAppLang } from "./config"

/** Sens favorable : `up` = une hausse est une bonne nouvelle, `down` = une baisse
 *  est une bonne nouvelle (churn, latence, coût), `none` = neutre (effectif…). */
export type KpiGoodDirection = "up" | "down" | "none"
/** Couleur appliquée une fois la polarité de la métrique prise en compte. */
export type KpiTone = "good" | "bad" | "flat" | "neutral"
/** `text` = ligne de couleur ; `badge` = pastille avec flèche. */
export type KpiTrendVariant = "text" | "badge"
/** Où se place la sparkline : sous tout, ou dans une colonne à droite du nombre. */
export type KpiLayout = "below" | "inline"

export interface KpiTrendState {
  /** La variation est-elle négligeable (|valeur| ≤ seuil) ? */
  flat: boolean
  /** La valeur monte-t-elle (valeur > 0) ? */
  rising: boolean
  /** Couleur à appliquer : bonne nouvelle, mauvaise, plate ou neutre */
  tone: KpiTone
}

/**
 * État d'une tendance : le signe donne la direction, `goodDirection` donne le sens.
 * `flat` dès que |valeur| ≤ seuil (mouvement compté comme nul) ; `neutral` quand
 * `goodDirection = "none"`. Une valeur non finie compte comme plate.
 */
export function kpiTrendState(
  value: number,
  goodDirection: KpiGoodDirection = "up",
  threshold = 0,
): KpiTrendState {
  const v = Number.isFinite(value) ? value : 0
  const limit = Number.isFinite(threshold) && threshold > 0 ? threshold : 0
  if (Math.abs(v) <= limit) return { flat: true, rising: false, tone: "flat" }
  const rising = v > 0
  if (goodDirection === "none") return { flat: false, rising, tone: "neutral" }
  const good = (rising && goodDirection === "up") || (!rising && goodDirection === "down")
  return { flat: false, rising, tone: good ? "good" : "bad" }
}

const KPI_UI: Record<
  QAppLang,
  { noChange: string; up: string; down: string; changeSuffix: string }
> = {
  en: { noChange: "No change", up: "Up", down: "Down", changeSuffix: "" },
  fr: { noChange: "Stable", up: "En hausse de", down: "En baisse de", changeSuffix: "" },
}

/** Libellés d'interface de la tendance (lu par les lecteurs d'écran). */
export function kpiLabels(lang: QAppLang) {
  return KPI_UI[lang] ?? KPI_UI.en
}

/** Nombre décimal localisé (`7.8` → `7,8` en français). */
export function kpiDecimal(value: number, lang: QAppLang = "en"): string {
  const n = Number.isFinite(value) ? Math.abs(value) : 0
  const text = n.toFixed(1)
  return lang === "fr" ? text.replace(".", ",") : text
}

/**
 * Texte par défaut d'une tendance : signe explicite (`+` / `−`, vrai signe moins
 * U+2212) + une décimale + `%`. Zéro : `0.0%` sans signe. En français, virgule
 * décimale et espace insécable avant le `%`.
 */
export function kpiTrendText(value: number, lang: QAppLang = "en"): string {
  const v = Number.isFinite(value) ? value : 0
  const sign = v > 0 ? "+" : v < 0 ? "\u2212" : ""
  const number = kpiDecimal(v, lang)
  return lang === "fr" ? `${sign}${number}\u00A0%` : `${sign}${number}%`
}

/**
 * Phrase complète pour lecteur d'écran : « Up 7.8 percent, last 30d » /
 * « En hausse de 7,8 %, last 30d » — un seul arrêt, pas flèche + nombre + légende.
 */
export function kpiTrendSpoken(
  value: number,
  options: { caption?: string; threshold?: number } = {},
  lang: QAppLang = "en",
): string {
  const labels = kpiLabels(lang)
  const state = kpiTrendState(value, "up", options.threshold ?? 0)
  const number = kpiDecimal(value, lang)
  const unit = lang === "fr" ? `\u00A0%` : " percent"
  const head = state.flat ? labels.noChange : `${state.rising ? labels.up : labels.down} ${number}${unit}`
  return options.caption ? `${head}, ${options.caption}` : head
}

/** Part (0–1) et pourcentage arrondi (0–100) d'une progression. */
export function kpiProgress(value: number, maxValue = 100): { share: number; percent: number } {
  const v = Number.isFinite(value) ? value : 0
  const max = Number.isFinite(maxValue) ? maxValue : 0
  const share = max <= 0 ? 0 : Math.min(1, Math.max(0, v / max))
  return { share, percent: Math.round(share * 100) }
}

// — Sparkline : grille 100×40, courbe lissée (cubique, sans dépasser les valeurs) —
export interface KpiSparklineOptions {
  /** Largeur du repère (viewBox) */
  width?: number
  /** Hauteur du repère (viewBox) */
  height?: number
  /** Marge verticale (pour que le trait ne soit pas coupé aux extrêmes) */
  padding?: number
}

export interface KpiSparkline {
  /** Tracé de la ligne (courbe douce) */
  path: string
  /** Même tracé, refermé sur le bas (remplissage) */
  areaPath: string
  /** Points (x, y) dans le repère */
  points: { x: number; y: number }[]
  /** Valeur la plus basse / haute (les valeurs non finies sont ignorées) */
  min: number
  max: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Courbe lissée : points de contrôle au tiers, à la hauteur de chaque extrémité. */
function smoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return ""
  const first = points[0]!
  let path = `M${round2(first.x)},${round2(first.y)}`
  for (let i = 1; i < points.length; i++) {
    const before = points[i - 1]!
    const point = points[i]!
    const reach = (point.x - before.x) / 3
    path +=
      ` C${round2(before.x + reach)},${round2(before.y)}` +
      ` ${round2(point.x - reach)},${round2(point.y)}` +
      ` ${round2(point.x)},${round2(point.y)}`
  }
  return path
}

/**
 * Tracé de sparkline : valeurs les plus anciennes d'abord. Une seule valeur →
 * point au centre. Aucune valeur finie → `null` (pas de tracé). Toutes les valeurs
 * égales → ligne horizontale au milieu.
 */
export function kpiSparkline(
  values: readonly number[] | null | undefined,
  options: KpiSparklineOptions = {},
): KpiSparkline | null {
  const nums = (values ?? []).filter((v) => typeof v === "number" && Number.isFinite(v))
  if (nums.length === 0) return null

  const width = options.width ?? 100
  const height = options.height ?? 40
  const padding = Math.min(options.padding ?? 3, height / 2)
  const inner = Math.max(1, height - padding * 2)
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const span = max - min || 1
  const flat = max === min

  const points = nums.map((v, i) => ({
    x: nums.length === 1 ? width / 2 : (i / (nums.length - 1)) * width,
    y: padding + (flat ? inner / 2 : (1 - (v - min) / span) * inner),
  }))

  const path = smoothPath(points)
  const last = points[points.length - 1]!
  const first = points[0]!
  const areaPath = `${path} L${round2(last.x)},${round2(height)} L${round2(first.x)},${round2(height)} Z`

  return { path, areaPath, points, min, max }
}

/** Dernière valeur finie d'une série (pour un éventuel marqueur) — `undefined` si vide. */
export function kpiLastValue(values: readonly number[] | null | undefined): number | undefined {
  if (!values) return undefined
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i]
    if (typeof v === "number" && Number.isFinite(v)) return v
  }
  return undefined
}
