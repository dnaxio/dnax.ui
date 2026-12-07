// Valeurs **aléatoires** pour les cellules `random` du tableur (codes, références, tickets…).
//
// Calculs purs (aucun DOM) : le générateur (`rng`) est injectable → tests déterministes.
// Un compteur **incrémental** peut être ajouté devant ou derrière la partie aléatoire
// (`REG-001`, `K4M9-002`…) : le numéro vient de la **position de la ligne** dans le document,
// complété par des zéros à gauche (`pad` → `String.padStart`).

/** Jeu de caractères tirés au sort. */
export type RandomCharset = "number" | "alpha" | "alphanumeric"

/** Partie **incrémentale** d'une valeur `random` (compteur de document). */
export interface RandomIncrementOptions {
  /**
   * Où placer le compteur, autour de la partie aléatoire :
   * - `"prefix"` (défaut) : `REG-001-K4M9` ;
   * - `"suffix"` : `K4M9-001`.
   * Sans partie aléatoire (`length: 0`) le compteur est seul : `REG-001`.
   */
  position?: "prefix" | "suffix"
  /** Numéro de la **première ligne** du document (défaut 1). */
  from?: number
  /** Pas entre deux lignes (défaut 1). */
  step?: number
  /** Largeur minimale, complétée par des zéros à gauche — `pad: 3` → `001` (0–20). */
  pad?: number
  /** Séparateur entre le compteur et la partie aléatoire (défaut `"-"`, `""` = collé). */
  separator?: string
}

/** Configuration d'une colonne `type: "random"`. */
export interface RandomValueOptions {
  /** Type de caractères — défaut `"alphanumeric"` (chiffres + majuscules) */
  charset?: RandomCharset
  /**
   * Nombre de caractères aléatoires, **hors** préfixe/suffixe — défaut 8, borné 1–64.
   * `0` (séquence pure, ex. `REG-001`) n'est accepté qu'avec `increment`.
   */
  length?: number
  /** Texte fixe ajouté devant (`"SO-"`) */
  prefix?: string
  /** Texte fixe ajouté derrière (`"-FR"`) */
  suffix?: string
  /** Lettres en majuscules — défaut `true` (met aussi `prefix`/`suffix` en forme) */
  uppercase?: boolean
  /** Compteur incrémental (position dans le document) — voir `RandomIncrementOptions` */
  increment?: RandomIncrementOptions
}

export const RANDOM_LENGTH_MIN = 1
export const RANDOM_LENGTH_MAX = 64
export const RANDOM_LENGTH_DEFAULT = 8
/** Largeur maximale du zéro-remplissage du compteur (`pad`) */
export const INCREMENT_PAD_MAX = 20

const DIGITS = "0123456789"
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

/** Longueur effective (bornée, valeur invalide → défaut). */
export const randomLength = (options: RandomValueOptions = {}): number => {
  // `length: 0` = **séquence pure** (`REG-001`) : seulement quand un compteur est configuré
  if (options.length === 0 && options.increment) return 0
  const n = Math.trunc(options.length ?? RANDOM_LENGTH_DEFAULT)
  if (!Number.isFinite(n)) return RANDOM_LENGTH_DEFAULT
  return Math.min(RANDOM_LENGTH_MAX, Math.max(RANDOM_LENGTH_MIN, n))
}

/** Alphabet utilisé pour le tirage (casse appliquée). */
export const randomAlphabet = (options: RandomValueOptions = {}): string => {
  const charset = options.charset ?? "alphanumeric"
  const letters = options.uppercase === false ? LETTERS.toLowerCase() : LETTERS
  if (charset === "number") return DIGITS
  if (charset === "alpha") return letters
  return DIGITS + letters
}

/** Numéro formaté : zéros à gauche jusqu'à `pad` caractères (`pad: 3` → `007`). */
export const formatIncrement = (value: number, pad?: number): string => {
  const n = Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0
  const width = Number.isFinite(pad)
    ? Math.min(INCREMENT_PAD_MAX, Math.max(0, Math.trunc(pad as number)))
    : 0
  const text = String(n)
  return text.length < width ? text.padStart(width, "0") : text
}

/**
 * Numéro de la ligne `index` (**0-based**, dans le document) : `from + index * step`, puis
 * avancé par `step` tant que le numéro est déjà utilisé (`used`) — une ligne insérée au milieu
 * ne crée donc pas de doublon. Garde-fou : au plus `used.size + 1` décalages.
 */
export const incrementValue = (
  index: number,
  options: RandomIncrementOptions = {},
  used: Iterable<number> = [],
): number => {
  const from = Number.isFinite(options.from) ? Math.trunc(options.from as number) : 1
  const rawStep = Number.isFinite(options.step) ? Math.trunc(options.step as number) : 1
  const step = rawStep === 0 ? 1 : rawStep
  const taken = new Set(used)
  const at = Number.isFinite(index) ? Math.max(0, Math.trunc(index)) : 0
  let n = Math.max(0, from + at * step)
  const limit = taken.size + 1
  for (let i = 0; i < limit && taken.has(n); i++) n = Math.max(0, n + step)
  return n
}

