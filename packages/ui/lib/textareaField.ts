// QSpreadsheet — colonne `type: "textarea"` (notes multi-lignes).
//
// Deux calculs **purs** (testés hors navigateur) utilisés par le SFC :
//   - `textareaRows`  → hauteur de l'éditeur en lignes (valeur configurée, mais jamais
//     moins que le contenu ni plus que le plafond) ;
//   - `textareaStats` → compteurs du dialogue de lecture (lignes / caractères).

/** Lignes visibles minimum de l'éditeur */
export const TEXTAREA_MIN_ROWS = 2
/** Lignes visibles maximum — au-delà, l'éditeur défile */
export const TEXTAREA_MAX_ROWS = 12
/** Lignes visibles par défaut (sans `column.textarea.rows`) */
export const TEXTAREA_DEFAULT_ROWS = 3

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/**
 * Hauteur de l'éditeur, en lignes : `column.textarea.rows` (défaut 3), agrandie pour
 * montrer tout le contenu (`Shift+Entrée` ajoute des lignes), puis bornée à
 * `[TEXTAREA_MIN_ROWS, TEXTAREA_MAX_ROWS]`. Une valeur non finie / ≤ 0 est ignorée.
 */
export const textareaRows = (configured?: number, text: unknown = ""): number => {
  // CRLF compris (collage Windows / imports) : un seul saut de ligne, pas deux.
  const lines = String(text ?? "").split(/\r?\n/).length
  const base =
    typeof configured === "number" && Number.isFinite(configured) && configured > 0
      ? Math.round(configured)
      : TEXTAREA_DEFAULT_ROWS
  return clamp(Math.max(base, lines), TEXTAREA_MIN_ROWS, TEXTAREA_MAX_ROWS)
}

/**
 * Statistiques affichées dans le dialogue de lecture.
 * `chars` compte les **points de code** (un emoji = 1), pas les unités UTF-16.
 */
export const textareaStats = (text: unknown): { lines: number; chars: number } => {
  // CRLF (collage Windows) normalisé : `\r\n` compte pour **un** caractère, pas deux.
  const s = String(text ?? "").replace(/\r\n?/g, "\n")
  return { lines: s === "" ? 0 : s.split("\n").length, chars: [...s].length }
}
