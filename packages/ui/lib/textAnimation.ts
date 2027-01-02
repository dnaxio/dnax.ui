// textAnimation — logique pure de la famille QTextAnimation (TextAnimation des
// composants panelui) : les cinq façons dont un texte ou un nombre arrive —
// tapé, tourné, compté, roulé (odomètre), ou défilé sur une échelle.
// Et la résolution de la directive `v-text-animation` (valeur → type + props).
// Aucun DOM : testable hors navigateur.

/** Les cinq parties du composant */
export type TextAnimationKind = "typing" | "rotating" | "counting" | "sliding" | "scrolling"

export const TEXT_ANIMATION_KINDS: readonly TextAnimationKind[] = [
  "typing",
  "rotating",
  "counting",
  "sliding",
  "scrolling",
]

/** Partie par défaut (celle qu'un `v-text-animation` sans argument utilise) */
export const TEXT_ANIMATION_DEFAULT_KIND: TextAnimationKind = "typing"

/** Durées et défauts (ms), un par partie — miroir des valeurs de panelui */
export const TA_DEFAULTS = {
  /** ms par frappe (typing) */
  typingDuration: 55,
  /** ms d'affichage d'une phrase (rotating) */
  rotatingDuration: 2200,
  /** ms pour tout le trajet (counting) */
  countingDuration: 1200,
  /** ms pour la roulade d'un chiffre (sliding — ressort côté natif) */
  slidingDuration: 900,
  /** ms pour tout le trajet (scrolling) */
  scrollingDuration: 1400,
  /** ms pendant lesquelles une chaîne tapée reste avant d'être effacée */
  hold: 1400,
  delay: 0,
  step: 1,
  around: 2,
  decimals: 0,
  padStart: 1,
  decimalSeparator: ".",
} as const

/** Glyphe du curseur de frappe (barre fine, comme un vrai caret de texte) */
export const TA_CARET = "\u258F"
/** ms d'allumage puis d'extinction du curseur */
export const TA_CARET_PERIOD = 520
/** Course verticale d'une phrase qui tourne (px) */
export const TA_ROTATE_DISTANCE = 22
/** Nombre de rangs par colonne d'odomètre (les dix chiffres) */
export const TA_DIGIT_ROWS = 10

const finiteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)

/** Partie compatible : inconnue ou absente → `typing` */
export function normalizeTextAnimationKind(kind?: string | null): TextAnimationKind {
  return kind === "rotating" || kind === "counting" || kind === "sliding" || kind === "scrolling"
    ? kind
    : TEXT_ANIMATION_DEFAULT_KIND
}

/** Les phrases à taper / faire tourner : une chaîne devient une liste d'un seul élément */
export function textAnimationPhrases(text?: string | readonly string[] | null): string[] {
  if (Array.isArray(text)) return text.map((part) => String(part ?? "")).filter((part) => part.length > 0)
  if (typeof text === "string") return [text]
  return []
}

/** Rien ne bouge : demandé (`enabled: false`) ou réduit par le système */
export function textAnimationStill(enabled: boolean | undefined, reducedMotion: boolean): boolean {
  return Boolean(reducedMotion) || enabled === false
}

/** Progression 0..1 bornée */
export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}

/** Sortie cubique : rapide au début, qui se pose à la fin (les derniers chiffres restent lisibles) */
export function easeOutCubic(t: number): number {
  const p = clamp01(t)
  return 1 - (1 - p) ** 3
}

/** Valeur d'un compteur à la progression `t` (0..1) : de `from` à `to`, en sortie cubique */
export function countValue(from: number, to: number, t: number): number {
  return from + (to - from) * easeOutCubic(t)
}

/**
 * Formate un nombre comme les deux parties numériques en conviennent :
 * `Intl.NumberFormat` (options de format) sinon `toFixed(decimals)`.
 * Un moteur dont l'`Intl` est partiel retombe sur la chaîne point fixe au lieu de lever.
 */
