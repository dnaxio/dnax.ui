<script setup lang="ts">
// QAutocomplete — Combobox type shadcn-vue, API Quasar (QSelect use-input) :
// <q-autocomplete v-model="val" :options="opts" option-value="id" option-label="name" clearable dense outlined />
// Filtre client par défaut ; @filter → mode serveur (le parent met à jour :options).
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { Icon } from "@iconify/vue"
import { icons } from "../lib/icons"
import { cn } from "../lib/utils"
import { labelStyle, useLabelInset } from "../lib/fieldLabel"
import { radiusStyle, useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"
import { useOverlayBack } from "../lib/overlayBack"
import { optionsOf } from "../lib/select"
import { maxHeightFor, pickSide } from "../lib/anchoredPosition"
import type { PlacementInput } from "../lib/anchoredPosition"

interface Props {
  /** Valeur sélectionnée */
  modelValue?: any
  /** Options candidates */
  options?: any[]
  /** Propriété ou fonction donnant la valeur d'une option (défaut "value") */
  optionValue?: string | ((opt: any) => any)
  /** Propriété ou fonction donnant le label d'une option (défaut "label") */
  optionLabel?: string | ((opt: any) => any)
  /** Texte saisi (v-model:input-value) */
  inputValue?: string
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
  /** Variantes de champ (mêmes styles que QInput) */
  outlined?: boolean
  filled?: boolean
  borderless?: boolean
  /** Coins arrondis : true = pilule, ou échelle xs|sm|md|lg (none = carré) */
  radius?: RadiusProp
  dense?: boolean
  clearable?: boolean
  disable?: boolean
  readonly?: boolean
  loading?: boolean
  noOptionsLabel?: string
  /** Mode d'ouverture : inline (dropdown) | modal (centré) | sheet (bottom sheet) */
  mode?: "inline" | "modal" | "sheet"
  /** Largeur du panneau (modal/sheet) */
  width?: string
  /** Hauteur de la liste dans les modes panneau (modal/sheet) */
  height?: string
  /** Titre du panneau (défaut : label → placeholder) */
  title?: string
  /** Icône Iconify à gauche (remplacée par le slot #prepend s'il est fourni) */
  iconLeft?: string
  /** Options spécifiques au mode sheet (width, height, title, style, class, searchPlaceholder) */
  sheetOptions?: QAutocompleteModeOptions
  /** Options spécifiques au mode modal */
  modalOptions?: QAutocompleteModeOptions
  /** En mode sheet, swipe vers le bas sur le header pour fermer */
  swipeToClose?: boolean
}

export interface QAutocompleteModeOptions {
  /** Largeur du panneau (remplace width) */
  width?: string
  /** Hauteur de la liste scrollable (remplace height) */
  height?: string
  /** Titre du panneau (remplace title) */
  title?: string
  /** Style appliqué au panneau */
  style?: Record<string, string>
  /** Classes ajoutées au panneau */
  class?: string
  /** Placeholder du champ de recherche du panneau */
  searchPlaceholder?: string
}

const props = withDefaults(defineProps<Props>(), {
  options: () => [],
  optionValue: "value",
  optionLabel: "label",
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
  swipeToClose: false,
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
  default?: (props: Record<string, any>) => any // option : { option, index, selected, active }
  prepend?: () => any
  noOptions?: () => any
  error?: () => any
  hint?: () => any
}>()

const instance = getCurrentInstance()
const hasFilter = computed(() => !!instance?.vnode.props?.onFilter)

const rootEl = ref<HTMLElement | null>(null)
const popupRef = ref<HTMLElement | null>(null)
const sheetRef = ref<HTMLElement | null>(null)
const panelInput = ref<HTMLInputElement | null>(null)
const focused = ref(false)
const open = ref(false)
const query = ref(props.inputValue ?? "")
const activeIndex = ref(0)

// — Mode panneau (modal / sheet) —
const panelMode = computed(() => props.mode !== "inline")

// Options du mode courant (sheet/modal) — surchargent les props directes
const modeOptions = computed<QAutocompleteModeOptions | undefined>(() => {
  if (props.mode === "sheet") return props.sheetOptions
  if (props.mode === "modal") return props.modalOptions
  return undefined
})

const panelWidth = computed(() => modeOptions.value?.width ?? props.width)
const panelHeight = computed(() => modeOptions.value?.height ?? props.height)
const panelSearchPlaceholder = computed(
  () => modeOptions.value?.searchPlaceholder ?? props.placeholder ?? "Search…",
)

// « Retour » navigateur → ferme le panneau au lieu de naviguer
const panelOpen = computed(() => panelMode.value && open.value)
useOverlayBack(panelOpen, () => closePopup(), "QAutocomplete")

const sheetStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (props.mode !== "inline" && panelWidth.value) {
    // width ET maxWidth : sinon le max-width CSS (640px) plafonne le panneau
    style.width = panelWidth.value
    style.maxWidth = panelWidth.value
  }
  return style
})

const sheetListStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  if (panelHeight.value) style.height = panelHeight.value
  return style
})

const sheetTitle = computed(
  () => modeOptions.value?.title ?? props.title ?? props.label ?? props.placeholder ?? "Select",
)

// — Swipe down pour fermer (mode sheet, opt-in swipe-to-close) —
const dragging = ref(false)
const swipeClosing = ref(false)
let dragStartY = 0
let dragDy = 0
let swipeCloseTimer: number | undefined

const canSwipe = computed(() => props.swipeToClose && props.mode === "sheet")

const onDragStart = (e: PointerEvent) => {
  if (!canSwipe.value) return
  ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  dragStartY = e.clientY
  dragDy = 0
  dragging.value = true
}

const onDragMove = (e: PointerEvent) => {
  if (!dragging.value) return
  dragDy = Math.max(0, e.clientY - dragStartY)
  if (sheetRef.value) sheetRef.value.style.transform = `translateY(${dragDy}px)`
}

const onDragEnd = () => {
  if (!dragging.value) return
  dragging.value = false
  if (dragDy > 80) {
    // Au-delà du seuil : on CONTINUE le glissement jusqu'à sortie complète
    // (translateY(100%)) puis on ferme à la fin de la transition — au lieu de
    // laisser le panneau revenir en place avant le fade (saut visuel).
    swipeClosing.value = true
    if (sheetRef.value) sheetRef.value.style.transform = "translateY(100%)"
    window.clearTimeout(swipeCloseTimer)
    swipeCloseTimer = window.setTimeout(() => {
      swipeClosing.value = false
      closePopup()
    }, 400) // fallback si la transition ne se déclenche pas (déjà à 100%, reduced-motion)
  }
  else if (sheetRef.value) {
    // Sous le seuil : retour en douceur à la position initiale
    sheetRef.value.style.transform = ""
  }
  dragDy = 0
}

// Ferme dès que la transition de glissement se termine (plus précis que le timeout)
const onSheetTransitionEnd = (e: TransitionEvent) => {
  if (e.propertyName !== "transform" || !swipeClosing.value) return
  window.clearTimeout(swipeCloseTimer)
  swipeClosing.value = false
  closePopup()
}

const sheetClasses = computed(() => [
  `q-autocomplete__sheet--${props.mode}`,
  modeOptions.value?.class,
  dragging.value && "q-autocomplete__sheet--dragging",
  canSwipe.value && "q-autocomplete__sheet--swipeable",
  swipeClosing.value && "q-autocomplete__sheet--swipe-closing",
])

// — Valeurs des options —
const getValue = (opt: any): any =>
  typeof props.optionValue === "function" ? props.optionValue(opt) : opt?.[props.optionValue]

const getLabel = (opt: any): string => {
  const v = typeof props.optionLabel === "function" ? props.optionLabel(opt) : opt?.[props.optionLabel]
  return v === undefined || v === null ? "" : String(v)
}

// `options` peut arriver `false` (v-if/&&, config non chargée) : sans cette coercition,
// `.find` / `.filter` / `.some` jetteraient et le popup cesserait de se rendre
// (même classe de bug que `q-select multiple` — cf. `.memory/knowledges.md`).
const optionList = computed<any[]>(() => optionsOf(props.options))

const selectedLabel = computed(() => {
  if (props.modelValue === undefined || props.modelValue === null) return ""
  const opt = optionList.value.find((o) => getValue(o) === props.modelValue)
  return opt ? getLabel(opt) : String(props.modelValue)
})

// — Filtre client (sauté en mode serveur @filter) —
const filtered = computed(() => {
  if (hasFilter.value) return optionList.value
  const q = query.value.trim().toLowerCase()
  if (!q) return optionList.value
  return optionList.value.filter((o) => getLabel(o).toLowerCase().includes(q))
})

// — Affichage du champ —
const inputDisplay = computed(() => (query.value !== "" ? query.value : selectedLabel.value))

