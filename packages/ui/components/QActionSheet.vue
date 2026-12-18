<script lang="ts">
// QActionSheet — action sheet type iOS : <q-action-sheet v-model="open" :options="opts" @select="onSelect" />
// Options passées en props, événement select à la sélection (ferme puis émet).

export interface ActionSheetOption {
  /** Libellé affiché */
  label: string
  /** Valeur émise par @select ; si absente, l'option elle-même est émise */
  value?: any
  /** Icône Iconify à gauche (ex. : "lucide:star") */
  icon?: string
  /** Icône Iconify à droite */
  iconRight?: string
  /** Couleur du texte (token ou hex) */
  color?: string
  /** Sous-texte descriptif */
  description?: string
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { Icon } from "@iconify/vue"
import { colorValue } from "../lib/colors"
import { useOverlayBack } from "../lib/overlayBack"
import { radiusStyleNative, useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"

interface Props {
  /** Ouvert (v-model) */
  modelValue?: boolean
  /** Options de l'action sheet */
  options?: ActionSheetOption[]
  /** Titre discret au-dessus des options */
  title?: string
  /** Bouton Annuler : false pour masquer, string pour le libellé */
  cancel?: boolean | string
  /** Ne se ferme ni au backdrop ni à Échap */
  persistent?: boolean
  /** Glisser le panneau vers le bas pour fermer (poignée affichée ; sans effet si
   *  `persistent`). Émet `cancel`, comme le backdrop / Échap / Annuler. */
  swipeable?: boolean
  /** Seuil de drag (px) au-delà duquel on ferme (avec `swipeable`) */
  dragThreshold?: number
  /** Coins hauts arrondis : true = md, ou échelle none|xs|sm|md|lg.
   *  Défaut : le radius global de q-config-provider (componentProps) s'il existe,
   *  sinon 16px (forme iOS du panneau). */
  radius?: RadiusProp
  dark?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  options: () => [],
  cancel: true,
  persistent: false,
  swipeable: false,
  dragThreshold: 80,
  dark: false,
})

const emit = defineEmits<{
  "update:modelValue": [value: boolean]
  /** Valeur de l'option sélectionnée (ou l'option si pas de value) */
  select: [value: any]
  /** Fermeture sans sélection (backdrop, Échap, Annuler) */
  cancel: []
}>()

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
})

// « Retour » navigateur → ferme l'action sheet au lieu de naviguer
useOverlayBack(open, () => { open.value = false }, "QActionSheet")

const cancelLabel = computed(() => (typeof props.cancel === "string" ? props.cancel : "Annuler"))

// Échap + verrouillage du scroll du body
const onDocKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && open.value && !props.persistent) dismiss()
}

watch(open, (v) => {
  if (typeof document !== "undefined") document.body.style.overflow = v ? "hidden" : ""
})

onMounted(() => {
  if (typeof document !== "undefined") document.addEventListener("keydown", onDocKeydown)
})
onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("keydown", onDocKeydown)
    document.body.style.overflow = ""
  }
})

const onSelect = (opt: ActionSheetOption) => {
  open.value = false
  emit("select", opt.value !== undefined ? opt.value : opt)
}

const dismiss = () => {
  open.value = false
  emit("cancel")
}

const onOverlayClick = () => {
  if (!props.persistent) dismiss()
}

const getKey = (opt: ActionSheetOption, i: number) => String(opt.value ?? `opt-${i}`)

const optionStyle = (opt: ActionSheetOption) =>
  opt.color ? { color: colorValue(opt.color) } : undefined

// — Swipe to dismiss (même pattern que QBottomSheet : pointer events sur le panneau) —
const panelRef = ref<HTMLElement | null>(null)
const dragging = ref(false)
let startY = 0
let currentDy = 0
let suppressClick = false

const panelClasses = computed(() => [
  props.dark && "q-action-sheet__panel--dark",
  props.swipeable && "q-action-sheet__panel--swipeable",
  dragging.value && "q-action-sheet__panel--dragging",
])