/**
 * Assemble la valeur d'une cellule `random` : `prefix` + [compteur] + [partie aléatoire] +
 * `suffix`, le compteur étant devant (`increment.position: "prefix"`) ou derrière (`"suffix"`).
 * `usedNumbers` évite les doublons du compteur. `index` = position **dans le document**.
 */
export const randomValueFor = (
  options: RandomValueOptions = {},
  index = 0,
  usedNumbers: Iterable<number> = [],
  rng: () => number = Math.random,
): string => {
  const alphabet = randomAlphabet(options)
  const length = randomLength(options)
  let body = ""
  for (let i = 0; i < length; i++) {
    // `Math.min` : un `rng()` qui renverrait 1 pile ne doit pas sortir de l'alphabet
    const at = Math.min(alphabet.length - 1, Math.floor(rng() * alphabet.length))
    body += alphabet[at]
  }
  const prefix = options.prefix ?? ""
  const suffix = options.suffix ?? ""
  const inc = options.increment
  if (!inc) return `${prefix}${body}${suffix}`

  const counter = formatIncrement(incrementValue(index, inc, usedNumbers), inc.pad)
  const sep = inc.separator ?? "-"
  // Pas de séparateur orphelin quand l'autre partie est vide (séquence pure `REG-001`)
  const core = body === "" || counter === "" ? `${counter}${body}` : inc.position === "suffix"
    ? `${body}${sep}${counter}`
    : `${counter}${sep}${body}`
  return `${prefix}${core}${suffix}`
}

/**
 * Génère une valeur : `préfixe` + `length` caractères + `suffixe` (± compteur).
 * `rng` renvoie un nombre dans `[0, 1)` (injectable pour les tests).
 */
export const randomValue = (
  options: RandomValueOptions = {},
  rng: () => number = Math.random,
): string => randomValueFor(options, 0, [], rng)

/**
 * Comme `randomValueFor`, mais évite les valeurs déjà prises (`exists`), avec au plus
 * `maxTries` tirages. Au-delà on renvoie la dernière : mieux vaut un doublon qu'une boucle
 * infinie quand l'espace de tirage est trop petit (2 chiffres pour 500 lignes…).
 */
export const randomValueUniqueFor = (
  options: RandomValueOptions = {},
  index = 0,
  usedNumbers: Iterable<number> = [],
  exists: (value: string) => boolean,
  rng: () => number = Math.random,
  maxTries = 50,
): string => {
  let value = randomValueFor(options, index, usedNumbers, rng)
  for (let i = 1; i < maxTries && exists(value); i++) {
    value = randomValueFor(options, index, usedNumbers, rng)
  }
  return value
}

/**
 * Comme `randomValue`, mais évite les valeurs déjà prises (`exists`), avec au plus
 * `maxTries` tirages.
 */
export const randomValueUnique = (
  options: RandomValueOptions = {},
  exists: (value: string) => boolean,
  rng: () => number = Math.random,
  maxTries = 50,
): string => randomValueUniqueFor(options, 0, [], exists, rng, maxTries)

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * Numéros du **compteur** déjà présents dans la colonne : on retire le préfixe/suffixe fixes,
 * puis on lit la partie numérique du compteur — en tête (`position: "prefix"` ou séquence pure
 * `length: 0`) ou en queue après le séparateur (`position: "suffix"`).
 */
export const usedIncrements = (
  values: Iterable<unknown>,
  options: RandomValueOptions = {},
): number[] => {
  const inc = options.increment
  if (!inc) return []
  const prefix = options.prefix ?? ""
  const suffix = options.suffix ?? ""
  const sep = inc.separator ?? "-"
  const pure = randomLength(options) === 0
  const trailing = new RegExp(`${escapeRegExp(sep)}(\\d+)$`)
  const out: number[] = []
  for (const raw of values) {
    if (raw === null || raw === undefined || raw === "") continue
    let text = String(raw)
    if (prefix && text.startsWith(prefix)) text = text.slice(prefix.length)
    if (suffix && text.endsWith(suffix)) text = text.slice(0, text.length - suffix.length)
    // Séquence pure : le reste est **entièrement** numérique (`007`) ; sinon on exige le
    // séparateur pour la position suffixe (une valeur étrangère ne doit pas polluer le compteur).
    const match = pure
      ? /^(\d+)$/.exec(text)
      : inc.position === "suffix"
        ? trailing.exec(text)
        : /^(\d+)/.exec(text)
    if (!match) continue
    const n = Number(match[1])
    if (Number.isFinite(n)) out.push(n)
  }
  return out
}