export function formatCount(
  value: number,
  decimals: number = TA_DEFAULTS.decimals,
  formatOptions?: Intl.NumberFormatOptions,
): string {
  if (!Number.isFinite(value)) return String(value)
  if (formatOptions) {
    try {
      return new Intl.NumberFormat(undefined, formatOptions).format(value)
    } catch {
      // Intl partiel : on tombe sur le point fixe ci-dessous
    }
  }
  return value.toFixed(Math.max(0, Math.trunc(decimals)))
}

/** Un jeton d'odomètre : un chiffre (une colonne) ou un caractère fixe (séparateur, virgule…) */
export interface SlidingToken {
  kind: "digit" | "char"
  /** Chiffre 0–9 quand kind = digit */
  digit?: number
  /** Texte quand kind = char */
  char?: string
}

export interface SlidingParts {
  negative: boolean
  tokens: SlidingToken[]
  /** Le nombre entier tel qu'il doit être annoncé (une seule chose, pas des colonnes de dix) */
  label: string
}

export interface SlidingOptions {
  decimals?: number
  padStart?: number
  thousandSeparator?: string
  decimalSeparator?: string
}

/**
 * Découpe un nombre en jetons pour l'odomètre : partie entière (zéros de tête selon
 * `padStart`, séparateur de milliers tous les trois chiffres depuis la droite), puis
 * le séparateur décimal et la fraction.
 */
export function slidingParts(value: number, options: SlidingOptions = {}): SlidingParts {
  const decimals = Math.max(0, Math.trunc(options.decimals ?? TA_DEFAULTS.decimals))
  const padStart = Math.max(1, Math.trunc(options.padStart ?? TA_DEFAULTS.padStart))
  const decimalSeparator = options.decimalSeparator ?? TA_DEFAULTS.decimalSeparator
  const thousandSeparator = options.thousandSeparator

  const safe = finiteNumber(value) ? value : 0
  const absolute = Math.abs(safe)
  const fixed = absolute.toFixed(decimals)
  const [left = "0", right = ""] = fixed.split(".")
  const whole = left.padStart(padStart, "0")

  const tokens: SlidingToken[] = []
  whole.split("").forEach((char, index) => {
    const fromEnd = whole.length - index - 1
    tokens.push({ kind: "digit", digit: Number(char) })
    if (thousandSeparator && fromEnd > 0 && fromEnd % 3 === 0) {
      tokens.push({ kind: "char", char: thousandSeparator })
    }
  })
  if (right) {
    tokens.push({ kind: "char", char: decimalSeparator })
    right.split("").forEach((char) => tokens.push({ kind: "digit", digit: Number(char) }))
  }

  const negative = safe < 0 && Number(fixed) !== 0
  return {
    negative,
    tokens,
    label: `${negative ? "-" : ""}${whole}${right ? decimalSeparator + right : ""}`,
  }
}

export interface ScrollingScale {
  /** Les valeurs de l'échelle, dans l'ordre (de -around×step au haut de la marge) */
  values: number[]
  /** Valeur arrêtée (0..values.length-1) — la cible, dans la fenêtre */
  target: number
  /** Valeur arrêtée : la cible est au centre de la fenêtre (au-dessus : `around` valeurs) */
  rest: number
  /** Rangs visibles dans la fenêtre */
  rows: number
  /** Position/hauteur en % de la bande de surbrillance (1 rang au centre) */
  bandTop: number
  bandHeight: number
}

/**
 * L'échelle d'une partie « scrolling » : `around` valeurs de chaque côté de la
 * valeur choisie. La fenêtre montre `rows = 2×around + 1` rangs et la valeur
 * choisie se pose au milieu — elle s'arrête `around` rangs avant son propre index
 * (s'arrêter sur l'index la collerait contre le bord haut, tout le reste en dessous).
 */
