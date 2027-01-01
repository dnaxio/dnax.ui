<script lang="ts">
// QSelect — options spécifiques par mode d'ouverture.
// sheetOptions / modalOptions / inlineOptions : style, classes, hauteur, arrondi, placeholder de recherche.

/**
 * Placement du popup `inline` (même vocabulaire que `DropdownPosition` de QBtnActions) :
 *
 * - `"auto"` — suit la place disponible : sous le champ, bascule au-dessus s'il n'y
 *   a pas la place. Le popup fait la largeur du champ.
 * - `"top"` / `"bottom"` — force le côté (pas de bascule). Le popup fait la largeur
 *   du champ.
 * - suffixe `"-start"` / `"-end"` — ancre le popup sur le bord GAUCHE / DROIT du
 *   champ ; il prend alors sa largeur naturelle (ou `inline-options.width`), donc il
 *   peut être plus étroit ou plus large que le champ.
 *
 * Les placements latéraux de `DropdownPosition` (`left`, `right`) ne sont pas repris :
 * un popup de sélection s'ouvre toujours au-dessus ou au-dessous de son champ.
 */
export type SelectPopupPosition =
  | "auto"
  | "bottom" | "bottom-start" | "bottom-end"
  | "top" | "top-start" | "top-end"

export interface QSelectModeOptions {
  /** Largeur du panneau/popup (remplace width) */
  width?: string
  /** Style appliqué au panneau (sheet/modal) ou au popup (inline) */
  style?: Record<string, string>
  /** Classes ajoutées au panneau/popup */
  class?: string
  /** Hauteur de la liste scrollable (remplace height) */
  height?: string
  /** Écart champ ↔ popup (mode inline) — remplace la prop `offset` */
  offset?: number
  /** Placement du popup (mode inline) — remplace la prop `position` */
  position?: SelectPopupPosition
  /** Arrondi du panneau (remplace rounded) */
  rounded?: boolean | string | { tl?: string | number; tr?: string | number; br?: string | number; bl?: string | number }
  /** Placeholder du champ de recherche pour ce mode */
  searchPlaceholder?: string
}

export interface UseSearchOptions {
  /** Clés à chercher sur les options (ex. ["name", "email"]) — défaut : optionLabel/optionValue */
  keys?: string[]
  /** Seuil fuse.js : 0 = exact, 1 = tout (défaut 0.4) */
  threshold?: number
}
</script>

