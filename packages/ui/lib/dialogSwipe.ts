// dialogSwipe — geste de fermeture par glissement d'un QDialog (`swipeable`).
// Pur (aucun DOM) → testable hors navigateur, comme `lib/bottomSheet.ts`.
//
// Le sens de fermeture suit la `position` du dialog : on pousse le panneau vers le bord
// dont il sort (bas pour `bottom` / `standard`, haut pour `top`, gauche pour `left`,
// droite pour `right`).

export type DialogSwipeAxis = "x" | "y"
export type DialogSwipeDirection = "down" | "up" | "left" | "right"

export interface DialogSwipeSpec {
  /** Axe du geste (y = vertical, x = horizontal) */
  axis: DialogSwipeAxis
  /** Signe du déplacement qui ferme : +1 = bas / droite, -1 = haut / gauche */
  sign: 1 | -1
  /** Sens de fermeture */
  direction: DialogSwipeDirection
}

/** Sens de fermeture d'un dialog selon sa `position` (défaut : vers le bas). */
export function dialogSwipeSpec(position?: string): DialogSwipeSpec {
  switch (position) {
    case "top":
      return { axis: "y", sign: -1, direction: "up" }
    case "left":
      return { axis: "x", sign: -1, direction: "left" }
    case "right":
      return { axis: "x", sign: 1, direction: "right" }
    case "bottom":
    case "standard":
    default:
      return { axis: "y", sign: 1, direction: "down" }
  }
}

/**
 * Déplacement (px ≥ 0) dans le sens de fermeture. Un geste dans l'autre sens ne fait
 * pas bouger le panneau (0) ; une valeur non numérique → 0.
 */
export function dialogSwipeOffset(spec: DialogSwipeSpec, dx: number, dy: number): number {
  const raw = (spec.axis === "y" ? dy : dx) * spec.sign
  if (!Number.isFinite(raw)) return 0
  return Math.max(0, raw)
}

/** Transformation CSS du panneau pour un déplacement `offset` (px ≥ 0) dans le sens de fermeture. */
export function dialogSwipeTransform(spec: DialogSwipeSpec, offset: number): string {
  const value = Number.isFinite(offset) ? Math.max(0, offset) * spec.sign : 0
  return spec.axis === "y" ? `translateY(${value}px)` : `translateX(${value}px)`
}

/** Le geste est-il assez long pour fermer ? (`threshold` en px) */
export function dialogSwipeCloses(offset: number, threshold: number): boolean {
  return Number.isFinite(offset) && offset > threshold
}
