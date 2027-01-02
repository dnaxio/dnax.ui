// sectionProgress — logique pure de QSectionProgress (SectionProgress des composants
// panelui) : pastille flottante avec un anneau rempli selon le défilement et le titre
// de la section qu'on lit ; pressée, elle s'ouvre en liste de sections.
// Géométrie de l'anneau, fraction de progression, section active (règle de la ligne
// de lecture + cas du bas de page), textes accessibles. Aucun DOM : testable.

/** Où la pastille flotte */
export type SectionProgressPlacement =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"

export const SECTION_PROGRESS_PLACEMENTS: readonly SectionProgressPlacement[] = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
]

export const SECTION_PROGRESS_PLACEMENT_DEFAULT: SectionProgressPlacement = "bottom-center"

/** Placement compatible : inconnu ou absent → bottom-center */
export function normalizeSectionProgressPlacement(value?: string | null): SectionProgressPlacement {
  return (SECTION_PROGRESS_PLACEMENTS as readonly string[]).includes(String(value))
    ? (value as SectionProgressPlacement)
    : SECTION_PROGRESS_PLACEMENT_DEFAULT
}

/** La pastille est-elle ancrée en haut (la liste s'ouvre alors vers le bas) ? */
export function isTopPlacement(placement: SectionProgressPlacement): boolean {
  return placement.startsWith("top")
}

/** La couleur qu'une section apporte à la pastille */
export type SectionProgressColor = "primary" | "success" | "warning" | "danger" | "info" | "foreground"

export const SECTION_PROGRESS_COLORS: readonly SectionProgressColor[] = [
  "primary",
  "success",
  "warning",
  "danger",
  "info",
  "foreground",
]

export const SECTION_PROGRESS_COLOR_DEFAULT: SectionProgressColor = "foreground"

/** Jeton CSS de chaque couleur (les tokens dnax : positive/negative, pas success/danger) */
export const SECTION_PROGRESS_TINTS: Record<SectionProgressColor, string> = {
  foreground: "var(--foreground, #1d1d1d)",
  primary: "var(--primary, #1976d2)",
  success: "var(--positive, #21ba45)",
  warning: "var(--warning, #f2c037)",
  danger: "var(--negative, #c10015)",
  info: "var(--info, #31ccec)",
}

/** Couleur compatible : inconnue ou absente → foreground (toutes prennent l'encre par défaut) */
export function normalizeSectionProgressColor(color?: string | null): SectionProgressColor {
  return (SECTION_PROGRESS_COLORS as readonly string[]).includes(String(color))
    ? (color as SectionProgressColor)
    : SECTION_PROGRESS_COLOR_DEFAULT
}

/** La valeur CSS de la teinte d'une couleur (jeton dnax ou premier plan) */
export function sectionProgressTint(color?: string | null): string {
  return SECTION_PROGRESS_TINTS[normalizeSectionProgressColor(color)]
}

/* — Géométrie : anneau de 22 px, trait de 2,5, pastille haute de 34 px — */
export const SP_RING_SIZE = 22
export const SP_RING_STROKE = 2.5
export const SP_RING_RADIUS = (SP_RING_SIZE - SP_RING_STROKE) / 2
export const SP_RING_CIRCUMFERENCE = 2 * Math.PI * SP_RING_RADIUS
/** Hauteur de la pastille repliée : l'anneau + 6 px de chaque côté */
export const SP_PILL_HEIGHT = SP_RING_SIZE + 12
/** Rayon de la carte une fois ouverte (la pastille, elle, est un demi-cercle parfait) */
export const SP_CARD_RADIUS = 20
export const SP_CARD_BORDER = 1
export const SP_LIST_MIN_WIDTH = 180
/** Environ six rangs : au-delà la liste défile */
export const SP_LIST_MAX_HEIGHT = 260
export const SP_OFFSET_DEFAULT = 16
export const SP_REVEAL_AT_DEFAULT = 64
/** Hauteur dont la pastille monte (ou descend) en apparaissant */
export const SP_REVEAL_RISE = 10
/** Temps de l'anneau pour rejoindre la position (la transition CSS fait le lissage) */
export const SP_PROGRESS_EASE = 160
export const SP_REVEAL_DURATION = 200
export const SP_TINT_DURATION = 240
export const SP_EXPAND_DURATION = 220
export const SP_LIST_FADE = 160
/** Délai de secours : au-delà, un saut vers une section est considéré terminé */
export const SP_JUMP_TIMEOUT = 900