<script setup lang="ts">
// QSelect — API Quasar : <q-select v-model="val" :options="opts" option-value="id" option-label="name" multiple use-input use-search @filter />
// Sélection unique ou multiple, recherche client (simple ou floue fuse.js, serveur via @filter), chips, emit-value.
// Modes : inline (dropdown) | modal (centré) | sheet (bottom sheet) | dialog (plein écran) — options par mode via sheetOptions/modalOptions/inlineOptions.
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { Icon } from "@iconify/vue"
import { icons } from "../lib/icons"
import { cn } from "../lib/utils"
import { labelStyle, useLabelInset } from "../lib/fieldLabel"
import { radiusStyle, radiusValue, useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"
import { useOverlayBack } from "../lib/overlayBack"
import { createSearcher } from "../lib/search"
import { optionsOf, selectionOf, shouldClearSearchOnClose } from "../lib/select"

interface Props {
  /** Valeur sélectionnée : option, valeur (emit-value), ou tableau (multiple) */
  modelValue?: any
  /** Options candidates ({ label, value, … } par défaut) */
  options?: any[]
  /** Propriété ou fonction donnant la valeur d'une option (défaut "value") */
  optionValue?: string | ((opt: any) => any)
  /** Propriété ou fonction donnant le label (défaut "label") */
  optionLabel?: string | ((opt: any) => any)
  /** Sélection multiple */
  multiple?: boolean
  /** Input de recherche dans le champ (filtre client, ou serveur avec @filter) */
  useInput?: boolean
  /** Texte saisi (v-model:input-value) */
  inputValue?: string
  /** Affiche les sélections comme chips (multiple) */
  useChips?: boolean
  /** v-model = option-value au lieu de l'objet option */
  emitValue?: boolean
  /** Masque les options déjà sélectionnées dans le dropdown */
  hideSelected?: boolean
  /** Nombre max de sélections (multiple) */
  maxValues?: number
  /** Affichage custom de la sélection (string ou fonction) */
  displayValue?: string | ((opt: any) => any)
  label?: string
  /**
   * Placement du label : `"outside"` (défaut, au-dessus du champ) ou `"inside"` (label
   * flottant dans le contrôle — sur la bordure en `outlined`, en haut du fond en `filled`).
   */
  labelPlacement?: "outside" | "inside"
  /** Label **toujours remonté** (parité Quasar) — n'a d'effet qu'avec `label-placement="inside"` */
  stackLabel?: boolean
  hint?: string
  error?: boolean
  errorMessage?: string
  placeholder?: string
  outlined?: boolean
  filled?: boolean
  borderless?: boolean
  /** Rayon des coins du champ : true = pilule, ou échelle xs|sm|md|lg (none = carré) */
  fieldRadius?: RadiusProp
  dense?: boolean
  clearable?: boolean
  disable?: boolean
  readonly?: boolean
  loading?: boolean
  noOptionsLabel?: string
  /** Icône Iconify de la flèche (défaut : lucide:chevron-down) */
  dropdownIcon?: string
  /** Icône Iconify à gauche (remplacée par le slot #prepend s'il est fourni) */
  iconLeft?: string
  /** Recherche floue fuse.js : true (défauts) ou { keys, threshold } — champ de recherche séparé affiché avant la liste */
  useSearch?: boolean | UseSearchOptions
  /** Placeholder du champ de recherche (useSearch) */
  searchPlaceholder?: string
  /**
   * Efface la recherche saisie à la **fermeture sans sélection** (clic extérieur, backdrop,
   * Échap, ×). **Désactivé par défaut** : la recherche est conservée et réaffichée à la
   * réouverture. Même activé, elle n'est effacée qu'en l'absence de valeur sélectionnée.
   */
  clearSearchOnClose?: boolean
  /** Mode d'ouverture : inline (dropdown) | modal (centré) | sheet (bottom sheet) | dialog (plein écran) */
  mode?: "inline" | "modal" | "sheet" | "dialog"
  /** Largeur du panneau (modal/sheet) : "300px", "80%"… (par défaut : modal 480px / 90% si écran < 768px, sheet 640px) */
  width?: string
  /** Hauteur de la liste scrollable dans les modes panneau (sheet/modal/dialog) : "400px", "50vh"… */
  height?: string
  /** Arrondi du panneau : true (défaut du mode) | false (carré) | valeur CSS | objet { tl, tr, br, bl } */
  rounded?: boolean | string | { tl?: string | number; tr?: string | number; br?: string | number; bl?: string | number }
  /**
   * Écart entre le champ et le popup inline, en px (défaut : 8).
   * Réduit automatiquement (jusqu'à 0) si la place manque sous/au-dessus du champ.
   * Surchargeable par mode : `inline-options="{ offset: 8 }"`.
   */
  offset?: number
  /**
   * Placement du popup inline — voir `SelectPopupPosition`. Défaut : `"auto"`
   * (bascule automatique selon la place disponible).
   * Surchargeable par mode : `inline-options="{ position: 'top' }"`.
   */
  position?: SelectPopupPosition
  /** Options spécifiques au mode sheet (style, class, height, rounded, width, searchPlaceholder) */
  sheetOptions?: QSelectModeOptions
  /** Options spécifiques au mode modal */
  modalOptions?: QSelectModeOptions
  /** Options spécifiques au mode inline (popup) */
  inlineOptions?: QSelectModeOptions
}

const props = withDefaults(defineProps<Props>(), {
  options: () => [],
  optionValue: "value",
  optionLabel: "label",
  multiple: false,
  useInput: false,
  useChips: false,
  emitValue: false,
  hideSelected: false,
  maxValues: 0,
  labelPlacement: "outside",
  stackLabel: false,
  error: false,
  outlined: false,
  filled: false,
  borderless: false,
  dense: false,
  clearable: false,
  disable: false,
  readonly: false,
  loading: false,
  noOptionsLabel: "No options to display",
  mode: "inline",
  offset: 8,
  position: "auto",
  // Comportement de "reset" de la recherche à la fermeture : **désactivé par défaut**
  clearSearchOnClose: false,
})

const emit = defineEmits<{
  "update:modelValue": [value: any]
  "update:inputValue": [value: string]
  filter: [value: string, update: (fn: () => void) => void]
  focus: [event: FocusEvent]
  blur: [event: FocusEvent]
  clear: []
}>()

defineSlots<{
  default?: (props: Record<string, any>) => any // option : { opt, index, selected }
  option?: (props: Record<string, any>) => any // { opt, index, selected }
  noOption?: () => any
  prepend?: () => any
  append?: () => any
  error?: () => any
  hint?: () => any
}>()

// Multi-racines (le champ + les <Teleport> du popup et du panneau) : Vue ne peut pas
// hériter les attributs tout seul (avertissement « fragment or text or teleport root
// nodes »). Ils sont posés explicitement sur le champ (racine principale).
defineOptions({ inheritAttrs: false })

const instance = getCurrentInstance()
const hasFilter = computed(() => !!instance?.vnode.props?.onFilter)

const rootEl = ref<HTMLElement | null>(null)
const popupRef = ref<HTMLElement | null>(null)
const sheetRef = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const focused = ref(false)
const open = ref(false)
const query = ref(props.inputValue ?? "")
const activeIndex = ref(0)

// « Retour » navigateur → ferme le panneau (modal/sheet/dialog) au lieu de naviguer
const panelOpen = computed(() => props.mode !== "inline" && open.value)
useOverlayBack(panelOpen, () => closePopup(), "QSelect")

// — Options du mode courant (sheet/modal/inline) —
const modeOptions = computed<QSelectModeOptions | undefined>(() => {
  if (props.mode === "sheet") return props.sheetOptions
  if (props.mode === "modal") return props.modalOptions
  if (props.mode === "inline") return props.inlineOptions
  return undefined
})

// — Popup inline : direction, écart et hauteur max calculés selon l'espace visible —
// Ouvre vers le bas ; s'il n'y a pas la place (POPUP_MIN_SPACE) et qu'au-dessus il y
// a davantage de place, il bascule au-dessus du champ. L'écart avec le champ
// (`offset`, 8px par défaut) se réduit quand la place manque (jusqu'à 0) et la
// hauteur max est bornée à l'espace disponible : le popup ne dépasse jamais le bord
// de la fenêtre.
/** Espace vertical visé pour la liste : en dessous, on cherche de la place ailleurs */
const POPUP_MIN_SPACE = 96
/** Plafond historique de la liste scrollable */
const POPUP_MAX_HEIGHT = 240
/** Marge conservée avec les bords de la fenêtre */
const VIEWPORT_MARGIN = 8

const popupDirection = ref<"down" | "up">("down")
const popupMaxHeight = ref(POPUP_MAX_HEIGHT)
/** Coordonnées **fenêtre** : le popup est téléporté dans <body> (`position: fixed`) — null avant mesure */
const popupTop = ref<number | null>(null)
const popupBottom = ref<number | null>(null)
/** Rect du champ (coordonnées fenêtre) : ancre horizontale du popup */
const popupAnchor = ref<{ left: number; right: number; width: number } | null>(null)

/** Écart champ ↔ popup : `inline-options.offset` prioritaire sur la prop `offset` */
const popupOffset = computed(() => modeOptions.value?.offset ?? props.offset)

/** Placement demandé : `inline-options.position` prioritaire sur la prop `position` */
const popupPlacement = computed<SelectPopupPosition>(
  () => modeOptions.value?.position ?? props.position,
)

const positionPopup = () => {
  const el = rootEl.value
  if (!el || typeof window === "undefined") return
  const rect = el.getBoundingClientRect()

  // Ancre = bas du CHAMP, pas bas de la racine : `.q-field__bottom` réserve
  // ~24px (min-height 20px + padding-top 4px) même quand il est vide, ce qui
  // éloignait le popup du champ. Quand un hint / une erreur est affiché, on
  // garde le bas de la racine pour ne pas recouvrir le texte.
  const control = el.querySelector<HTMLElement>(".q-field__control")
  const hasBottomText = !!el.querySelector(".q-field__hint, .q-field__error")
  const anchor = (!hasBottomText && control ? control : el).getBoundingClientRect()

  const below = window.innerHeight - anchor.bottom - VIEWPORT_MARGIN
  const above = anchor.top - VIEWPORT_MARGIN

  // `auto` : sous le champ, bascule au-dessus s'il n'y a pas la place (et qu'il y en
  // a plus au-dessus). `top` / `bottom` forcent le côté, sans bascule.
  const placement = popupPlacement.value
  const down =
    placement === "auto"
      ? below >= POPUP_MIN_SPACE || below >= above
      : !placement.startsWith("top")
  const available = Math.max(down ? below : above, 0)

  // Écart réduit quand la place manque, pour laisser le maximum à la liste
  const gap = Math.max(0, Math.min(popupOffset.value, available - POPUP_MIN_SPACE))

  popupDirection.value = down ? "down" : "up"
  popupMaxHeight.value = Math.max(0, Math.min(POPUP_MAX_HEIGHT, available - gap))
  // Tout en coordonnées fenêtre : le popup est `fixed` dans <body>, il n'est donc
  // plus positionné par rapport à la racine du composant. Horizontalement on garde la
  // boîte du CHAMP (c'était `left: 0; right: 0` sur la racine), verticalement l'ancre.
  popupAnchor.value = { left: rect.left, right: rect.right, width: rect.width }
  popupTop.value = Math.round(anchor.bottom + gap)
  popupBottom.value = Math.round(window.innerHeight - anchor.top + gap)
}

const popupStyle = computed<Record<string, string>>(() => {
  const up = popupDirection.value === "up"
  const anchor = popupAnchor.value
  const style: Record<string, string> = {
    maxHeight: `${Math.round(popupMaxHeight.value)}px`,
    // Arrondi : l'échelle de radius du composant (composantProps / prop), sinon la
    // variable globale. Le popup est TÉLÉPORTÉ dans <body> : il n'hérite plus de
    // `--q-radius` posé sur le champ, d'où la valeur matérialisée ici.
    borderRadius: radiusValue(effectiveFieldRadius.value) ?? "var(--q-radius, 4px)",
  }

  // Vertical : sous le champ, ou au-dessus (bascule / placement forcé)
  if (up) {
    style.bottom = popupBottom.value === null ? "0px" : `${popupBottom.value}px`
    style.top = "auto"
  } else {
    style.top = popupTop.value === null ? "0px" : `${popupTop.value}px`
    style.bottom = "auto"
  }

  // Ancre horizontale : par défaut le popup couvre la largeur du champ. Les suffixes
  // `-start` / `-end` (ou un `inline-options.width` explicite) l'ancrent sur un bord —
  // l'effet est visible dès que le popup n'a pas la largeur du champ.
  const placement = popupPlacement.value
  const width = modeOptions.value?.width
  const anchored = placement !== "auto" && placement.includes("-")
  const left = anchor?.left ?? 0
  const right =
    anchor && typeof window !== "undefined" ? window.innerWidth - anchor.right : 0

  if (anchored || width) {
    const alignEnd = placement.endsWith("-end")
    style.left = alignEnd ? "auto" : `${left}px`
    style.right = alignEnd ? `${right}px` : "auto"
    style.width = width ?? "auto"
  } else {
    style.left = `${left}px`
    style.right = "auto"
    style.width = anchor ? `${anchor.width}px` : "auto"
  }

  return style
})

// Le champ peut bouger (scroll) ou la fenêtre changer de taille : on recalcule
const onPopupViewportChange = () => {
  if (open.value && props.mode === "inline") positionPopup()
}

// Un changement de `position` / `offset` (prop ou options de mode) pendant que le
// popup est ouvert doit le replacer tout de suite (ex. sélecteur de placement).
watch([popupPlacement, popupOffset], onPopupViewportChange)

// — Options normalisées : les primitives (string/number) deviennent { value, label } —
const isObjectOption = (o: any): boolean => o !== null && typeof o === "object"

const normalizedOptions = computed<any[]>(() =>
  // `options` peut arriver `false` (v-if/&&, config non chargée) : sans garde,
  // `props.options.map` jetait et l'option par défaut ne s'affichait plus.
  optionsOf(props.options).map((o) => {
    if (isObjectOption(o)) return o
    // Objet normalisé : garde la valeur d'origine (non-énumérable → invisible
    // pour l'affichage, la recherche fuse et les clés de rendu)
    const norm: any = { value: o, label: String(o) }
    Object.defineProperty(norm, "__raw", { value: o, enumerable: false })
    return norm
  }),
)

// — Valeurs des options —
const getOptionValue = (opt: any): any => {
  if (!isObjectOption(opt)) return opt
  return typeof props.optionValue === "function" ? props.optionValue(opt) : opt?.[props.optionValue]
}

const getOptionLabel = (opt: any): string => {
  if (!isObjectOption(opt)) return opt === undefined || opt === null ? "" : String(opt)
  const v = typeof props.optionLabel === "function" ? props.optionLabel(opt) : opt?.[props.optionLabel]
  return v === undefined || v === null ? "" : String(v)
}

// — Sélection (dérivée du modèle) —
const selectedOptions = computed<any[]>(() => {
  // En `multiple`, un modèle scalaire (ex. `false`) ne doit PAS faire jeter `list.map`
  // (tout le popup cessait de se rendre) : `selectionOf` le traite comme vide.
  const list = selectionOf(props.modelValue, props.multiple)
  return list
    .map((v) => {
      if (props.emitValue) return normalizedOptions.value.find((o) => getOptionValue(o) === v)
      return v
    })
    .filter((o) => o !== undefined)
})

const isSelected = (opt: any) =>
  selectedOptions.value.some((o) => getOptionValue(o) === getOptionValue(opt))

const select = (opt: any) => {
  if (props.disable || props.readonly) return
  // Primitives normalisées : émettre la valeur d'origine (ex. "red"), pas l'objet
  const value = props.emitValue ? getOptionValue(opt) : (opt?.__raw !== undefined ? opt.__raw : opt)

  if (props.multiple) {
    if (isSelected(opt)) {
      const next = selectedOptions.value.filter((o) => getOptionValue(o) !== getOptionValue(opt))
      emit("update:modelValue", props.emitValue ? next.map(getOptionValue) : next)
    }
    else if (!props.maxValues || selectedOptions.value.length < props.maxValues) {
      const next = [...selectedOptions.value, opt]
      emit("update:modelValue", props.emitValue ? next.map(getOptionValue) : next)
    }
    if (showInput.value) {
      query.value = ""
      emit("update:inputValue", "")
      inputEl.value?.focus()
    }
  }
  else {
    if (!isSelected(opt)) emit("update:modelValue", value)
    closePopup()
    // Après une sélection (simple), on efface la recherche pour laisser place à
    // l'élément choisi : le champ d'affichage reprend le label, plus le filtre.
    if (query.value !== "") {
      query.value = ""
      emit("update:inputValue", "")
    }
  }
}

const remove = (opt: any) => select(opt)

const clear = () => {
  emit("update:modelValue", props.multiple ? [] : undefined)
  emit("update:inputValue", "")
  query.value = ""
  emit("clear")
  inputEl.value?.focus()
}

const hasValue = computed(() =>
  props.multiple
    ? Array.isArray(props.modelValue) && props.modelValue.length > 0
    : props.modelValue !== undefined && props.modelValue !== null,
)

// — Recherche floue (fuse.js) —
// `useSearch` : booléen ou options. ⚠️ sans `default`, Vue caste en `false` une prop
// booléenne absente — `!!` couvre donc les trois cas (absent/false → non, true/objet → oui).
const searchEnabled = computed(() => !!props.useSearch)

/** Input dans le champ (use-input uniquement) ; useSearch affiche un champ séparé dans la liste */
const showInput = computed(() => props.useInput)

// En mode sheet, le champ de recherche est affiché EN BAS de la liste (au-dessus de la barre d'accueil)
const sheetSearchAtBottom = computed(() => props.mode === "sheet" && searchEnabled.value && !props.useInput)
const showSheetSearchTop = computed(() => searchEnabled.value && !props.useInput && props.mode !== "sheet")
const showSheetSearchBottom = sheetSearchAtBottom

const searchKeys = computed<string[]>(() => {
  if (searchEnabled.value && typeof props.useSearch === "object" && props.useSearch.keys?.length) {
    return props.useSearch.keys
  }
  const keys: string[] = []
  if (typeof props.optionLabel === "string") keys.push(props.optionLabel)
  if (typeof props.optionValue === "string" && !keys.includes(props.optionValue)) keys.push(props.optionValue)
  return keys
})

const searcher = computed(() =>
  createSearcher(normalizedOptions.value, {
    keys: searchKeys.value,
    threshold: typeof props.useSearch === "object" ? (props.useSearch.threshold ?? 0.4) : 0.4,
  }),
)

// — Options affichées (recherche floue, filtre simple, ou serveur) —
const displayOptions = computed(() => {
  let list = normalizedOptions.value
  if (!hasFilter.value) {
    if (searchEnabled.value && searchKeys.value.length > 0) {
      list = searcher.value.search(query.value)
    }
    else if (showInput.value) {
      const q = query.value.trim().toLowerCase()
      if (q) list = list.filter((o) => getOptionLabel(o).toLowerCase().includes(q))
    }
  }
  if (props.hideSelected) {
    list = list.filter((o) => !isSelected(o))
  }
  return list
})

// — Affichage —
const selectedText = computed(() =>
  props.multiple
    ? selectedOptions.value.map(getOptionLabel).join(", ")
    : selectedOptions.value[0] ? getOptionLabel(selectedOptions.value[0]) : "",
)

const displayText = computed(() => {
  if (!selectedOptions.value[0]) return ""
  if (props.displayValue !== undefined) {
    return typeof props.displayValue === "function"
      ? props.displayValue(selectedOptions.value[0])
      : props.displayValue
  }
  return selectedText.value
})

const inputDisplay = computed(() => {
  if (query.value !== "") return query.value
  if (props.multiple) return ""
  return selectedOptions.value[0] ? getOptionLabel(selectedOptions.value[0]) : ""
})

// En mode multiple + use-chips, le texte du display est remplacé par les chips ;
// on ne garde le display que pour le placeholder quand la liste est vide.
const showDisplay = computed(
  () => !(props.multiple && props.useChips) || selectedOptions.value.length === 0,
)

const floatActive = computed(
  () =>
    focused.value ||
    open.value ||
    query.value !== "" ||
    selectedOptions.value.length > 0 ||
    props.stackLabel,
)

/** Le label vit dans le contrôle (placement `inside`) — `stack-label` ne change que l'état */
const controlEl = ref<HTMLElement | null>(null)
const labelInside = computed(() => props.labelPlacement === "inside")
const labelInset = useLabelInset(controlEl, { deps: () => [props.iconLeft, props.labelPlacement, props.dense] })

// Le label intérieur sert de placeholder : pas de doublon tant qu'il n'est pas remonté.
const placeholderText = computed(() =>
  labelInside.value && props.label && !floatActive.value ? undefined : props.placeholder,
)

const fieldClasses = computed(() =>
  cn(
    "q-select q-input",
    props.outlined && "q-field--outlined",
    props.filled && "q-field--filled",
    props.borderless && "q-field--borderless",
    labelInside.value && "q-field--label-inside",
    effectiveFieldRadius.value === true && "q-field--rounded",
    props.dense && "q-field--dense",
    props.error && "q-field--error",
    props.disable && "q-field--disabled",
    floatActive.value && "q-field--float",
  ),
)

// radius du champ : prop explicite > composantProps.QSelect > composantProps.default
const effectiveFieldRadius = useRadius("QSelect", () => props.fieldRadius)
const fieldRadiusStyle = computed(() => radiusStyle(effectiveFieldRadius.value))

// — Ouverture / fermeture —
const openPopup = () => {
  if (props.disable || props.readonly) return
  activeIndex.value = 0
  open.value = true
}

const closePopup = () => {
  open.value = false
  // Fermeture sans sélection (clic extérieur, backdrop, Échap, ×) : la recherche est
  // **conservée par défaut** (opt-in via `clearSearchOnClose`) — le filtre ne "disparaît"
  // donc plus tout seul à la réouverture (cf. `shouldClearSearchOnClose`).
  if (shouldClearSearchOnClose(props.clearSearchOnClose, query.value, hasValue.value)) {
    query.value = ""
    emit("update:inputValue", "")
  }
}

const togglePopup = () => (open.value ? closePopup() : openPopup())

const onControlClick = () => {
  if (props.disable || props.readonly) return
  if (showInput.value) {
    inputEl.value?.focus()
    openPopup()
  }
  else {
    togglePopup()
  }
}

const onInput = (e: Event) => {
  const v = (e.target as HTMLInputElement).value
  query.value = v
  emit("update:inputValue", v)
  activeIndex.value = 0
  openPopup()
  if (hasFilter.value) emit("filter", v, (fn) => fn())
}

const onFocus = (e: FocusEvent) => {
  focused.value = true
  emit("focus", e)
}

const onBlur = (e: FocusEvent) => {
  focused.value = false
  closePopup()
  emit("blur", e)
}

// — Clavier —
const move = (dir: number) => {
  if (displayOptions.value.length) {
    activeIndex.value = (activeIndex.value + dir + displayOptions.value.length) % displayOptions.value.length
  }
}

const onKeydown = (e: KeyboardEvent) => {
  if (props.disable) return
  if (!open.value) {
    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault()
      openPopup()
    }
    return
  }
  if (e.key === "ArrowDown") {
    e.preventDefault()
    move(1)
  }
  else if (e.key === "ArrowUp") {
    e.preventDefault()
    move(-1)
  }
  else if (e.key === "Enter") {
    e.preventDefault()
    const opt = displayOptions.value[activeIndex.value]
    if (opt) select(opt)
  }
  else if (e.key === "Escape") {
    e.preventDefault()
    closePopup()
  }
}

