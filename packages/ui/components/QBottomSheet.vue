<script lang="ts">
// QBottomSheet — bottom sheet type Drawer shadcn-vue (vaul), style Quasar :
// <q-bottom-sheet v-model="open"> + slot trigger / QBottomSheetHeader / QBottomSheetFooter
// Drag vers le bas pour fermer, backdrop, Échap, safe-area bottom.
//
// Points d'ancrage (style Ionic) : `:breakpoints="[0.25, 0.5, 0.75]"` pose le panneau sur
// des fractions de la hauteur de vue, la poignée (ou le clavier) passant de l'une à
// l'autre. Le contenu reste **défilable à chaque point d'ancrage** : c'est la poignée qui
// pilote la hauteur, jamais le scroll.
import type { InjectionKey, Ref } from "vue"

export interface BottomSheetContext {
  open: Readonly<Ref<boolean>>
  setOpen: (v: boolean) => void
}

export const qBottomSheetKey: InjectionKey<BottomSheetContext> = Symbol("q-bottom-sheet")
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from "vue"
import {
  clampRatio,
  nearestBreakpoint,
  normalizeBreakpoints,
  ratioFromDrag,
  releaseBreakpoint,
  stepBreakpoint,
} from "../lib/bottomSheet"
import { cn } from "../lib/utils"
import { radiusStyleNative, useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"
import { useOverlayBack } from "../lib/overlayBack"
import { markOverlayClose } from "../lib/closeOverlay"

interface Props {
  /** Ouvert (v-model) */
  modelValue?: boolean
  /** Ne se ferme ni au backdrop ni à Échap */
  persistent?: boolean
  /** **Sans backdrop** : le fond n'est pas assombri et reste **interactif** (les clics le
   *  traversent) — le clic à côté ne ferme donc plus le panneau. Échap, bouton « retour »
   *  et `v-model` restent les moyens de le fermer (voir aussi `persistent`). */
  seamless?: boolean
  /** Largeur max du panneau */
  width?: string
  /** Hauteur du panneau (sinon max-height 90vh) */
  height?: string
  /** Arrondi des coins hauts : true | false | valeur CSS. `false` = carré ; une
   *  valeur CSS (`"24px"`, `"0"`) l'emporte ; `true` (défaut) → radius du
   *  q-config-provider (voir `radius`), sinon 16px (forme iOS du panneau). */
  rounded?: boolean | string
  /** Coins hauts arrondis par échelle : true = md, ou none|xs|sm|md|lg.
   *  Défaut : le radius global de q-config-provider (componentProps.QBottomSheet
   *  puis componentProps.default), comme QCard/QDialog s'il existe — sinon 16px. */
  radius?: RadiusProp
  /** Ombre du panneau : `true` (défaut — automatiquement **adoucie** en mode `seamless`,
   *  où il n'y a pas de fond assombri derrière), `false` (aucune ombre) ou une valeur CSS
   *  (`"0 8px 30px rgb(0 0 0 / 0.25)"`). Surchargeable en CSS via `--q-bs-shadow`. */
  shadow?: boolean | string
  dark?: boolean
  /** Fond translucide (frosted glass) : true = 70%, ou valeur % */
  translucent?: boolean | number
  /** Glassmorphism marqué (même recette que `q-header` / `q-footer`) : fond très translucide
   *  + flou fort + bordure claire. **Prioritaire sur `translucent`** ; le flou et le fond
   *  des textes se règlent par `--q-glass-blur` / `--q-glass-bg`. */
  glass?: boolean
  /** Glisser le panneau vers le bas pour fermer — **actif par défaut** (tactile, depuis
   *  n'importe où sur le panneau tant que le contenu est remonté en haut, pas seulement la
   *  poignée). `false` pour le désactiver : la poignée reste glissable. */
  swipeable?: boolean
  /** Seuil de drag (px) au-delà duquel on ferme */
  dragThreshold?: number
  /** Animation d'ouverture : slide-up (défaut) | fade | zoom */
  transition?: "slide-up" | "fade" | "zoom"
  /** Durée des transitions d'entrée/sortie en ms */
  transitionDuration?: number
  /** Style du panneau (variables de thème pour les contenus téléportés) */
  contentStyle?: Record<string, string>
  /** Points d'ancrage : fractions de la hauteur de vue où le panneau peut se poser,
   *  ex. `[0.25, 0.5, 0.75]` (comme Ionic). Le contenu reste défilable à chaque point
   *  d'ancrage et c'est la poignée qui fait grandir/rétrécir le panneau ; `0` est accepté
   *  et vaut « fermé ». Sans cette prop, le panneau prend la hauteur de son contenu
   *  (bornée par `max-height` / 90vh). */
  breakpoints?: number[] | string
  /** Point d'ancrage courant (`v-model:breakpoint`) : point de départ à l'ouverture, puis
   *  suivi des drags. Une valeur absente de `breakpoints` est ramenée au plus proche. */
  breakpoint?: number
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  persistent: false,
  seamless: false,
  width: "640px",
  rounded: true,
  shadow: true,
  dark: false,
  glass: false,
  swipeable: true,
  dragThreshold: 80,
})