export function scrollingScale(
  value: number,
  step: number = TA_DEFAULTS.step,
  around: number = TA_DEFAULTS.around,
): ScrollingScale {
  const safeStep = finiteNumber(step) && step > 0 ? step : TA_DEFAULTS.step
  const safeAround = Math.max(0, Math.trunc(finiteNumber(around) ? around : TA_DEFAULTS.around))
  const safeValue = finiteNumber(value) ? value : 0

  const values: number[] = []
  for (let i = -safeAround; safeValue + safeAround * safeStep >= i * safeStep; i += 1) {
    values.push(i * safeStep)
    if (values.length > 400) break
  }
  if (values.length === 0) values.push(0)

  const rows = safeAround * 2 + 1
  const found = values.indexOf(safeValue)
  // Si la valeur n'est pas un multiple exact du pas, on retombe sur la dernière
  // valeur disponible (la plus proche d'elle par le haut).
  const target = Math.max(0, (found >= 0 ? found : values.length - 1) - safeAround)

  return {
    values,
    target,
    rest: target,
    rows,
    bandTop: (safeAround / rows) * 100,
    bandHeight: (1 / rows) * 100,
  }
}

/* -------------------------------------------------------------------------- */
/* Directive v-text-animation                                                 */
/* -------------------------------------------------------------------------- */

/** Ce qu'on peut donner à `v-text-animation` */
export type TextAnimationDirectiveValue =
  | string
  | readonly string[]
  | number
  | {
      /** Partie (sinon l'argument de la directive, sinon `typing`) */
      kind?: TextAnimationKind
      /** Texte à taper / faire tourner */
      text?: string | readonly string[]
      /** Valeur des parties numériques */
      value?: number
      /** Autres props de la partie (duration, delay, loop, caret, hold, decimals…) */
      [option: string]: unknown
    }
  | false
  | null
  | undefined

/** Résolution d'une liaison de directive : la partie à monter et ses props */
export interface ResolvedTextAnimation {
  kind: TextAnimationKind
  props: Record<string, unknown>
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Traduit une liaison de `v-text-animation` (argument + valeur + texte d'origine de
 * l'élément) en partie à monter et props. `null` = directive éteinte (`false`).
 *
 *   v-text-animation                       → tape le texte de l'élément
 *   v-text-animation="'Bonjour'"           → tape cette chaîne
 *   v-text-animation="['a', 'b']"          → tape/efface chaque phrase
 *   v-text-animation:rotating="['a','b']"  → fait tourner les phrases
 *   v-text-animation:counting="2048"       → compte jusqu'à 2048
 *   v-text-animation:sliding="1234.5"      → odomètre
 *   v-text-animation:scrolling="120"       → échelle défilante
 *   v-text-animation="{ kind: 'counting', value: 48, duration: 900, delay: 200 }"
 */
export function resolveTextAnimationDirective(
  arg: string | undefined,
  value: unknown,
  originalText = "",
): ResolvedTextAnimation | null {
  if (value === false) return null

  const base = isPlainObject(value) ? { ...value } : {}
  const kind = normalizeTextAnimationKind((arg || (base.kind as string | undefined) || undefined) as string | undefined)

  const optionText = base.text
  const optionValue = base.value
  delete base.kind
  delete base.text
  delete base.value

  const isTextValue = typeof value === "string" || Array.isArray(value)
  const isNumberValue = typeof value === "number"

  if (kind === "typing" || kind === "rotating") {
    const text =
      isTextValue ? value
      : optionText !== undefined ? optionText
      : isNumberValue ? String(value)
      : originalText
    return { kind, props: { ...base, text: Array.isArray(text) ? text.map(String) : String(text ?? "") } }
  }

  const raw = isNumberValue ? value : optionValue !== undefined ? optionValue : originalText
  const numeric = typeof raw === "number" ? raw : Number(String(raw ?? "").trim())
  return { kind, props: { ...base, value: Number.isFinite(numeric) ? numeric : 0 } }
}