watch(activeIndex, async () => {
  await nextTick()
  const items = popupRef.value?.querySelectorAll(".q-select__option")
  const el = items?.[activeIndex.value] as HTMLElement | undefined
  el?.scrollIntoView({ block: "nearest" })
})

// Fermeture au clic extérieur + Échap (mode modal/sheet/dialog)
const onDocMousedown = (e: MouseEvent) => {
  const target = e.target as Node
  if (rootEl.value?.contains(target)) return
  if (sheetRef.value?.contains(target)) return
  // Popup inline : téléporté dans <body>, donc HORS de la racine du composant
  if (popupRef.value?.contains(target)) return
  closePopup()
}

const onDocKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && open.value && props.mode !== "inline") closePopup()
}

// Verrouille le scroll du body quand un panneau modal est ouvert ;
// en mode inline, (re)calcule la direction/écart/hauteur du popup à l'ouverture
// et suit les changements de viewport tant qu'il est ouvert.
watch(open, (v) => {
  if (typeof document !== "undefined" && props.mode !== "inline") {
    document.body.style.overflow = v ? "hidden" : ""
  }

  if (typeof window === "undefined") return
  if (v && props.mode === "inline") {
    positionPopup()
    window.addEventListener("resize", onPopupViewportChange)
    window.addEventListener("scroll", onPopupViewportChange, true)
  } else {
    window.removeEventListener("resize", onPopupViewportChange)
    window.removeEventListener("scroll", onPopupViewportChange, true)
  }
})