const emit = defineEmits<{
  "update:modelValue": [value: boolean]
  /** Nouveau point d'ancrage retenu (`v-model:breakpoint`) */
  "update:breakpoint": [value: number]
}>()

const open = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
})

provide<BottomSheetContext>(qBottomSheetKey, {
  open,
  setOpen: (v) => {
    open.value = v
  },
})

// « Retour » navigateur → ferme le bottom sheet au lieu de naviguer
useOverlayBack(open, () => { open.value = false }, "QBottomSheet")

// v-close : marque l'overlay comme fermable (la directive remonte jusqu'ici)
const markOverlay = (el: unknown) => {
  markOverlayClose(el as HTMLElement | null, () => { open.value = false })
}

// Échap + verrouillage du scroll du body
const onDocKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && open.value && !props.persistent) open.value = false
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

// — Points d'ancrage (breakpoints) : le panneau se pose sur des fractions de la hauteur
//   de vue (`:breakpoints="[0.25, 0.5, 0.75]"`). Contrairement au drag historique (qui
//   translate le panneau), on pilote ici sa **hauteur** : le contenu se réagence et reste
//   défilable à chaque point d'ancrage (cf. `lib/bottomSheet.ts`, pur et testé).
const anchors = computed(() => normalizeBreakpoints(props.breakpoints))
const usesBreakpoints = computed(() => anchors.value.length > 0)

/** Fraction courante du panneau (1 = pleine hauteur) */
const currentRatio = ref(1)

/** Dernière valeur **communiquée** au parent (`v-model:breakpoint`) : évite un événement
 *  inutile quand le panneau retombe sur le même point d'ancrage. */
let committedRatio = 1

/** Point d'ancrage demandé par la prop `breakpoint`, ramené à la liste */
const requestedBreakpoint = computed(() => {
  if (typeof props.breakpoint !== "number") return undefined
  return usesBreakpoints.value
    ? nearestBreakpoint(props.breakpoint, anchors.value)
    : clampRatio(props.breakpoint)
})

watch(
  [open, requestedBreakpoint, anchors],
  () => {
    if (!open.value) return
    currentRatio.value = requestedBreakpoint.value ?? anchors.value[0] ?? 1
    committedRatio = currentRatio.value
  },
  { immediate: true },
)

/** Hauteur de vue de référence (barre d'URL mobile exclue quand elle est connue) */
const viewportHeight = () =>
  typeof window === "undefined" ? 0 : (window.visualViewport?.height ?? window.innerHeight)

/** Pose le panneau sur un point d'ancrage et prévient le parent si la valeur change */
const applyBreakpoint = (value: number) => {
  currentRatio.value = value
  if (value === committedRatio) return
  committedRatio = value
  emit("update:breakpoint", value)
}

const stepToBreakpoint = (direction: 1 | -1) => {
  if (!usesBreakpoints.value) return
  applyBreakpoint(stepBreakpoint(currentRatio.value, anchors.value, direction))
}

// — Drag to dismiss (pattern vaul) —
const panelRef = ref<HTMLElement | null>(null)
const dragging = ref(false)
let startY = 0
let currentDy = 0
let startRatio = 1

/** Début d'un drag (poignée OU swipe tactile sur le panneau) */
const beginDrag = (clientY: number) => {
  startY = clientY
  currentDy = 0
  startRatio = currentRatio.value
  dragging.value = true
}

/** Déplacement du drag : le panneau suit le doigt (`dy` = delta vertical en px) */
const moveDrag = (dy: number) => {
  currentDy = dy

  if (usesBreakpoints.value) {
    // La hauteur suit le doigt (bornée au plus haut point d'ancrage)
    const highest = Math.max(...anchors.value)
    currentRatio.value = Math.min(highest, ratioFromDrag(startRatio, currentDy, viewportHeight()))
    return
  }

  currentDy = Math.max(0, dy)
  if (panelRef.value) panelRef.value.style.transform = `translateY(${currentDy}px)`
}