const floatActive = computed(
  () =>
    focused.value ||
    open.value ||
    query.value !== "" ||
    props.modelValue !== undefined ||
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
    "q-autocomplete q-input",
    props.outlined && "q-field--outlined",
    props.filled && "q-field--filled",
    props.borderless && "q-field--borderless",
    labelInside.value && "q-field--label-inside",
    effectiveRadius.value === true && "q-field--rounded",
    props.dense && "q-field--dense",
    props.error && "q-field--error",
    props.disable && "q-field--disabled",
    floatActive.value && "q-field--float",
  ),
)

// radius : prop explicite > composantProps.QAutocomplete > composantProps.default
const effectiveRadius = useRadius("QAutocomplete", () => props.radius)
const roundedStyle = computed(() => radiusStyle(effectiveRadius.value))

// — Popup inline : bascule au-dessus quand il n'y a pas la place en bas —
// Même règle que QSelect/QBtnActions : on ouvre vers le bas, on passe au-dessus si la
// liste ne tient pas, et la hauteur est bornée à l'espace visible (liste scrollable).
/** Hauteur visée de la liste inline (plafond historique) */
const POPUP_MAX_HEIGHT = 240
const popupUp = ref(false)
const popupMaxHeight = ref(POPUP_MAX_HEIGHT)

const popupStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = { maxHeight: `${popupMaxHeight.value}px` }
  if (popupUp.value) {
    // Au-dessus du champ : on ancre par le bas (le CSS met `top: calc(100% + 4px)`)
    style.top = "auto"
    style.bottom = "calc(100% + 4px)"
  }
  return style
})

const positionPopup = () => {
  const el = rootEl.value
  if (!el || typeof window === "undefined" || panelMode.value) return
  const rect = el.getBoundingClientRect()
  // Le popup n'est pas encore monté à la première ouverture → estimation (une ligne ≈ 36px)
  const measured = popupRef.value?.offsetHeight ?? 0
  const estimate = measured || Math.min(POPUP_MAX_HEIGHT, filtered.value.length * 36 + 12)
  const input: PlacementInput = {
    anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
    panelHeight: estimate,
    viewportHeight: window.innerHeight,
    viewportWidth: window.innerWidth,
    offset: 4,
  }
  const side = pickSide(input, "bottom")
  popupUp.value = side === "top"
  popupMaxHeight.value = Math.max(
    80,
    Math.min(POPUP_MAX_HEIGHT, maxHeightFor(input, side)),
  )
}

/** Recalcul pendant l'ouverture (scroll de la page, resize) */
const onPopupViewportChange = () => {
  if (open.value && !panelMode.value) positionPopup()
}
watch(open, (v) => {
  if (typeof window === "undefined") return
  if (v && !panelMode.value) {
    window.addEventListener("resize", onPopupViewportChange)
    window.addEventListener("scroll", onPopupViewportChange, true)
  } else {
    window.removeEventListener("resize", onPopupViewportChange)
    window.removeEventListener("scroll", onPopupViewportChange, true)
  }
})

// — Interactions —
const openPopup = () => {
  if (props.disable || props.readonly) return
  activeIndex.value = 0
  positionPopup()
  open.value = true
  if (panelMode.value) nextTick(() => panelInput.value?.focus())
  else nextTick(positionPopup) // mesure réelle une fois la liste rendue
}

const closePopup = () => {
  open.value = false
}

const onInput = (e: Event) => {
  const v = (e.target as HTMLInputElement).value
  query.value = v
  if (v !== selectedLabel.value) emit("update:modelValue", undefined)
  emit("update:inputValue", v)
  activeIndex.value = 0
  open.value = true
  // La liste filtrée change de hauteur → rechoisit le côté et la hauteur max
  if (!panelMode.value) nextTick(positionPopup)
  if (hasFilter.value) emit("filter", v, (fn) => fn())
}

const onSelect = (opt: any) => {
  const label = getLabel(opt)
  emit("update:modelValue", getValue(opt))
  emit("update:inputValue", label)
  query.value = label
  closePopup()
}

const onClear = () => {
  emit("update:modelValue", undefined)
  emit("update:inputValue", "")
  query.value = ""
  emit("clear")
}

// Clear du champ de recherche du panneau (sheet/modal) : vide la recherche
// sans effacer la sélection, garde le focus dans l'input
const onSearchClear = () => {
  query.value = ""
  emit("update:inputValue", "")
  activeIndex.value = 0
  nextTick(() => panelInput.value?.focus())
}

const isSelected = (opt: any) => getValue(opt) === props.modelValue

