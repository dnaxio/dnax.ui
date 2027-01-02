<script lang="ts">
// QSectionProgress — une pastille flottante qui dit OÙ on en est dans une page et
// DANS QUELLE PARTIE on se trouve (SectionProgress des composants panelui) : un
// anneau rempli selon le défilement, et à côté le titre de la section lue. Pressée,
// elle s'ouvre en liste de sections et saute à n'importe laquelle.
//
// Deux lectures, un seul contrôle : le pourcentage dit combien il reste, le nom de
// section dit ce qu'on lit. L'un sans l'autre laisse l'autre question ouverte.
//
// Contexte fourni aux QSectionProgressItem : la valeur active et la sélection.
import type { ComputedRef, InjectionKey } from "vue"

export interface SectionProgressContext {
  /** Id de la section active */
  activeValue: ComputedRef<string | undefined>
  /** Choisir une section (depuis la liste) — émet, ferme le panneau */
  choose: (value: string) => void
}

export const qSectionProgressKey: InjectionKey<SectionProgressContext> = Symbol("q-section-progress")
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, useSlots, watch } from "vue"
import type { VNode } from "vue"
import { cn } from "../lib/utils"
import { useConfigLang } from "../lib/useComponentProps"
import { useOverlayBack } from "../lib/overlayBack"
import {
  isTopPlacement,
  normalizeSectionProgressColor,
  normalizeSectionProgressPlacement,
  progressFraction,
  progressPercent,
  ringDash,
  sectionProgressAriaLabel,
  sectionProgressTexts,
  sectionProgressTint,
  SP_JUMP_TIMEOUT,
  SP_OFFSET_DEFAULT,
  SP_REVEAL_AT_DEFAULT,
  SP_RING_CIRCUMFERENCE,
  SP_RING_RADIUS,
  SP_RING_SIZE,
  SP_RING_STROKE,
  clampProgress,
} from "../lib/sectionProgress"
import type { SectionProgressColor, SectionProgressPlacement } from "../lib/sectionProgress"
import type { ScrollSectionsPosition } from "../lib/scrollSections"
import QSectionProgressItem from "./QSectionProgressItem.vue"

interface Props {
  /** Id de la section active (v-model) — pilotée par le défilement, en général */
  modelValue?: string
  /** Section de départ quand non contrôlé */
  defaultValue?: string
  /**
   * La position de défilement dont l'anneau est rempli (celle de
   * `useScrollSections`). Sans elle (et sans `progress`), la pastille suit le
   * défilement de la page.
   */
  scroll?: ScrollSectionsPosition
  /** Remplir l'anneau depuis une valeur à soi, entre 0 et 1 — rien n'est dérivé */
  progress?: number
  /** Panneau ouvert (v-model:open) */
  open?: boolean
  /** Panneau ouvert au départ quand non contrôlé */
  defaultOpen?: boolean
  /** Où la pastille flotte : un coin ou un bord (défaut : bottom-center) */
  placement?: SectionProgressPlacement
  /** Écart entre la pastille et le bord de la zone sûre, en px (16) */
  offset?: number
  /**
   * Distance de défilement, en px, avant que la pastille apparaisse (64).
   * 0 : visible dès la première image. Elle ne se cache plus ensuite.
   */
  revealAt?: number
  /** Vibre à chaque changement de section (navigator.vibrate quand il existe) */
  haptics?: boolean
  /** Nom du contrôle pour le lecteur d'écran (défaut : « Sections ») */
  label?: string
  /**
   * Élément auquel la pastille est ancrée (position absolue dans cet élément,
   * qui doit être positionné). Sans lui, elle flotte sur la fenêtre (position fixe).
   */
  container?: HTMLElement | string | null
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
  defaultValue: undefined,
  scroll: undefined,
  progress: undefined,
  // ⚠️ `undefined` obligatoire : un booléen absent serait casté en false
  open: undefined,
  defaultOpen: false,
  placement: "bottom-center",
  offset: SP_OFFSET_DEFAULT,
  revealAt: SP_REVEAL_AT_DEFAULT,
  haptics: false,
  label: undefined,
  container: undefined,
})