onMounted(() => {
  if (typeof document !== "undefined") {
    // Phase de CAPTURE : un `@mousedown.stop` parent (contenu de QDialog…) bloque
    // sinon l'événement avant `document` → popup jamais fermé au clic extérieur.
    document.addEventListener("mousedown", onDocMousedown, true)
    document.addEventListener("keydown", onDocKeydown)
  }
})
onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("mousedown", onDocMousedown, true)
    document.removeEventListener("keydown", onDocKeydown)
    document.body.style.overflow = ""
  }
  if (typeof window !== "undefined") {
    window.removeEventListener("resize", onPopupViewportChange)
    window.removeEventListener("scroll", onPopupViewportChange, true)
  }
})

// — Styles du panneau (props globales fusionnées avec les options du mode) —
const sheetTitle = computed(() => props.label || props.placeholder || "Sélection")

const effectiveSearchPlaceholder = computed(() => modeOptions.value?.searchPlaceholder ?? props.searchPlaceholder)

const sheetWidthStyle = computed<Record<string, string> | undefined>(() => {
  if (props.mode === "dialog") return undefined
  const w = modeOptions.value?.width ?? props.width
  if (!w) return undefined
  return { width: w, maxWidth: w }
})

const sheetListStyle = computed<Record<string, string> | undefined>(() => {
  const h = modeOptions.value?.height ?? props.height
  return h ? { height: h } : undefined
})

