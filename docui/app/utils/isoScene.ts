// Scène isométrique de la landing — géométrie pure (aucun DOM, aucun WebGL) :
// hauteurs de l'îlot, accent par hauteur, grille du sol. Testable sous Bun ;
// le composant `LandingIso.vue` ne fait qu'habiller ces valeurs avec three.js.

export const ISO_COLS = 9
export const ISO_ROWS = 9
/** Écart entre deux colonnes (un cube fait 1 d'arête → un fin jour entre eux) */
export const ISO_SPACING = 1.16
/** Pas de quantification des hauteurs : l'îlot « monte par blocs » */
export const ISO_STEP = 0.25
/** Hauteur maximale atteignable (borne de l'accent) */
export const ISO_MAX_HEIGHT = 5

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** Coordonnée X monde du centre de la colonne i (0 = centre) */
export const isoX = (i: number, cols = ISO_COLS, spacing = ISO_SPACING) =>
  (i - (cols - 1) / 2) * spacing

/** Coordonnée Z monde du centre de la colonne j (0 = centre) */
export const isoZ = (j: number, rows = ISO_ROWS, spacing = ISO_SPACING) =>
  (j - (rows - 1) / 2) * spacing

/**
 * Hauteur de la colonne (i, j) à l'instant `t` (secondes) :
 * un îlot (retombée radiale vers les bords) + une houle croisée, quantifiée au
 * pas `ISO_STEP` — l'ensemble monte et descend par « marches ».
 */
export function isoHeight(
  i: number,
  j: number,
  t: number,
  cols = ISO_COLS,
  rows = ISO_ROWS,
): number {
  const cx = (cols - 1) / 2
  const cz = (rows - 1) / 2
  const dx = cx > 0 ? (i - cx) / cx : 0
  const dz = cz > 0 ? (j - cz) / cz : 0
  const r = Math.hypot(dx, dz)
  const falloff = Math.max(0.1, 1 - r * 0.9)
  const wave = Math.sin(i * 0.78 + t * 0.62) * Math.cos(j * 0.78 - t * 0.5)
  const raw = (1.25 + wave * 0.95) * falloff * 2.35
  const stepped = Math.round(raw / ISO_STEP) * ISO_STEP
  return Math.min(ISO_MAX_HEIGHT, Math.max(ISO_STEP, stepped))
}

/** Intensité d'accent (0 → 1) d'une colonne : 0 en bas, 1 au sommet de l'îlot */
export function isoAccentMix(height: number, max = ISO_MAX_HEIGHT): number {
  const floor = 1.4
  return clamp01((height - floor) / Math.max(0.0001, max - floor))
}

/**
 * Segments (paires de points xyz) de la grille posée au sol, passant par les
 * centres des colonnes. Un seul LineSegments → une seule couleur pour toute la grille.
 */
export function isoGridSegments(
  cols = ISO_COLS,
  rows = ISO_ROWS,
  spacing = ISO_SPACING,
): number[] {
  const x0 = isoX(0, cols, spacing)
  const xN = isoX(cols - 1, cols, spacing)
  const z0 = isoZ(0, rows, spacing)
  const zN = isoZ(rows - 1, rows, spacing)
  const out: number[] = []

  for (let i = 0; i < cols; i++) {
    const x = isoX(i, cols, spacing)
    out.push(x, 0, z0, x, 0, zN)
  }
  for (let j = 0; j < rows; j++) {
    const z = isoZ(j, rows, spacing)
    out.push(x0, 0, z, xN, 0, z)
  }
  return out
}