const emit = defineEmits<{
  /** Une section a été choisie dans la liste (v-model) */
  "update:modelValue": [value: string]
  /** Une section a été choisie dans la liste — déclenchez le défilement ici */
  "value-change": [value: string]
  /** Le panneau s'ouvre ou se ferme (v-model:open) */
  "update:open": [open: boolean]
  /** Le panneau s'est ouvert ou fermé, quelle qu'en soit la cause */
  "open-change": [open: boolean]
}>()

const slots = useSlots()
const lang = useConfigLang()

const texts = computed(() => sectionProgressTexts(lang.value))
const labelText = computed(() => props.label || texts.value.label)
const placement = computed(() => normalizeSectionProgressPlacement(props.placement))
const atTop = computed(() => isTopPlacement(placement.value))

/* ── Section active : v-model (ou état interne si non contrôlé) ─────────────── */

const internalValue = ref<string | undefined>(props.defaultValue)
const currentValue = computed(() => props.modelValue ?? internalValue.value)

/* ── Ouverture du panneau ───────────────────────────────────────────────────── */

const internalOpen = ref(props.defaultOpen)
const isOpen = computed(() => props.open ?? internalOpen.value)

const setOpen = (value: boolean) => {
  if (value === isOpen.value) return
  if (props.open === undefined) internalOpen.value = value
  emit("update:open", value)
  emit("open-change", value)
}

const close = () => setOpen(false)
const toggle = () => setOpen(!isOpen.value)

// Le bouton « retour » referme le panneau (pile d'overlays partagée)
useOverlayBack(
  computed<boolean>({
    get: () => isOpen.value,
    set: (value: boolean) => setOpen(value),
  }),
  close,
  "QSectionProgress",
)

/* ── Les sections : lues dans le slot (elles portent valeur, couleur, libellé) ── */

interface SpItem {
  value: string
  color: SectionProgressColor
  tint: string
  /** Le titre en texte brut — pour le lecteur d'écran */
  label: string
}

const textOf = (nodes: unknown): string => {
  if (nodes == null) return ""
  if (typeof nodes === "string" || typeof nodes === "number") return String(nodes)
  if (Array.isArray(nodes)) return nodes.map(textOf).join("")
  if (typeof nodes === "object" && "children" in (nodes as VNode)) {
    return textOf((nodes as VNode).children)
  }
  return ""
}

const items = (): SpItem[] => {
  const out: SpItem[] = []
  const visit = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue
      const vnode = node as VNode
      if (vnode.type === QSectionProgressItem) {
        const p = (vnode.props ?? {}) as { value?: unknown; color?: string }
        if (typeof p.value !== "string") continue
        const color = normalizeSectionProgressColor(p.color)
        // Le contenu du slot de l'item = son libellé (affiché dans la pastille)
        const children = vnode.children as unknown
        const content =
          children && typeof children === "object" && "default" in (children as object)
            ? (children as { default: () => unknown }).default()
            : children
        out.push({ value: p.value, color, tint: sectionProgressTint(color), label: textOf(content).trim() })
      } else if (Array.isArray((vnode as VNode).children)) {
        // Fragment (v-for) : descendre
        visit((vnode as VNode).children)
      }
    }
  }
  visit(slots.default?.())
  return out
}

const activeItem = (): SpItem | undefined => {
  const list = items()
  return list.find((item) => item.value === currentValue.value) ?? list[0]
}

/* ── Progression : celle de `scroll`, sinon `progress`, sinon la page ───────── */

const winScroll = ref({ offset: 0, viewport: 0, content: 0 })

const readWindow = () => {
  if (typeof window === "undefined") return
  winScroll.value = {
    offset: window.scrollY,
    viewport: window.innerHeight,
    content: document.documentElement.scrollHeight,
  }
}

/** La source : le défilement fourni, sinon la page — null quand `progress` est donné */
const source = computed<{ offset: number; viewport: number; content: number } | null>(() => {
  if (props.scroll) {
    return {
      offset: props.scroll.offset?.value ?? 0,
      viewport: props.scroll.viewport?.value ?? 0,
      content: props.scroll.content?.value ?? 0,
    }
  }
  if (props.progress !== undefined) return null
  return winScroll.value
})

const filled = computed(() => {
  if (props.progress !== undefined) return clampProgress(props.progress)
  const src = source.value
  if (!src) return 0
  return progressFraction(src.offset, src.viewport, src.content)
})