// radius : prop explicite > composantProps.QActionSheet.radius > componentProps.default.radius
// (le radius du q-config-provider, comme QCard/QDialog). Sans valeur → 16px par défaut
// (le CSS), pour garder la forme iOS du panneau.
const effectiveRadius = useRadius("QActionSheet", () => props.radius)
const roundedStyle = computed<Record<string, string> | undefined>(() => {
  const style = radiusStyleNative(effectiveRadius.value)
  return style ? { "--q-action-sheet-radius": style["--q-radius"]! } : undefined
})

const onPanelDown = (e: PointerEvent) => {
  if (!props.swipeable || props.persistent || !open.value) return
  if (e.pointerType === "mouse" && e.button !== 0) return
  try {
    panelRef.value?.setPointerCapture(e.pointerId)
  } catch {
    /* sans capture, le drag suit tant que le pointeur reste sur le panneau */
  }
  startY = e.clientY
  currentDy = 0
  suppressClick = false
  dragging.value = true
}

const onPanelMove = (e: PointerEvent) => {
  if (!dragging.value) return
  currentDy = Math.max(0, e.clientY - startY)
  if (currentDy > 4) suppressClick = true
  if (panelRef.value) {
    panelRef.value.style.transform = currentDy > 0 ? `translateY(${currentDy}px)` : ""
  }
}

const onPanelUp = () => {
  if (!dragging.value) return
  dragging.value = false
  const dy = currentDy
  currentDy = 0

  if (dy > props.dragThreshold) {
    // Fermeture : on laisse le panneau à sa position (le fade de sortie part de là ;
    // le nœud est démonté à la fin de la transition, le prochain open repart de zéro).
    dismiss()
    return
  }

  if (panelRef.value) panelRef.value.style.transform = ""

  if (suppressClick) {
    // Un geste (même avorté) ne doit pas déclencher le click d'une option au relâchement.
    // Le click est émis juste après pointerup : on le laisse passer dans le handler capture
    // du panneau, puis on remet le drapeau à zéro au tour suivant.
    setTimeout(() => { suppressClick = false }, 0)
  }
}

/** Capture un click juste après un drag pour ne pas sélectionner une option par erreur */
const onPanelClickCapture = (e: MouseEvent) => {
  if (!suppressClick) return
  suppressClick = false
  e.stopPropagation()
  e.preventDefault()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="q-bs">
      <div
        v-if="open"
        class="q-action-sheet__overlay"
        @click="onOverlayClick"
      >
        <div
          ref="panelRef"
          class="q-action-sheet__panel"
          :class="panelClasses"
          :style="roundedStyle"
          role="dialog"
          aria-modal="true"
          @click.stop
          @click.capture="onPanelClickCapture"
          @pointerdown="onPanelDown"
          @pointermove="onPanelMove"
          @pointerup="onPanelUp"
          @pointercancel="onPanelUp"
        >
          <div v-if="swipeable" class="q-action-sheet__handle" aria-hidden="true">
            <span class="q-action-sheet__handle-bar" />
          </div>

          <h2 v-if="title" class="q-action-sheet__title">{{ title }}</h2>

          <div class="q-action-sheet__options" role="listbox">
            <button
              v-for="(opt, i) in options"
              :key="getKey(opt, i)"
              type="button"
              role="option"
              class="q-action-sheet__option"
              :style="optionStyle(opt)"
              @click="onSelect(opt)"
            >
              <Icon :icon="opt.icon" v-if="opt.icon" class="q-action-sheet__option-icon" aria-hidden="true" />
              <span class="q-action-sheet__option-text">
                <span class="q-action-sheet__option-label">{{ opt.label }}</span>
                <span v-if="opt.description" class="q-action-sheet__option-description">{{ opt.description }}</span>
              </span>
              <Icon :icon="opt.iconRight" v-if="opt.iconRight" class="q-action-sheet__option-icon" aria-hidden="true" />
            </button>
          </div>

          <button
            v-if="cancel !== false"
            type="button"
            class="q-action-sheet__cancel"
            @click="dismiss"
          >
            {{ cancelLabel }}
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
