// indexBar — logique pure de QIndexBar / QIndexAnchor : liste d'index (A–Z par
// défaut), ancre active au scroll, index sous le doigt dans la barre latérale,
// position de la barre latérale et défilement vers une ancre.
// Pur (aucun DOM) → testable hors navigateur, comme `lib/sectionRail.ts`.

export type IndexValue = string | number

/** Alphabet par défaut (A–Z) — Vant : `index-list` par défaut. */
export function defaultIndexList(): string[] {
  return "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")
}

/** Libellé affiché / clé de comparaison d'une valeur d'index. */
export function indexKey(value: IndexValue): string {
  return String(value).trim()
}

/**
 * Liste d'index exploitable : trim des chaînes, valeurs vides ou non finies
 * écartées, doublons retirés (première occurrence gardée), ordre conservé.
 * `undefined` / `null` → A–Z ; `[]` reste `[]` (la prop a été fournie vide).
 */
export function normalizeIndexList(list?: readonly IndexValue[] | null): IndexValue[] {
  const source = list == null ? defaultIndexList() : list
  const out: IndexValue[] = []
  const seen = new Set<string>()
  for (const raw of source) {
    if (raw == null) continue
    if (typeof raw === "number" && !Number.isFinite(raw)) continue
    const value = typeof raw === "string" ? raw.trim() : raw
    if (value === "") continue
    const key = String(value)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

/**
 * Index de l'ancre active : la dernière dont le haut est au-dessus de la ligne
 * d'accroche (`reachTop` = décalage sticky, + petite tolérance pour l'ancre collée
 * à la ligne). `tops` sont les hauts des ancres relatifs au bord haut visible du
 * conteneur ; une ancre introuvable (`Infinity`) est ignorée.
 * En bas de page (`atEnd`), la dernière ancre existante l'emporte : son haut
 * n'atteint jamais la ligne d'accroche quand le contenu s'arrête avant.
 * Aucune ancre atteinte → `-1` (aucun index actif).
 */
export function pickIndexAnchor(
  tops: readonly number[],
  reachTop: number,
  atEnd = false,
): number {
  if (tops.length === 0) return -1
  if (atEnd) {
    for (let i = tops.length - 1; i >= 0; i--) {
      if (Number.isFinite(tops[i]!)) return i
    }
    return -1
  }
  let active = -1
  for (let i = 0; i < tops.length; i++) {
    const top = tops[i]!
    if (Number.isFinite(top) && top <= reachTop) active = i
  }
  return active
}

/**
 * Index de l'entrée sous le doigt dans la barre latérale : celle dont la bande
 * `[top, bottom]` contient `y` ; au-dessus de la première → première, sous la
 * dernière → dernière (le doigt peut sortir de la barre en glissant), dans un
 * interstice → l'entrée suivante. Liste vide ou `y` illisible → `-1`.
 */
export function indexBarIndexAtY(
  rects: readonly { top: number; bottom: number }[],
  y: number,
): number {
  const n = rects.length
  if (n === 0 || !Number.isFinite(y)) return -1
  if (y < rects[0]!.top) return 0
  for (let i = 0; i < n; i++) {
    if (y <= rects[i]!.bottom) return i
  }
  return n - 1
}

export interface IndexBarScrollArgs {
  /** `getBoundingClientRect().top` de l'ancre */
  anchorTop: number
  /** Bord haut du conteneur scrollable (`0` pour la fenêtre) */
  viewportTop?: number
  /** Position de scroll actuelle du conteneur */
  scrollTop?: number
  /** Décalage laissé au-dessus de l'ancre (px) — le `stickyOffsetTop` quand sticky */
  offset?: number
  /** Scroll maximum du conteneur (le résultat est borné) */
  maxScroll?: number
}

/**
 * Position de scroll à atteindre pour amener le haut de l'ancre à `offset` px du
 * bord haut visible. Même formule pour la fenêtre (`viewportTop` 0) et un conteneur.
 */
export function indexBarScrollTop(args: IndexBarScrollArgs): number {
  const raw =
    (args.scrollTop ?? 0) + args.anchorTop - (args.viewportTop ?? 0) - (args.offset ?? 0)
  if (!Number.isFinite(raw)) return 0
  const low = Math.max(0, raw)
  if (args.maxScroll !== undefined && Number.isFinite(args.maxScroll)) {
    return Math.min(low, Math.max(0, args.maxScroll))
  }
  return low
}

export interface IndexBarSidebarPosition {
  /** Centre vertical de la barre latérale (px, coordonnées viewport) */
  top: number
  /** Hauteur de la zone visible du conteneur (px) — plafond de la barre latérale */
  height: number
  /** Distance au bord droit du viewport (px) quand `placement: "right"` */
  right?: number
  /** Distance au bord gauche du viewport (px) quand `placement: "left"` */
  left?: number
}

/**
 * Position (fixed) de la barre latérale : centrée verticalement sur la partie
 * VISIBLE du conteneur scrollable (intersection avec la fenêtre), collée à son
 * bord droit (`placement: "right"`) ou gauche, à `offset` px du bord.
 * `null` si la zone visible est trop courte (< `minHeight` px) → barre masquée.
 */
export function indexBarSidebarPosition(
  rect: { top: number; bottom: number; left: number; right: number },
  viewport: { width: number; height: number },
  placement: "right" | "left" = "right",
  offset = 12,
  minHeight = 72,
): IndexBarSidebarPosition | null {
  if (
    !Number.isFinite(rect.top) ||
    !Number.isFinite(rect.bottom) ||
    !Number.isFinite(rect.left) ||
    !Number.isFinite(rect.right) ||
    !Number.isFinite(viewport.width) ||
    !Number.isFinite(viewport.height)
  ) {
    return null
  }
  const top = Math.max(rect.top, 0)
  const bottom = Math.min(rect.bottom, viewport.height)
  if (bottom - top < minHeight) return null
  const height = bottom - top
  const center = (top + bottom) / 2
  if (placement === "left") {
    return { top: center, height, left: Math.max(rect.left, 0) + offset }
  }
  const right = Math.min(rect.right, viewport.width)
  return { top: center, height, right: Math.max(0, viewport.width - right) + offset }
}