// À la perte de focus : si le texte saisi ne correspond exactement à aucune
// option (insensible à la casse), on le supprime — le champ redevient vide.
const commit = () => {
  const q = query.value.trim()
  if (!q) return
  const label = q.toLowerCase()
  const matches = optionList.value.some((o) => getLabel(o).toLowerCase() === label)
  if (!matches) {
    query.value = ""
    emit("update:inputValue", "")
  }
}

const onFocus = (e: FocusEvent) => {
  focused.value = true
  openPopup()
  emit("focus", e)
}

const onBlur = (e: FocusEvent) => {
  focused.value = false
  // En mode panneau, la perte de focus du champ ne ferme pas (l'input du
  // panneau prend le relais) ; en inline, perte de focus → fermeture + commit
  if (!panelMode.value) {
    open.value = false
    commit()
  }
  emit("blur", e)
}

const onKeydown = (e: KeyboardEvent) => {
  if (!open.value) {
    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault()
      openPopup()
    }
    return
  }
  if (e.key === "ArrowDown") {
    e.preventDefault()
    if (filtered.value.length) activeIndex.value = (activeIndex.value + 1) % filtered.value.length
  }
  else if (e.key === "ArrowUp") {
    e.preventDefault()
    if (filtered.value.length) {
      activeIndex.value = (activeIndex.value - 1 + filtered.value.length) % filtered.value.length
    }
  }
  else if (e.key === "Enter") {
    e.preventDefault()
    const opt = filtered.value[activeIndex.value]
    if (opt) onSelect(opt)
  }
  else if (e.key === "Escape") {
    e.preventDefault()
    open.value = false
  }
}

// Item actif visible au scroll
watch(activeIndex, async () => {
  await nextTick()
  const items = popupRef.value?.querySelectorAll(".q-autocomplete__item")
  const el = items?.[activeIndex.value] as HTMLElement | undefined
  el?.scrollIntoView({ block: "nearest" })
})

// Fermeture au clic extérieur (inline) / clic hors panneau (modal/sheet)
const onDocMousedown = (e: MouseEvent) => {
  const target = e.target as Node
  if (rootEl.value?.contains(target)) return
  if (sheetRef.value?.contains(target)) return
  open.value = false
}

onMounted(() => {
  // Phase de CAPTURE (3e arg = true) : un `@mousedown.stop` plus haut dans l'arbre
  // (contenu de QDialog / QDataGrid…) empêcherait sinon l'événement d'atteindre
  // `document` et le popup ne se fermerait jamais au clic extérieur.
  if (typeof document !== "undefined") document.addEventListener("mousedown", onDocMousedown, true)
})
onBeforeUnmount(() => {
  if (typeof document !== "undefined") document.removeEventListener("mousedown", onDocMousedown, true)
  if (typeof window !== "undefined") {
    window.removeEventListener("resize", onPopupViewportChange)
    window.removeEventListener("scroll", onPopupViewportChange, true)
  }
  window.clearTimeout(swipeCloseTimer)
})

// Verrou du scroll de la page derrière le panneau (modal/sheet)
watch(open, (v) => {
  if (typeof document !== "undefined" && panelMode.value) {
    document.body.style.overflow = v ? "hidden" : ""
  }
})
</script>