/** Fin du drag : ferme si le seuil est dépassé, sinon le panneau revient en place */
const endDrag = () => {
  if (!dragging.value) return
  dragging.value = false

  if (usesBreakpoints.value) {
    const height = viewportHeight()
    const threshold = height > 0 ? props.dragThreshold / height : 0.15
    const release = releaseBreakpoint(currentRatio.value, anchors.value, threshold)

    if (release.close) {
      open.value = false
      currentRatio.value = anchors.value[0] ?? 1
      committedRatio = currentRatio.value
    } else if (release.breakpoint !== undefined) {
      applyBreakpoint(release.breakpoint)
    }

    currentDy = 0
    return
  }

  if (currentDy > props.dragThreshold) open.value = false
  else if (panelRef.value) panelRef.value.style.transform = ""
  currentDy = 0
}

const onHandleDown = (e: PointerEvent) => {
  // capture du pointeur : peut échouer (pointeur déjà relâché, événement synthétique)
  try {
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  } catch {
    /* sans capture, le drag suit tant que le pointeur reste sur la poignée */
  }
  beginDrag(e.clientY)
}

const onHandleMove = (e: PointerEvent) => {
  if (!dragging.value) return
  moveDrag(e.clientY - startY)
}

const onHandleUp = () => endDrag()

// — Swipe tactile sur le panneau (par défaut) : sur mobile on tire le sheet vers le bas
//   depuis n'importe où — pas obligé de viser la poignée. Le geste n'est capté que si le
//   contenu est remonté en haut (sinon on laisse le scroll natif), verticalement vers le
//   bas, et hors champs de saisie. Listener `touchmove` non-passif → preventDefault()
//   coupe le rebond/scroll natif pendant le drag.
let touchTracking = false
let touchDragging = false
let touchStartX = 0
let touchStartY = 0

/** Un ancêtre (sous le panneau) est déjà défilé : le geste appartient au scroll. */
const scrollIsNotTop = (el: Element | null): boolean => {
  let node: Element | null = el
  while (node && node !== panelRef.value) {
    if (node.scrollTop > 0) return true
    node = node.parentElement
  }
  return false
}

const onTouchStart = (e: TouchEvent) => {
  if (!props.swipeable || !open.value) return
  if (e.touches.length !== 1) return
  const touch = e.touches[0]!
  const target = e.target as Element | null
  // la poignée a son propre drag (pointer events) ; les champs gardent leur geste
  if (target?.closest?.(".q-bottom-sheet__handle")) return
  if (target?.closest?.("input, textarea, select, [contenteditable]")) return
  if (scrollIsNotTop(target)) return
  touchStartX = touch.clientX
  touchStartY = touch.clientY
  touchTracking = true
  touchDragging = false
}

const onTouchMove = (e: TouchEvent) => {
  if (!touchTracking) return
  const touch = e.touches[0]
  if (!touch) return
  const dy = touch.clientY - touchStartY
  const dx = touch.clientX - touchStartX

  if (!touchDragging) {
    // Geste horizontal (carrousel, swipe d'une carte…) → on laisse passer
    if (Math.abs(dx) > Math.abs(dy)) {
      touchTracking = false
      return
    }
    // Vers le haut, ou à peine bougé → scroll normal du contenu
    if (dy <= 0) {
      touchTracking = false
      return
    }
    if (dy < 6) return
    touchDragging = true
    beginDrag(touchStartY)
  }

  // empêche le scroll/rebond natif pendant que le panneau suit le doigt
  e.preventDefault()
  moveDrag(dy)
}

const onTouchEnd = () => {
  if (!touchTracking) return
  touchTracking = false
  if (!touchDragging) return
  touchDragging = false
  endDrag()
}

/** Poignée au clavier : Entrée / Espace passe au point d'ancrage suivant (Maj : précédent) */
const onHandleKeydown = (e: KeyboardEvent) => {
  if (!usesBreakpoints.value) return
  if (e.key !== "Enter" && e.key !== " ") return
  e.preventDefault()
  stepToBreakpoint(e.shiftKey ? -1 : 1)
}

const panelStyle = computed<Record<string, string>>(() => ({
  maxWidth: props.width,
  // `height` est ignoré en mode breakpoints : la hauteur vient du point d'ancrage
  ...(props.height && !usesBreakpoints.value ? { height: props.height } : {}),
  ...(usesBreakpoints.value ? { "--q-bs-breakpoint": `${currentRatio.value}` } : {}),
}))