const percent = computed(() => progressPercent(filled.value))
const dash = computed(() => ringDash(filled.value))

/* — Apparition : rien sur le premier écran, puis la pastille reste — */
const revealed = computed(() => {
  const src = source.value
  if (!src) return true
  return src.offset >= props.revealAt
})

/* — Couleur de la section active (anneau, libellé, voile) — */
const tint = computed(() => activeItem()?.tint ?? sectionProgressTint("foreground"))

/* ── Choix d'une section, et vibration pour celles qu'on traverse ───────────── */

let jumpingTo: string | null = null
let jumpTimer: ReturnType<typeof setTimeout> | null = null

const endJump = () => {
  jumpingTo = null
  if (jumpTimer) {
    clearTimeout(jumpTimer)
    jumpTimer = null
  }
}

const vibrate = () => {
  if (typeof navigator === "undefined") return
  const nav = navigator as Navigator & { vibrate?: (pattern: number) => boolean }
  if (typeof nav.vibrate === "function") nav.vibrate(8)
}

const choose = (value: string) => {
  jumpingTo = value
  if (jumpTimer) clearTimeout(jumpTimer)
  // Filet de sécurité : un saut qui n'arrive jamais ne doit pas couper les
  // changements de section pour toujours.
  jumpTimer = setTimeout(endJump, SP_JUMP_TIMEOUT)
  if (props.modelValue === undefined) internalValue.value = value
  emit("update:modelValue", value)
  emit("value-change", value)
  setOpen(false)
}

// Le contexte des items : la valeur active (réactive) et la sélection
provide(qSectionProgressKey, {
  activeValue: computed(() => currentValue.value),
  choose,
})

// Depuis la valeur résolue : une section rejointe au défilement vibre aussi.
// Un sauté (choix dans la liste) passe toutes les sections intermédiaires — on
// n'en fait pas un changement.
watch(currentValue, (value) => {
  if (jumpingTo !== null) {
    if (value !== jumpingTo) return
    endJump()
  }
  if (props.haptics) vibrate()
})

/* ── Ancre : la fenêtre (plein écran) ou un élément (sur son rectangle) ────── */

const containerEl = (): HTMLElement | null => {
  if (typeof document === "undefined") return null
  const raw = props.container
  if (!raw) return null
  if (typeof raw === "string") return document.querySelector<HTMLElement>(raw)
  return raw instanceof HTMLElement ? raw : null
}

/** Rectangle du conteneur (position fixe) — recopié sur la racine, qui garde
 *  `position: fixed` même ancrée : un `absolute` ne s'accroche pas à un frère. */
const box = ref<{ top: number; left: number; width: number; height: number } | null>(null)

const readBox = () => {
  const el = containerEl()
  if (!el) {
    box.value = null
    return
  }
  const r = el.getBoundingClientRect()
  box.value = { top: r.top, left: r.left, width: r.width, height: r.height }
}

let boxFrame = 0
const queueBox = () => {
  if (boxFrame) return
  boxFrame = requestAnimationFrame(() => {
    boxFrame = 0
    readBox()
  })
}

/* ── Écoute du défilement de la page (seulement sans `scroll` ni `progress`) ── */

const watchWindow = computed(() => !props.scroll && props.progress === undefined)

let windowListening = false

const attachWindow = () => {
  if (typeof window === "undefined" || windowListening) return
  window.addEventListener("scroll", readWindow, { passive: true })
  window.addEventListener("resize", readWindow, { passive: true })
  windowListening = true
  readWindow()
}

const detachWindow = () => {
  if (typeof window === "undefined" || !windowListening) return
  window.removeEventListener("scroll", readWindow)
  window.removeEventListener("resize", readWindow)
  windowListening = false
}

watch(
  watchWindow,
  (on) => {
    if (on) attachWindow()
    else detachWindow()
  },
  { immediate: false },
)

// Échap referme le panneau
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && isOpen.value) {
    event.stopPropagation()
    close()
  }
}

let boxObserver: ResizeObserver | null = null
let observedEl: HTMLElement | null = null

const onScrollAny = () => queueBox()
const onResizeAny = () => queueBox()

