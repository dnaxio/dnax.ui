<script lang="ts">
// QDialog — modale type Dialog shadcn-vue (reka-ui), API Quasar.
// <q-dialog v-model="open" persistent position="bottom"> + QDialogTrigger/Header/Footer
import type { InjectionKey } from "vue"

export interface DialogContext {
  setOpen: (v: boolean) => void
}

export const qDialogKey: InjectionKey<DialogContext> = Symbol("q-dialog")
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from "vue"
import type { StyleValue } from "vue"
import { cn } from "../lib/utils"
import { radiusStyleNative, useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"
import { useOverlayBack } from "../lib/overlayBack"
import { markOverlayClose } from "../lib/closeOverlay"
import {
  dialogSwipeCloses,
  dialogSwipeOffset,
  dialogSwipeSpec,
  dialogSwipeTransform,
} from "../lib/dialogSwipe"

type DialogPosition = "standard" | "top" | "right" | "bottom" | "left"

interface Props {
  /** Ouvert (v-model) */
  modelValue?: boolean
  /** Ne se ferme ni au backdrop ni à Échap */
  persistent?: boolean
  /** Plein écran */
  maximized?: boolean
  /** Position : standard (centré) | top | right | bottom | left */
  position?: DialogPosition
  /** Coins droits */
  square?: boolean
  /** Coins arrondis : true = md, ou échelle xs|sm|md|lg (none = carré) */
  radius?: RadiusProp
  fullWidth?: boolean
  fullHeight?: boolean
  contentClass?: string
  /** Style(s) du panneau — string, objet ou tableau (comme la prop style de Vue) */
  contentStyle?: StyleValue
  noBackdropDismiss?: boolean
  noEscDismiss?: boolean
  /** Animation : fade | zoom | slide-up | slide-down | sheet-up | sheet-down
   *  (même glissement que slide, ouverture qui décélère en fin de course) |
   *  slide-left | slide-right | swipe-left | swipe-right (sinon basée sur position) */
  transition?: "fade" | "zoom" | "slide-up" | "slide-down" | "sheet-up" | "sheet-down" | "slide-left" | "slide-right" | "swipe-left" | "swipe-right"
  /** Durée des transitions d'entrée/sortie en ms (défaut CSS : ~200ms entrée, ~150ms sortie) */
  transitionDuration?: number
  /** Courbe d'easing de l'OUVERTURE — valeur CSS ("cubic-bezier(0.32, 0.72, 0, 1)",
   *  "ease-out", "linear"…) — défaut : courbe propre à chaque transition
   *  (sheet-* = décélération en fin de course, slide-* = ease…) */
  transitionEasingEnter?: string
  /** Courbe d'easing de la FERMETURE — même principe que transition-easing-enter */
  transitionEasingLeave?: string
  /** Glisser le panneau pour fermer : une poignée apparaît sur le bord intérieur du
   *  dialog et le geste va vers le bord dont il sort (sens déduit de `position` — bas
   *  pour bottom/standard, haut pour top, gauche pour left, droite pour right).
   *  Sans effet si `persistent`. */
  swipeable?: boolean
  /** Seuil de drag (px) au-delà duquel on ferme (avec `swipeable`) */
  dragThreshold?: number
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  persistent: false,
  maximized: false,
  position: "standard",
  square: false,
  fullWidth: false,
  fullHeight: false,
  contentClass: "",
  contentStyle: "",
  noBackdropDismiss: false,
  noEscDismiss: false,
  transitionDuration: undefined,
  transitionEasingEnter: "",
  transitionEasingLeave: "",
  swipeable: false,
  dragThreshold: 80,
})

const emit = defineEmits<{
  "update:modelValue": [value: boolean]
  show: []
  hide: []
}>()

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
})

provide<DialogContext>(qDialogKey, {
  setOpen: (v) => {
    open.value = v
  },
})

// Échap + verrouillage du scroll du body
const onDocKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && open.value && !props.persistent && !props.noEscDismiss) {
    open.value = false
  }
}

// « Retour » navigateur → ferme le dialog au lieu de naviguer
useOverlayBack(open, () => { open.value = false }, "QDialog")

// v-close : marque l'overlay comme fermable (la directive remonte jusqu'ici)
const markOverlay = (el: unknown) => {
  markOverlayClose(el as HTMLElement | null, () => { open.value = false })
}

// — Verrou du scroll de la page derrière le dialog —
// Compteur module-level + suivi par instance : chaque dialog verrouille au plus
// une fois et déverrouille au plus une fois → pile de dialogs ($q.dialog) sans
// déverrouillage prématuré. Verrouille html + body (iOS Safari ignore
// overflow:hidden sur body seul).
let scrollLockCount = 0
function setBodyScrollLock(locked: boolean) {
  if (typeof document === "undefined") return
  scrollLockCount = Math.max(0, scrollLockCount + (locked ? 1 : -1))
  const on = scrollLockCount > 0
  document.documentElement.style.overflow = on ? "hidden" : ""
  document.body.style.overflow = on ? "hidden" : ""
}

let didLock = false
const lockIf = (v: boolean) => {
  if (v && !didLock) {
    didLock = true
    setBodyScrollLock(true)
  }
  else if (!v && didLock) {
    didLock = false
    setBodyScrollLock(false)
  }
}

