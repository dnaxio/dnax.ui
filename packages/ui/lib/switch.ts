// switch — métrique de QSwitch (piste / pouce), pure et testable : aucun DOM, aucun
// rendu. Le composant pose ces valeurs en variables CSS (`--q-switch-*`) ; le CSS garde
// les mêmes valeurs en fallback (taille `md`) pour un rendu sans JS.

/** Tailles d'interrupteur : `md` est la référence, `sm` / `lg` l'encadrent. */
export type SwitchSize = "sm" | "md" | "lg"

/** Dimensions de la piste (px) par taille. */
export const SWITCH_SIZES: Record<SwitchSize, { width: number; height: number }> = {
  sm: { width: 30, height: 18 },
  md: { width: 38, height: 22 },
  lg: { width: 48, height: 28 },
}

/** Facteur appliqué par `dense` (compact) — prioritaire sur `size`. */
export const SWITCH_DENSE_SCALE = 0.84

export const isSwitchSize = (value: unknown): value is SwitchSize =>
  value === "sm" || value === "md" || value === "lg"

export interface SwitchMetrics {
  /** Largeur de la piste */
  width: number
  /** Hauteur de la piste */
  height: number
  /** Marge interne entre la piste et le pouce (aussi l'épaisseur du bord) */
  pad: number
  /** Diamètre du pouce */
  thumb: number
  /** Course du pouce de l'état éteint à l'état allumé */
  travel: number
}

/**
 * Métrique d'un interrupteur : `size` (sm | md | lg, défaut md — une valeur inconnue
 * retombe sur `md`) et `dense` (compact : 84 % de la taille).
 *
 * Le pouce occupe la hauteur de la piste moins deux marges ; sa course est donc
 * exactement `width - height` — la valeur posée en `--q-switch-travel`.
 */
export function switchMetrics(size?: string | null, dense = false): SwitchMetrics {
  const base = SWITCH_SIZES[isSwitchSize(size) ? size : "md"]
  const scale = dense ? SWITCH_DENSE_SCALE : 1
  const width = Math.round(base.width * scale)
  const height = Math.round(base.height * scale)
  const pad = Math.max(2, Math.round(height * 0.11))
  const thumb = height - pad * 2
  return { width, height, pad, thumb, travel: width - height }
}