const sheetRadiusStyle = computed<Record<string, string> | undefined>(() => {
  if (props.mode === "inline" || props.mode === "dialog") return undefined
  const rounded = modeOptions.value?.rounded ?? props.rounded
  if (rounded === false) return { borderRadius: "0" }

  // Défaut : l'échelle de radius du composant (composantProps), sinon le défaut
  // historique du mode — le panneau est téléporté, il ne peut pas lire `--q-radius`.
  const defaultRadius =
    radiusValue(effectiveFieldRadius.value) ?? (props.mode === "modal" ? "20px" : "12px")
  const value = typeof rounded === "string" ? rounded : defaultRadius
  const asPx = (v: string | number) => (typeof v === "number" ? `${v}px` : v)

  if (props.mode === "sheet") {
    if (rounded && typeof rounded === "object") {
      return { borderRadius: `${asPx(rounded.tl ?? value)} ${asPx(rounded.tr ?? value)} 0 0` }
    }
    return { borderRadius: `${value} ${value} 0 0` }
  }

  if (rounded && typeof rounded === "object") {
    return {
      borderRadius: `${asPx(rounded.tl ?? value)} ${asPx(rounded.tr ?? value)} ${asPx(rounded.br ?? value)} ${asPx(rounded.bl ?? value)}`,
    }
  }
  return { borderRadius: value }
})