/** Progression bornée 0..1 */
export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value < 0 ? 0 : value > 1 ? 1 : value
}

/**
 * Fraction lue : `offset / (content − viewport)` bornée 0..1.
 * Sans débordement (`content ≤ viewport`) : 0 (pas de fraction à calculer).
 */
export function progressFraction(offset: number, viewport: number, content: number): number {
  const span = (Number.isFinite(content) ? content : 0) - (Number.isFinite(viewport) ? viewport : 0)
  if (!(span > 0)) return 0
  return clampProgress((Number.isFinite(offset) ? offset : 0) / span)
}

/** Pourcentage arrondi au pas de 5 (annoncé au lecteur d'écran, pas au pourcent près) */
export function progressPercent(filled: number): number {
  return Math.round(clampProgress(filled) * 20) * 5
}

/**
 * Longueur remplie du trait de l'anneau (stroke-dasharray : rempli, circonférence).
 * Une fraction de la circonférence, pas un offset — le cercle commence en haut midi
 * quand on le tourne d'un quart de tour (sinon l'arc démarre à trois heures).
 */
export function ringDash(filled: number, circumference: number = SP_RING_CIRCUMFERENCE): number {
  return clampProgress(filled) * circumference
}

/**
 * Le lecteur est-il arrivé au bout du défilement ?
 * Sans ça, la dernière section ne s'allume jamais : son haut peut ne jamais atteindre
 * la ligne de lecture, le contenu s'arrête avant. Au bout, il n'y a plus de défilement
 * pour y arriver → on est dans la dernière section.
 */
export function isAtScrollEnd(
  offset: number,
  viewport: number,
  content: number,
  endThreshold: number = 24,
): boolean {
  return offset + viewport >= content - endThreshold
}

/**
 * La section lue : la dernière dont le haut est passé au-dessus de la ligne de lecture
 * (`offset + readingLine`), sinon la première de la liste.
 */
export function pickScrollSection(
  ids: readonly string[],
  tops: Readonly<Record<string, number | undefined>>,
  line: number,
): string | undefined {
  if (!ids.length) return undefined
  let current = ids[0]
  for (const id of ids) {
    const top = tops[id]
    if (top !== undefined && top <= line) current = id
  }
  return current
}

/** Textes de la famille, par langue */
export interface SectionProgressTexts {
  /** Nom du contrôle pour le lecteur d'écran */
  label: string
  /** Fin de description du pourcentage lu */
  read: string
  /** Fermer (déclencheur du voile de fermeture) */
  close: string
}

export const SECTION_PROGRESS_I18N: Record<"en" | "fr", SectionProgressTexts> = {
  en: { label: "Sections", read: "{percent}% read.", close: "Close" },
  fr: { label: "Sections", read: "{percent} % lu.", close: "Fermer" },
}

export function sectionProgressTexts(lang?: string): SectionProgressTexts {
  return lang === "fr" ? SECTION_PROGRESS_I18N.fr : SECTION_PROGRESS_I18N.en
}

/**
 * Libellé accessible de la pastille : le nom du contrôle, la section lue et le
 * pourcentage — dans cet ordre. Sans section active, le nom seul.
 */
export function sectionProgressAriaLabel(
  texts: SectionProgressTexts,
  activeLabel: string | undefined | null,
  percent: number,
): string {
  const base = texts.label
  const section = (activeLabel ?? "").trim()
  if (!section) return base
  const read = texts.read.replace("{percent}", String(Math.round(percent)))
  return `${base}. ${section}. ${read}`
}