// radius : `rounded` explicite (false = carré, chaîne CSS = telle quelle) sinon
// `radius` prop > componentProps.QBottomSheet.radius > componentProps.default.radius
// (le radius du q-config-provider, comme QCard/QDialog/QActionSheet). Sans valeur →
// le CSS garde 16px (forme iOS du panneau).
const effectiveRadius = useRadius("QBottomSheet", () => props.radius)
const radiusStyle = computed<Record<string, string> | undefined>(() => {
  if (props.rounded === false) return { borderRadius: "0" }
  if (typeof props.rounded === "string") return { borderRadius: props.rounded }
  const style = radiusStyleNative(effectiveRadius.value)
  return style ? { "--q-bottom-sheet-radius": style["--q-radius"]! } : undefined
})

/** Ombre : `false` → aucune, une chaîne → telle quelle, `true` → le défaut CSS (adouci en
 *  `seamless`). On passe par `--q-bs-shadow` pour que le défaut reste thémable en CSS. */
const shadowStyle = computed<Record<string, string> | undefined>(() => {
  if (props.shadow === false) return { "--q-bs-shadow": "none" }
  if (typeof props.shadow === "string" && props.shadow.trim() !== "") {
    return { "--q-bs-shadow": props.shadow.trim() }
  }
  return undefined
})

// Nom de transition : q-bs (défaut slide-up) | q-bs-fade | q-bs-zoom
const transitionName = computed(() =>
  props.transition ? `q-bs-${props.transition}` : "q-bs",
)

// Durée (ms) → variables consommées par les transitions/animations CSS
const transitionStyle = computed<Record<string, string> | undefined>(() =>
  props.transitionDuration
    ? {
        "--q-bs-duration-enter": `${props.transitionDuration}ms`,
        "--q-bs-duration-leave": `${props.transitionDuration}ms`,
      }
    : undefined,
)

const panelClasses = computed(() =>
  cn(
    "q-bottom-sheet__panel",
    usesBreakpoints.value && "q-bottom-sheet__panel--breakpoints",
    props.rounded === false && "q-bottom-sheet__panel--square",
    props.dark && "q-bottom-sheet__panel--dark",
    (props.translucent === true || typeof props.translucent === "number") && "q-bottom-sheet__panel--translucent",
    props.glass && "q-bottom-sheet__panel--glass",
    dragging.value && "q-bottom-sheet__panel--dragging",
  ),
)

const translucentStyle = computed<Record<string, string> | undefined>(() =>
  props.translucent === true || typeof props.translucent === "number"
    ? { "--q-translucent-opacity": `${typeof props.translucent === "number" ? props.translucent : 70}%` }
    : undefined,
)

defineExpose({
  /** Point d'ancrage courant (fraction), quand `breakpoints` est utilisé */
  breakpoint: computed(() => (usesBreakpoints.value ? currentRatio.value : undefined)),
  /** Amène le panneau au point d'ancrage le plus proche de `value` */
  setBreakpoint(value: number) {
    if (!usesBreakpoints.value) return
    applyBreakpoint(nearestBreakpoint(value, anchors.value))
  },
  /** Passe au point d'ancrage suivant (`1`) ou précédent (`-1`) */
  stepBreakpoint: stepToBreakpoint,
})
</script>

<template>
  <span v-if="$slots.trigger" class="q-bottom-sheet__trigger" @click="open = true">
    <slot name="trigger" />
  </span>

  <Teleport to="body">
    <Transition :name="transitionName" :duration="transitionDuration">
      <div
        v-if="open"
        :ref="markOverlay"
        class="q-bottom-sheet__overlay"
        :class="cn(seamless && 'q-bottom-sheet__overlay--seamless')"
        @click="!persistent && !seamless && (open = false)"
      >
        <div
          ref="panelRef"
          class="q-bottom-sheet__panel"
          :class="panelClasses"
          :style="[panelStyle, radiusStyle, shadowStyle, translucentStyle, transitionStyle, props.contentStyle]"
          role="dialog"
          aria-modal="true"
          @click.stop
          @touchstart="onTouchStart"
          @touchmove="onTouchMove"
          @touchend="onTouchEnd"
          @touchcancel="onTouchEnd"
        >
          <div
            class="q-bottom-sheet__handle"
            :role="usesBreakpoints ? 'button' : undefined"
            :tabindex="usesBreakpoints ? 0 : undefined"
            :aria-label="usesBreakpoints ? 'Changer la hauteur du panneau' : undefined"
            @pointerdown="onHandleDown"
            @pointermove="onHandleMove"
            @pointerup="onHandleUp"
            @pointercancel="onHandleUp"
            @keydown="onHandleKeydown"
          >
            <span class="q-bottom-sheet__handle-bar" />
          </div>
          <div class="q-bottom-sheet__body">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