const sheetStyle = computed<(Record<string, string> | undefined)[]>(() => [
  sheetWidthStyle.value,
  sheetRadiusStyle.value,
  modeOptions.value?.style,
])

const sheetClass = computed(() => [`q-select__sheet--${props.mode}`, modeOptions.value?.class])
</script>

<template>
  <div ref="rootEl" class="q-select" :class="fieldClasses" :style="fieldRadiusStyle" v-bind="$attrs">
    <label v-if="label && !labelInside" class="q-field__label-stack">{{ label }}</label>
    <div ref="controlEl" class="q-field__control" @click="onControlClick">
      <label v-if="label && labelInside" class="q-field__label" :style="labelStyle(labelInset)">{{ label }}</label>
      <slot name="prepend">
        <Icon v-if="iconLeft" :icon="iconLeft" class="q-field__icon" aria-hidden="true" />
      </slot>

      <!-- Chips : uniquement en multiple + use-chips (comme Quasar — un select
           simple avec use-chips affiche juste le texte du display) -->
      <span
        v-for="(opt, i) in selectedOptions"
        v-if="multiple && useChips"
        :key="`${String(getOptionValue(opt))}-${i}`"
        class="q-select__chip"
      >
        <span class="q-select__chip-label">{{ getOptionLabel(opt) }}</span>
        <button
          v-if="!disable && !readonly"
          type="button"
          class="q-select__chip-remove"
          :aria-label="`Retirer ${getOptionLabel(opt)}`"
          @click.stop="remove(opt)"
        >
          <Icon :icon="icons.x" aria-hidden="true" />
        </button>
      </span>

      <input
        v-if="showInput"
        ref="inputEl"
        class="q-field__native"
        :value="inputDisplay"
        :placeholder="placeholderText"
        :disabled="disable || undefined"
        :readonly="readonly || undefined"
        role="combobox"
        :aria-expanded="open ? 'true' : 'false'"
        aria-autocomplete="list"
        @input="onInput"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeydown"
      />
      <span
        v-else-if="showDisplay"
        class="q-select__display"
        :class="{ 'q-select__display--placeholder': !displayText }"
      >
        {{ displayText || placeholderText }}
      </span>

      <span v-if="loading" class="q-spinner-ring q-autocomplete__spinner" aria-hidden="true" />
      <button
        v-if="clearable && hasValue && !disable && !readonly"
        class="q-field__clear"
        type="button"
        aria-label="Effacer"
        @click.stop="clear"
      >
        <Icon :icon="icons.x" aria-hidden="true" />
      </button>
      <Icon
        :icon="dropdownIcon || icons.chevronDown"
        class="q-select__arrow"
        :class="{ 'q-select__arrow--rotated': open }"
        aria-hidden="true"
      />
      <slot name="append" />
    </div>

    <div class="q-field__bottom">
      <div v-if="error" class="q-field__error">
        <slot name="error">{{ errorMessage }}</slot>
      </div>
      <div v-else-if="hint || $slots.hint" class="q-field__hint">
        <slot name="hint">{{ hint }}</slot>
      </div>
    </div>

    <!-- Popup inline (mode inline) : téléporté dans <body> + `position: fixed`,
         pour échapper au `overflow: hidden` d'un q-card (cf. positionPopup) -->
    <Teleport to="body">
      <div
        v-if="open && mode === 'inline'"
        ref="popupRef"
        class="q-select__popup"
        :class="[inlineOptions?.class, popupDirection === 'up' && 'q-select__popup--up']"
        :style="[popupStyle, inlineOptions?.style]"
        role="listbox"
        @mousedown.prevent
      >
        <div v-if="searchEnabled && !useInput" class="q-select__search" @mousedown.stop>
          <Icon :icon="icons.search" class="q-select__search-icon" aria-hidden="true" />
          <input
            class="q-select__search-input"
            :value="query"
            :placeholder="effectiveSearchPlaceholder"
            @input="onInput"
            @keydown="onKeydown"
          />
        </div>
        <template v-if="displayOptions.length">
          <div
            v-for="(opt, i) in displayOptions"
            :key="String(getOptionValue(opt))"
            role="option"
            :aria-selected="isSelected(opt) ? 'true' : 'false'"
            class="q-select__option"
            :class="{
              'q-select__option--active': i === activeIndex,
              'q-select__option--selected': isSelected(opt),
            }"
            @mouseenter="activeIndex = i"
            @mousedown.prevent="select(opt)"
          >
            <slot :opt="opt" :index="i" :selected="isSelected(opt)">
              <span class="q-select__option-label">{{ getOptionLabel(opt) }}</span>
            </slot>
            <Icon :icon="icons.check" v-if="multiple && isSelected(opt)" class="q-select__check" aria-hidden="true" />
          </div>
        </template>
        <div v-else class="q-select__empty">
          <slot name="noOption">{{ noOptionsLabel }}</slot>
        </div>
      </div>
    </Teleport>

    <!-- Mode modal / sheet / dialog : panneau téléporté -->
    <Teleport to="body">
      <Transition name="q-select-modal">
        <div
          v-if="open && mode !== 'inline'"
          class="q-select__overlay"
          :class="`q-select__overlay--${mode}`"
          role="presentation"
          @mousedown.self="closePopup"
        >
          <div
            ref="sheetRef"
            class="q-select__sheet"
            :class="sheetClass"
            :style="sheetStyle"
            role="dialog"
            aria-modal="true"
            :aria-label="sheetTitle"
          >
            <div class="q-select__sheet-header">
              <span class="q-select__sheet-title">{{ sheetTitle }}</span>
              <button
                type="button"
                class="q-select__sheet-close"
                :aria-label="`Fermer ${sheetTitle}`"
                @click="closePopup"
              >
                <Icon :icon="icons.x" aria-hidden="true" />
              </button>
            </div>
            <div v-if="showSheetSearchTop" class="q-select__search">
              <Icon :icon="icons.search" class="q-select__search-icon" aria-hidden="true" />
              <input
                class="q-select__search-input"
                :value="query"
                :placeholder="effectiveSearchPlaceholder"
                @input="onInput"
                @keydown="onKeydown"
              />
            </div>
            <div
              ref="popupRef"
              class="q-select__sheet-list"
              :class="{ 'q-select__sheet-list--safe-bottom': !sheetSearchAtBottom }"
              :style="sheetListStyle"
              role="listbox"
            >
              <template v-if="displayOptions.length">
                <div
                  v-for="(opt, i) in displayOptions"
                  :key="String(getOptionValue(opt))"
                  role="option"
                  :aria-selected="isSelected(opt) ? 'true' : 'false'"
                  class="q-select__option"
                  :class="{
                    'q-select__option--active': i === activeIndex,
                    'q-select__option--selected': isSelected(opt),
                  }"
                  @mouseenter="activeIndex = i"
                  @mousedown.prevent="select(opt)"
                >
                  <slot :opt="opt" :index="i" :selected="isSelected(opt)">
                    <span class="q-select__option-label">{{ getOptionLabel(opt) }}</span>
                  </slot>
                  <Icon :icon="icons.check" v-if="multiple && isSelected(opt)" class="q-select__check" aria-hidden="true" />
                </div>
              </template>
              <div v-else class="q-select__empty">
                <slot name="noOption">{{ noOptionsLabel }}</slot>
              </div>
            </div>
            <div v-if="showSheetSearchBottom" class="q-select__search q-select__search--sheet-bottom">
              <Icon :icon="icons.search" class="q-select__search-icon" aria-hidden="true" />
              <input
                class="q-select__search-input"
                :value="query"
                :placeholder="effectiveSearchPlaceholder"
                @input="onInput"
                @keydown="onKeydown"
              />
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
