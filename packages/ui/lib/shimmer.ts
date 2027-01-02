// shimmer — logique pure de QShimmer (Shimmer des AI components de panelui) :
// normalisation des options, géométrie de la bande, sens de l'animation.
// Aucun DOM : testable hors navigateur.

/** Mode de rendu : `text` découpe le balayage aux glyphes, `view` masque un sous-arbre */
export type ShimmerAs = "text" | "view"

/** Déroulement du balayage : `loop` repart depuis la gauche, `ping-pong` repart dans l'autre sens */
export type ShimmerMode = "loop" | "ping-pong"

export const SHIMMER_DURATION = 2000
export const SHIMMER_SPREAD = 2

/** Bornes de la largeur de bande (multiples de la largeur du contenu) */
export const SHIMMER_SPREAD_MIN = 0.25
export const SHIMMER_SPREAD_MAX = 10

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)

/** Durée d'un balayage en ms — positive finie, sinon le défaut (2000) */
export function normalizeShimmerDuration(duration?: number | null): number {
  return finite(duration) && duration > 0 ? duration : SHIMMER_DURATION
}

/** Largeur de la bande, en multiples de la largeur du contenu — bornée [0.25, 10], sinon 2 */
export function normalizeShimmerSpread(spread?: number | null): number {
  if (!finite(spread) || spread <= 0) return SHIMMER_SPREAD
  return Math.min(SHIMMER_SPREAD_MAX, Math.max(SHIMMER_SPREAD_MIN, spread))
}

/**
 * Géométrie de la bande pour le mode texte (en % de la largeur du contenu).
 *
 * La bande mesure `spread × W` et doit balayer de « entièrement à gauche » (son bord
 * droit au bord gauche du contenu) à « entièrement à droite ». L'image de fond doit
 * donc mesurer `(2 + spread) × W` : à `background-position: 100%` (départ) la bande
 * est hors cadre à gauche, à `0%` (arrivée) elle est hors cadre à droite — le repos
 * montre donc toujours la couleur de base, jamais un morceau de bande.
 *
 *   size : largeur de l'image de fond (background-size)
 *   half : demi-largeur de la bande, en % de CETTE image (pour les arrêts du dégradé)
 */
export function shimmerBandGeometry(spread: number): { size: number; half: number } {
  const s = normalizeShimmerSpread(spread)
  return { size: (2 + s) * 100, half: (50 * s) / (2 + s) }
}

/** Classes de direction / répétition posées sur la racine (ou lues telles quelles) */
export interface ShimmerRun {
  /** Le balayage tourne-t-il ? */
  active: boolean
  /** Direction CSS de l'animation */
  direction: "normal" | "reverse" | "alternate" | "alternate-reverse"
  /** Nombre de passages : `1` (once) ou `infinite` */
  iteration: "1" | "infinite"
}

/**
 * Sens et répétition du balayage. `reverse` inverse le sens ; `ping-pong` alterne à
 * chaque passage (et `reverse` alterne en commençant par l'autre bout). `enabled: false`
 * rend le contenu statique (aucune animation).
 */
export function shimmerRun(opts: {
  enabled?: boolean
  once?: boolean
  mode?: ShimmerMode
  reverse?: boolean
}): ShimmerRun {
  const pingPong = opts.mode === "ping-pong"
  const reverse = Boolean(opts.reverse)
  const direction = pingPong
    ? reverse
      ? "alternate-reverse"
      : "alternate"
    : reverse
      ? "reverse"
      : "normal"
  return {
    active: opts.enabled !== false,
    direction,
    iteration: opts.once ? "1" : "infinite",
  }
}
