// sectionRail — logique pure de QSectionRail : liste de sections normalisée, largeur
// des barres selon l'état (active / voisine / repos) et le niveau de profondeur,
// section active d'après la position de scroll, position de la boîte du rail.
// Pur (aucun DOM) → testable hors navigateur, comme `lib/bottomSheet.ts`.

/** Une section de la liste (ou son id seul) */
export interface SectionRailItem {
  /** id de l'élément à suivre dans le document */
  id: string
  /** Libellé dans la liste déployée (défaut : l'id) */
  label?: string
  /** Profondeur (0 = racine) : barre plus courte, ligne en retrait */
  level?: number
}

/** Section normalisée : id / libellé / niveau (tous requis) */
export interface SectionRailEntry {
  id: string
  label: string
  level: number
}

export type SectionRailBarState = "active" | "near" | "rest"
export type SectionRailAlign = "center" | "bottom" | "top"
export type SectionRailPlacement = "right" | "left"

/** Longueurs des barres (px) — état actif, voisine (±1), repos, et pas par niveau */
export interface SectionRailBarSizes {
  rest: number
  near: number
  active: number
  levelStep: number
  min: number
}

export const SECTION_RAIL_BAR_SIZES: SectionRailBarSizes = {
  rest: 10,
  near: 16,
  active: 24,
  levelStep: 4,
  min: 6,
}

/**
 * Nettoie la liste : filtre les entrées sans id, dédoublonne (premier gagnant),
 * libellé par défaut = id, niveau entier ≥ 0. Une chaîne est acceptée
 * (`"intro"` → `{ id: "intro", label: "intro", level: 0 }`).
 */
export function normalizeSectionRailItems(
  sections?: readonly (SectionRailItem | string)[] | null,
): SectionRailEntry[] {
  const out: SectionRailEntry[] = []
  const seen = new Set<string>()
  for (const raw of sections ?? []) {
    if (raw == null) continue
    const item = typeof raw === "string" ? { id: raw } : raw
    const id = String(item.id ?? "").trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    const label = String(item.label ?? "").trim() || id
    const level = Number.isFinite(item.level as number)
      ? Math.max(0, Math.floor(item.level as number))
      : 0
    out.push({ id, label, level })
  }
  return out
}

/** État visuel d'une barre : active, immédiatement voisine de l'active, ou au repos. */
export function sectionRailBarState(index: number, activeIndex: number): SectionRailBarState {
  if (activeIndex < 0) return "rest"
  if (index === activeIndex) return "active"
  if (Math.abs(index - activeIndex) === 1) return "near"
  return "rest"
}

/** Longueur (px) d'une barre : la base de son état moins `levelStep` par niveau. */
export function sectionRailBarWidth(
  state: SectionRailBarState,
  level = 0,
  sizes: SectionRailBarSizes = SECTION_RAIL_BAR_SIZES,
): number {
  const depth = Number.isFinite(level) ? Math.max(0, Math.floor(level)) : 0
  const base = state === "active" ? sizes.active : state === "near" ? sizes.near : sizes.rest
  return Math.max(sizes.min, base - depth * sizes.levelStep)
}

/**
 * Index de la section en cours de lecture : la dernière dont le haut est au-dessus
 * de la ligne de lecture (`tops` = positions du haut des sections relatives au bord
 * haut de la fenêtre de lecture ; `Infinity` = section introuvable → ignorée).
 * En bas de page (`atEnd`), la dernière section gagne : son haut n'atteint jamais la
 * ligne de lecture quand le contenu s'arrête avant.
 */
export function pickActiveSectionIndex(
  tops: readonly number[],
  readingLine: number,
  atEnd = false,
): number {
  if (tops.length === 0) return -1
  if (atEnd) return tops.length - 1

  let index = 0
  for (let i = 0; i < tops.length; i++) {
    const top = tops[i]!
    if (Number.isFinite(top) && top <= readingLine) index = i
  }
  return index
}

/** La zone défile-t-elle jusqu'en bas ? `false` si le contenu ne déborde pas. */
export function isScrolledToBottom(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  tolerance = 2,
): boolean {
  if (
    !Number.isFinite(scrollTop) ||
    !Number.isFinite(clientHeight) ||
    !Number.isFinite(scrollHeight)
  ) {
    return false
  }
  if (scrollHeight <= clientHeight + 1) return false
  return scrollTop + clientHeight >= scrollHeight - Math.max(0, tolerance)
}

export interface SectionRailScrollArgs {
  /** `getBoundingClientRect().top` de la section */
  sectionTop: number
  /** Bord haut du conteneur scrollable (0 pour la fenêtre) */
  viewportTop?: number
  /** Position de scroll actuelle du conteneur */
  scrollTop?: number
  /** Marge laissée au-dessus de la section (px) */
  offset?: number
  /** Scroll maximum du conteneur (le résultat est borné) */
  maxScroll?: number
}

/**
 * Position de scroll à atteindre pour amener le haut de la section à `offset` px du
 * bord haut du conteneur. Même formule pour la fenêtre (viewportTop 0) et pour un
 * conteneur (viewportTop = son rect.top).
 */
export function sectionRailScrollTop(args: SectionRailScrollArgs): number {
  const raw =
    (args.scrollTop ?? 0) + args.sectionTop - (args.viewportTop ?? 0) - (args.offset ?? 0)
  if (!Number.isFinite(raw)) return 0
  const low = Math.max(0, raw)
  if (args.maxScroll !== undefined && Number.isFinite(args.maxScroll)) {
    return Math.min(low, Math.max(0, args.maxScroll))
  }
  return low
}

export interface SectionRailEdges {
  top?: number
  bottom?: number
}

export interface SectionRailBox {
  top: number
  height: number
}

/**
 * Boîte verticale (coordonnées viewport) dans laquelle le rail se pose : la partie
 * VISIBLE du conteneur cible (intersection avec la fenêtre), moins les marges de
 * chrome flottant (`edges`). `null` si cette zone est trop courte (< `minHeight`) —
 * le rail est alors masqué.
 */
export function sectionRailBox(
  rect: { top: number; bottom: number },
  viewportHeight: number,
  edges: SectionRailEdges = {},
  minHeight = 88,
): SectionRailBox | null {
  if (!Number.isFinite(rect.top) || !Number.isFinite(rect.bottom) || !Number.isFinite(viewportHeight)) {
    return null
  }
  const top = Math.max(rect.top, 0) + Math.max(0, edges.top ?? 0)
  const bottom = Math.min(rect.bottom, viewportHeight) - Math.max(0, edges.bottom ?? 0)
  const height = bottom - top
  if (height < minHeight) return null
  return { top, height }
}