/** Observe le conteneur dès qu'il existe : au montage de l'enfant, la ref du parent
 *  (`:container="box"`) n'est pas encore posée — les écouteurs sont donc globaux
 *  (toujours posés) et l'observation de taille suit l'arrivée du conteneur. */
const watchContainer = () => {
  const el = containerEl()
  if (el === observedEl) return
  observedEl = el
  if (boxObserver && el) boxObserver.observe(el)
  queueBox()
}

onMounted(() => {
  if (watchWindow.value) attachWindow()
  window.addEventListener("keydown", onKeydown)
  // Le rectangle du conteneur suit les défilements (fenêtre et boîtes) et les
  // changements de taille — la pastille reste collée à son conteneur.
  window.addEventListener("scroll", onScrollAny, { passive: true, capture: true })
  window.addEventListener("resize", onResizeAny, { passive: true })
  if (typeof ResizeObserver !== "undefined") boxObserver = new ResizeObserver(queueBox)
  watchContainer()
  readBox()
})

onBeforeUnmount(() => {
  detachWindow()
  if (typeof window !== "undefined") {
    window.removeEventListener("keydown", onKeydown)
    window.removeEventListener("scroll", onScrollAny, { capture: true })
    window.removeEventListener("resize", onResizeAny)
  }
  if (boxFrame) cancelAnimationFrame(boxFrame)
  boxObserver?.disconnect()
  boxObserver = null
  observedEl = null
  endJump()
})

watch(containerEl, watchContainer)

/* ── Rendu ──────────────────────────────────────────────────────────────────── */

const rootClasses = computed(() =>
  cn(
    "q-section-progress",
    `q-section-progress--${placement.value}`,
    containerEl() && "q-section-progress--contained",
    !revealed.value && "q-section-progress--hidden",
    props.class,
  ),
)

const rootStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {
    "--q-sp-offset": `${props.offset}px`,
    "--q-sp-tint": tint.value,
  }
  const b = box.value
  if (b) {
    style.top = `${b.top}px`
    style.left = `${b.left}px`
    style.width = `${b.width}px`
    style.height = `${b.height}px`
  }
  return style
})

const pillAria = () => sectionProgressAriaLabel(texts.value, activeItem()?.label, percent.value)

const centre = SP_RING_SIZE / 2
</script>

<template>
  <div :class="rootClasses" :style="rootStyle" v-bind="$attrs">
    <!-- le voile : un clic n'importe où hors de la carte referme la liste -->
    <div v-if="isOpen" class="q-section-progress__dismiss" aria-hidden="true" @click="close"></div>

    <div class="q-section-progress__card" :class="{ 'q-section-progress__card--open': isOpen }">
      <div class="q-section-progress__wash" aria-hidden="true"></div>

      <div
        v-if="isOpen && !atTop"
        class="q-section-progress__list"
        role="menu"
        :aria-label="labelText"
      >
        <slot />
      </div>

      <button
        type="button"
        class="q-section-progress__pill"
        :aria-label="pillAria()"
        :aria-expanded="isOpen ? 'true' : 'false'"
        aria-haspopup="true"
        @click="toggle"
      >
        <span class="q-section-progress__ring" aria-hidden="true">
          <svg
            :width="SP_RING_SIZE"
            :height="SP_RING_SIZE"
            :viewBox="`0 0 ${SP_RING_SIZE} ${SP_RING_SIZE}`"
            focusable="false"
          >
            <circle
              class="q-section-progress__track"
              :cx="centre"
              :cy="centre"
              :r="SP_RING_RADIUS"
              :stroke-width="SP_RING_STROKE"
              fill="none"
            />
            <circle
              class="q-section-progress__fill"
              :cx="centre"
              :cy="centre"
              :r="SP_RING_RADIUS"
              :stroke-width="SP_RING_STROKE"
              fill="none"
              stroke-linecap="round"
              :stroke-dasharray="`${dash} ${SP_RING_CIRCUMFERENCE}`"
              :transform="`rotate(-90 ${centre} ${centre})`"
            />
          </svg>
        </span>

        <span class="q-section-progress__label">{{ activeItem()?.label }}</span>
      </button>

      <div
        v-if="isOpen && atTop"
        class="q-section-progress__list"
        role="menu"
        :aria-label="labelText"
      >
        <slot />
      </div>
    </div>
  </div>
</template>
