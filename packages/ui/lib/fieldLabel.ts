// Label **dans** le champ (`label-placement="inside"`) : il doit s'aligner sur le début du
// **contenu** (après une icône, un slot `#prepend`, un drapeau…), jamais sur le bord du
// contrôle — sinon il se superpose à l'icône quand il est centré.
//
// Le calcul est **pur** (`labelInsetFromRects`, testé hors navigateur) ; le composable se
// contente de mesurer le DOM et de tenir la valeur à jour.

import { onBeforeUnmount, onMounted, ref, watch } from "vue"
import type { Ref } from "vue"

/** Retrait minimal (padding du contrôle) quand rien ne précède le contenu */
export const LABEL_INSET_DEFAULT = 12

/**
 * Premier élément « valeur » du contrôle : natif, affichage de select/date, premier chip,
 * libellé du country picker… (dans l'ordre du DOM, donc après `#prepend` / icône / drapeau).
 */
export const LABEL_CONTENT_SELECTOR =
  ".q-field__native, .q-select__display, .q-select__chip, .q-input-tag__chip, .q-country-picker__label"

/**
 * Retrait du label depuis le bord gauche du contrôle (px) : position du début du contenu,
 * **bordure gauche exclue** (le label est absolu dans la boîte de padding du contrôle).
 * Jamais moins que `min` — un contenu collé ne doit pas coller le label.
 */
export const labelInsetFromRects = (
  contentLeft: number,
  controlLeft: number,
  borderLeft = 0,
  min = LABEL_INSET_DEFAULT,
): number => Math.max(min, Math.round(contentLeft - controlLeft - borderLeft))

/**
 * Style du label `inside` : décalage mesuré à gauche + largeur bornée.
 *
 * ⚠️ Le label doit **épouser son texte** (shrink-to-fit, pas de `right`) : c'est son fond qui
 * crée l'encoche en masquant la bordure — étiré sur toute la largeur, il effacerait la
 * bordure supérieure du champ entier.
 */
export const labelStyle = (inset: number): Record<string, string> => ({
  left: `${inset}px`,
  maxWidth: `calc(100% - ${Math.max(0, Math.round(inset)) + 12}px)`,
})

export interface LabelInsetOptions {
  /** Dépendances de mise en page à réévaluer (props d'icône, densité, placement…) */
  deps?: () => unknown
}

/**
 * Mesure le décalage à gauche du **premier contenu** du contrôle et le tient à jour
 * (montage, redimensionnement, changement de props). À appliquer en `left` sur
 * `.q-field__label` quand le label est `inside` :
 *
 * ```vue
 * <div ref="controlEl" class="q-field__control">
 *   <label class="q-field__label" :style="{ left: `${labelInset}px` }">{{ label }}</label>
 * ```
 *
 * SSR : aucune mesure (la valeur reste au défaut, le CSS s'applique).
 */
export function useLabelInset(
  control: Ref<HTMLElement | null>,
  options: LabelInsetOptions = {},
): Ref<number> {
  const inset = ref(LABEL_INSET_DEFAULT)
  let observer: ResizeObserver | undefined

  const measure = () => {
    const el = control.value
    if (!el || typeof el.getBoundingClientRect !== "function") return
    const content = el.querySelector<HTMLElement>(LABEL_CONTENT_SELECTOR)
    if (!content) return
    const controlRect = el.getBoundingClientRect()
    const contentRect = content.getBoundingClientRect()
    // Contrôle ou contenu non rendu (display:none, avant hydratation…) : on garde la valeur
    if (!controlRect.width || !contentRect.width) return
    inset.value = labelInsetFromRects(contentRect.left, controlRect.left, el.clientLeft)
  }

  onMounted(() => {
    measure()
    if (typeof ResizeObserver !== "undefined" && control.value) {
      observer = new ResizeObserver(() => measure())
      observer.observe(control.value)
    }
  })

  watch(options.deps ?? (() => null), () => measure(), { flush: "post" })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = undefined
  })

  return inset
}