onMounted(() => lockIf(props.modelValue))
watch(open, lockIf)
onBeforeUnmount(() => {
  if (didLock) setBodyScrollLock(false)
})

onMounted(() => {
  if (typeof document !== "undefined") document.addEventListener("keydown", onDocKeydown)
})
onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("keydown", onDocKeydown)
  }
  if (didLock) setBodyScrollLock(false)
})

const overlayClasses = computed(() => cn("q-dialog__overlay", `q-dialog__overlay--${props.position}`))

// radius : prop explicite > composantProps.QDialog.radius ; échelle → --q-radius
const effectiveRadius = useRadius("QDialog", () => props.radius)
const roundedStyle = computed(() => radiusStyleNative(effectiveRadius.value))

// — Swipe to dismiss (`swipeable`) : la poignée saisit le geste, le panneau suit le
//   pointeur sur l'axe de sa position, et se ferme au-delà de `dragThreshold`.
//   Geste désactivé si `persistent` (comme le backdrop et Échap).
const contentRef = ref<HTMLElement | null>(null)
const dragging = ref(false)
let swipeStartX = 0
let swipeStartY = 0
let swipeOffset = 0

const swipeSpec = computed(() => dialogSwipeSpec(props.position))

const swipeEnabled = computed(() => props.swipeable && !props.persistent)

const onSwipeDown = (e: PointerEvent) => {
  if (!swipeEnabled.value || !open.value) return
  if (e.pointerType === "mouse" && e.button !== 0) return
  try {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  } catch {
    /* sans capture, le geste suit tant que le pointeur reste sur la poignée */
  }
  swipeStartX = e.clientX
  swipeStartY = e.clientY
  swipeOffset = 0
  dragging.value = true
}

const onSwipeMove = (e: PointerEvent) => {
  if (!dragging.value) return
  swipeOffset = dialogSwipeOffset(swipeSpec.value, e.clientX - swipeStartX, e.clientY - swipeStartY)
  if (contentRef.value) {
    contentRef.value.style.transform = swipeOffset > 0
      ? dialogSwipeTransform(swipeSpec.value, swipeOffset)
      : ""
  }
}

const onSwipeUp = () => {
  if (!dragging.value) return
  dragging.value = false
  const moved = swipeOffset
  swipeOffset = 0

  if (dialogSwipeCloses(moved, props.dragThreshold)) {
    // On laisse le transform en place : la transition de sortie part de la position
    // atteinte par le doigt (sa keyframe implicite « from » est le transform inline).
    open.value = false
    return
  }
  if (contentRef.value) contentRef.value.style.transform = ""
}

const contentClasses = computed(() =>
  cn(
    "q-dialog__content",
    `q-dialog__content--${props.position}`,
    props.maximized && "q-dialog__content--maximized",
    props.square && "q-dialog__content--square",
    props.fullWidth && "q-dialog__content--full-width",
    props.fullHeight && "q-dialog__content--full-height",
    props.swipeable && "q-dialog__content--swipeable",
    props.swipeable && `q-dialog__content--swipe-${swipeSpec.value.direction}`,
    dragging.value && "q-dialog__content--dragging",
    props.contentClass,
  ),
)

// Nom de la transition : custom (prop) ou défaut basé sur position
const transitionName = computed(() =>
  props.transition ? `q-dialog-${props.transition}` : "q-dialog",
)

// Réglages des transitions (durée + courbes d'easing) exposés en variables CSS
// sur l'overlay : --q-dialog-duration-enter/leave et
// --q-dialog-easing-enter/leave (consommées par styles/main.css).
const transitionStyle = computed<StyleValue>(() => {
  const style: Record<string, string> = {}
  if (props.transitionDuration) {
    style["--q-dialog-duration-enter"] = `${props.transitionDuration}ms`
    style["--q-dialog-duration-leave"] = `${props.transitionDuration}ms`
  }
  if (props.transitionEasingEnter) style["--q-dialog-easing-enter"] = props.transitionEasingEnter
  if (props.transitionEasingLeave) style["--q-dialog-easing-leave"] = props.transitionEasingLeave
  return style
})
</script>

<template>
  <Teleport to="body">
    <Transition :name="transitionName" @after-enter="emit('show')" @after-leave="emit('hide')">
      <div
        v-if="open"
        :ref="markOverlay"
        class="q-dialog__overlay"
        :class="overlayClasses"
        :style="transitionStyle"
        @mousedown.self="!persistent && !noBackdropDismiss && (open = false)"
      >
        <div
          v-if="open"
          ref="contentRef"
          class="q-dialog__content"
          :class="contentClasses"
          :style="[contentStyle, roundedStyle]"
          role="dialog"
          aria-modal="true"
          @mousedown.stop
        >
          <div
            v-if="swipeable"
            class="q-dialog__handle"
            :class="`q-dialog__handle--${swipeSpec.direction}`"
            aria-hidden="true"
            @pointerdown="onSwipeDown"
            @pointermove="onSwipeMove"
            @pointerup="onSwipeUp"
            @pointercancel="onSwipeUp"
          >
            <span class="q-dialog__handle-bar" />
          </div>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
