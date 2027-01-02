<script lang="ts">
// QBtnDropdown — dropdown Quasar : <q-btn-dropdown label="…" :items="…" @select="…" />.
// Le déclencheur est un QBtn (+ flèche caret) ; le menu liste les `items`, chacun
// avec une icône GAUCHE (`leftIcon`) et une icône DROITE (`rightIcon`).
// Implémentation : réutilise le moteur de QBtnActions (panneau téléporté fixed,
// clavier, séparateurs, clic extérieur) — zéro duplication.

export interface DropdownItem {
  /** Libellé affiché (absent pour une entrée « séparateur seul ») */
  label?: string
  /** Valeur émise par @select ; si absente, l'item lui-même est émis */
  value?: any
  /** Icône Iconify à GAUCHE du label (ex. "lucide:settings") */
  leftIcon?: string
  /** Icône Iconify à DROITE du label (ex. "lucide:chevron-right" pour un sous-menu) */
  rightIcon?: string
  /** Couleur du texte/icône (token — ex. "negative" — ou hex) */
  color?: string
  /** Sous-texte descriptif sous le label */
  description?: string
  /** Ligne de séparation affichée au-dessus de l'item */
  separator?: boolean
  /** Item désactivé */
  disable?: boolean
  /** Rappel local au clic (en plus de l'événement @select) */
  onClick?: (item: DropdownItem) => void
}
</script>

<script setup lang="ts">
import { computed } from "vue"
import type { StyleValue } from "vue"
import QBtnActions, { type DropdownPosition } from "./QBtnActions.vue"
import { useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"

interface Props {
  /** Items du menu (icône gauche + icône droite par item) */
  items?: DropdownItem[]
  /** Libellé du bouton déclencheur (sinon icône seule) */
  label?: string
  /** Icône Iconify du déclencheur (défaut "lucide:ellipsis" si pas de label) */
  icon?: string
  /** Masque la flèche déroulante */
  noCaret?: boolean
  /** Icône de la flèche déroulante */
  dropdownIcon?: string
  /** Alignement du menu sous le bouton : "left" = bottom-start, "right" = bottom-end (alias de `position`) */
  align?: "left" | "right"
  /**
   * Placement du panneau autour du déclencheur — ex. "bottom-end" (défaut),
   * "top-start", "right", "left-end"… Prioritaire sur `align`.
   */
  position?: DropdownPosition
  /** Distance entre le panneau et le déclencheur, en px (défaut : 4) */
  offset?: number
  /**
   * Bascule **automatique** de l'autre côté du déclencheur quand le panneau ne tient pas
   * dans la fenêtre (défaut : true) — le menu s'ouvre au-dessus si la place manque en bas,
   * et sa hauteur est bornée à l'espace visible (liste scrollable). `false` respecte
   * strictement `position`.
   */
  flip?: boolean
  /** Largeur minimale du menu (ex. "220px") — sert aussi de plancher quand `fit` est actif */
  menuWidth?: string
  /**
   * Le panneau fait AU MOINS la largeur du déclencheur (défaut : true).
   * Sémantique Quasar `QMenu.fit` : c'est un plancher, pas une largeur exacte —
   * un item plus large (libellé long) élargit encore le panneau.
   */
  fit?: boolean
  /** Classes attribuées au panneau du menu (téléporté dans `<body>`) */
  contentClass?: string
  /**
   * Style(s) attribués au panneau du menu — string, objet ou tableau (comme la
   * prop `style` de Vue). PRIORITAIRE sur le style calculé (placement, min-width).
   */
  contentStyle?: StyleValue
  // — API déclencheur (transmise à QBtn) —
  color?: string
  textColor?: string
  size?: string
  radius?: RadiusProp
  flat?: boolean
  outline?: boolean
  unelevated?: boolean
  dense?: boolean
  round?: boolean
  square?: boolean
  noCaps?: boolean
  /** Pleine largeur : la racine `.q-btn-actions` s'étend sur 100 % (le déclencheur suit) */
  stretch?: boolean
  loading?: boolean
  disable?: boolean
  dark?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  align: "right",
  offset: 4,
  menuWidth: "220px",
  // ⚠️ Sans default, Vue caste un prop booléen absent en `false` : `flip` était donc
  // toujours désactivé (le menu restait en bas même sans place et se retrouvait borné à
  // quelques pixels). QBtnActions documente « défaut true » — QBtnDropdown doit suivre.
  flip: true,
})

const emit = defineEmits<{
  /** Item sélectionné — payload : `value` de l'item (ou l'item si pas de value) */
  select: [value: any]
}>()

// leftIcon/rightIcon → icon/iconRight du moteur QBtnActions
const mappedActions = computed(() =>
  (props.items ?? []).map((item) => ({
    label: item.label,
    value: item.value,
    icon: item.leftIcon,
    iconRight: item.rightIcon,
    color: item.color,
    description: item.description,
    separator: item.separator,
    disable: item.disable,
    onClick: item.onClick ? () => item.onClick!(item) : undefined,
  })),
)

const onSelectAction = (value: any) => emit("select", value)

// radius : prop explicite > composantProps.QBtnDropdown > composantProps.default.
// On transmet la valeur **résolue** (et non la prop brute) pour que
// `componentProps.QBtnDropdown.radius` ne soit pas ignoré au profit de celui du
// moteur QBtnActions.
const effectiveRadius = useRadius("QBtnDropdown", () => props.radius)
</script>

<template>
  <QBtnActions
    :actions="mappedActions"
    :label="label"
    :icon="icon"
    :no-caret="noCaret"
    :dropdown-icon="dropdownIcon"
    :align="align"
    :position="position"
    :offset="offset"
    :flip="flip"
    :menu-width="menuWidth"
    :fit="fit"
    :content-class="contentClass"
    :content-style="contentStyle"
    :color="color"
    :text-color="textColor"
    :size="size"
    :radius="effectiveRadius"
    :flat="flat"
    :outline="outline"
    :unelevated="unelevated"
    :dense="dense"
    :round="round"
    :square="square"
    :no-caps="noCaps"
    :stretch="stretch"
    :loading="loading"
    :disable="disable"
    :dark="dark"
    @select-action="onSelectAction"
  />
</template>