<template>
  <div ref="rootEl" class="q-autocomplete" :class="fieldClasses" :style="roundedStyle" v-bind="$attrs">
    <label v-if="label && !labelInside" class="q-field__label-stack">{{ label }}</label>
    <div ref="controlEl" class="q-field__control">
      <label v-if="label && labelInside" class="q-field__label" :style="labelStyle(labelInset)">{{ label }}</label>
      <slot name="prepend">
        <Icon v-if="iconLeft" :icon="iconLeft" class="q-field__icon" aria-hidden="true" />
      </slot>
      <input
        class="q-field__native"
        :value="inputDisplay"
        :placeholder="placeholderText"
        :disabled="disable || undefined"
        :readonly="readonly || undefined"
        role="combobox"
        :aria-expanded="open ? 'true' : 'false'"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        @input="onInput"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeydown"
      />
      <span v-if="loading" class="q-spinner-ring q-autocomplete__spinner" aria-hidden="true" />
      <button
        v-if="clearable && modelValue !== undefined && !disable"
        class="q-field__clear"
        type="button"
        aria-label="Effacer"
        @click="onClear"
      >
        <Icon :icon="icons.x" aria-hidden="true" />
      </button>
      <Icon
        :icon="icons.chevronDown"
        class="q-autocomplete__arrow"
        :class="{ 'q-autocomplete__arrow--rotated': open }"
        aria-hidden="true"
      />
    </div>
    <div class="q-field__bottom">
      <div v-if="error" class="q-field__error">
        <slot name="error">{{ errorMessage }}</slot>
      </div>
      <div v-else-if="hint || $slots.hint" class="q-field__hint">
        <slot name="hint">{{ hint }}</slot>
      </div>
    </div>

    <div
      v-if="open && mode === 'inline'"
      ref="popupRef"
      class="q-autocomplete__popup"
      :style="popupStyle"
      role="listbox"
      @mousedown.prevent
    >
      <template v-if="filtered.length">
        <div
          v-for="(opt, i) in filtered"
          :key="String(getValue(opt))"
          role="option"
          :aria-selected="i === activeIndex ? 'true' : 'false'"
          class="q-autocomplete__item"
          :class="{
            'q-autocomplete__item--active': i === activeIndex,
            'q-autocomplete__item--selected': isSelected(opt),
          }"
          @mouseenter="activeIndex = i"
          @mousedown.prevent="onSelect(opt)"
        >
          <slot :option="opt" :index="i" :selected="isSelected(opt)" :active="i === activeIndex">
            <span class="q-autocomplete__label">{{ getLabel(opt) }}</span>
          </slot>
        </div>
      </template>
      <div v-else class="q-autocomplete__empty">
        <slot name="noOptions">{{ noOptionsLabel }}</slot>
      </div>
    </div>

    <!-- Mode modal / sheet : panneau téléporté (header + recherche + liste) -->
    <Teleport to="body">
      <Transition name="q-autocomplete-modal">
        <div
          v-if="open && mode !== 'inline'"
          class="q-autocomplete__overlay"
          :class="`q-autocomplete__overlay--${mode}`"
          role="presentation"
          @mousedown.self="closePopup"
        >
          <div
            ref="sheetRef"
            class="q-autocomplete__sheet"
            :class="sheetClasses"
            :style="[sheetStyle, modeOptions?.style]"
            role="dialog"
            aria-modal="true"
            :aria-label="sheetTitle"
            @transitionend="onSheetTransitionEnd"
          >
            <div
              class="q-autocomplete__sheet-header"
              @pointerdown="onDragStart"
              @pointermove="onDragMove"
              @pointerup="onDragEnd"
              @pointercancel="onDragEnd"
            >
              <span class="q-autocomplete__sheet-title">{{ sheetTitle }}</span>
              <button
                type="button"
                class="q-autocomplete__sheet-close"
                :aria-label="`Fermer ${sheetTitle}`"
                @click="closePopup"
              >
                <Icon :icon="icons.x" aria-hidden="true" />
              </button>
            </div>
            <div class="q-autocomplete__search">
              <Icon :icon="icons.search" class="q-autocomplete__search-icon" aria-hidden="true" />
              <input
                ref="panelInput"
                class="q-autocomplete__search-input"
                :value="query"
                :placeholder="panelSearchPlaceholder"
                role="combobox"
                :aria-expanded="open ? 'true' : 'false'"
                aria-autocomplete="list"
                @input="onInput"
                @keydown="onKeydown"
              />
              <button
                v-if="query !== ''"
                type="button"
                class="q-autocomplete__search-clear"
                aria-label="Effacer la recherche"
                @mousedown.prevent="onSearchClear"
              >
                <Icon :icon="icons.x" aria-hidden="true" />
              </button>
            </div>
            <div
              ref="popupRef"
              class="q-autocomplete__sheet-list"
              :style="sheetListStyle"
              role="listbox"
              @mousedown.prevent
            >
              <template v-if="filtered.length">
                <div
                  v-for="(opt, i) in filtered"
                  :key="String(getValue(opt))"
                  role="option"
                  :aria-selected="i === activeIndex ? 'true' : 'false'"
                  class="q-autocomplete__item"
                  :class="{
                    'q-autocomplete__item--active': i === activeIndex,
                    'q-autocomplete__item--selected': isSelected(opt),
                  }"
                  @mouseenter="activeIndex = i"
                  @mousedown.prevent="onSelect(opt)"
                >
                  <slot :option="opt" :index="i" :selected="isSelected(opt)" :active="i === activeIndex">
                    <span class="q-autocomplete__label">{{ getLabel(opt) }}</span>
                  </slot>
                </div>
              </template>
              <div v-else class="q-autocomplete__empty">
                <slot name="noOptions">{{ noOptionsLabel }}</slot>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
