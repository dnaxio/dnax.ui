<script lang="ts">
// QIndexBar — barre d'index type Vant : liste indexée + barre latérale de lettres
// pour se repérer et sauter à une section (contacts, villes, glossaire…).
// <q-index-bar> <q-index-anchor index="A" /> … <q-index-anchor index="B" /> … </q-index-bar>
import type { InjectionKey } from "vue"

export type IndexValue = string | number

export interface IndexAnchorEntry {
  /** Valeur de l'index (celle de `index-list`) */
  index: IndexValue
  /** Élément racine de l'ancre (mesuré et défilé) */
  el: HTMLElement
}

export interface IndexBarContext {
  /** Les ancres se collent en haut du conteneur */
  sticky: () => boolean
  /** Décalage du collage (px) */
  stickyOffsetTop: () => number
  /** Clé de l'index actif ("" si aucun) */
  activeKey: () => string
  /** Couleur de l'index actif ("" = couleur CSS par défaut) */
  highlightColor: () => string
  register: (entry: IndexAnchorEntry) => void
  unregister: (el: HTMLElement) => void
}

export const qIndexBarKey: InjectionKey<IndexBarContext> = Symbol("q-index-bar")
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from "vue"
import {
  defaultIndexList,
  indexBarIndexAtY,
  indexBarScrollTop,
  indexBarSidebarPosition,
  indexKey,
  normalizeIndexList,
  pickIndexAnchor,
} from "../lib/indexBar"
import type { IndexBarSidebarPosition } from "../lib/indexBar"
import { isScrolledToBottom } from "../lib/sectionRail"
import { colorValue } from "../lib/colors"

interface Props {
  /** Index de la barre latérale (défaut : A–Z) */
  indexList?: IndexValue[]
  /** Les ancres se collent en haut du conteneur (défaut : true) */
  sticky?: boolean
  /** Décalage du haut quand une ancre est collée (px) */
  stickyOffsetTop?: number
  /** Couleur de l'index actif — token ou hex (défaut : --primary) */
  highlightColor?: string
  /** Cible du teleport de la barre latérale (sinon la barre reste dans le composant) */
  teleport?: string | HTMLElement
  /** z-index de la barre latérale (défaut : 2) */
  zIndex?: number | string
  /** Zone scrollée suivie : "auto" (ancêtre scrollable, sinon la fenêtre) | "window" |
   *  sélecteur CSS | élément */
  target?: "auto" | "window" | string | HTMLElement
  /** Côté de la barre latérale : right (défaut) | left */
  placement?: "right" | "left"
  /** Défilement quand on choisit un index (défaut : smooth) */
  behavior?: ScrollBehavior
  /** Libellé accessible de la barre latérale (défaut : "Index") */
  sidebarLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  indexList: () => defaultIndexList(),
  sticky: true,
  stickyOffsetTop: 0,
  highlightColor: "",
  teleport: undefined,
  zIndex: undefined,
  target: "auto",
  placement: "right",
  behavior: "smooth",
  sidebarLabel: "Index",
})

const emit = defineEmits<{
  /** Un index a été choisi dans la barre latérale */
  select: [index: IndexValue]
  /** L'index actif a changé au fil du défilement */
  change: [index: IndexValue]
}>()

const rootEl = ref<HTMLElement | null>(null)
const sidebarEl = ref<HTMLElement | null>(null)
const anchors = shallowRef<IndexAnchorEntry[]>([])
const activeIndex = ref(-1)

const items = computed(() => normalizeIndexList(props.indexList))

const activeKey = computed(() => {
  const entry = anchors.value[activeIndex.value]
  return entry ? indexKey(entry.index) : ""
})

const isActive = (value: IndexValue) => activeKey.value !== "" && indexKey(value) === activeKey.value

// — Ancres : enregistrement par les QIndexAnchor enfants, triées dans l'ordre du document —
function sortAnchors(list: IndexAnchorEntry[]): IndexAnchorEntry[] {
  return [...list].sort((a, b) => {
    if (a.el === b.el) return 0
    // 4 = Node.DOCUMENT_POSITION_FOLLOWING (constante en dur : pas de `Node` au SSR)
    return a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1
  })
}

function registerAnchor(entry: IndexAnchorEntry) {
  anchors.value = sortAnchors([...anchors.value.filter((a) => a.el !== entry.el), entry])
  schedule()
}

function unregisterAnchor(el: HTMLElement) {
  const next = anchors.value.filter((a) => a.el !== el)
  if (next.length !== anchors.value.length) anchors.value = next
  schedule()
}

provide<IndexBarContext>(qIndexBarKey, {
  sticky: () => props.sticky,
  stickyOffsetTop: () => props.stickyOffsetTop,
  highlightColor: () => props.highlightColor,
  activeKey: () => activeKey.value,
  register: registerAnchor,
  unregister: unregisterAnchor,
})

// — Scroll : conteneur cible, ancre active, position de la barre latérale —
let scroller: HTMLElement | Window | null = null
let rafId = 0
let ro: ResizeObserver | null = null
let suppressUntil = 0
let mounted = false

function scrollableAncestor(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null
  while (node) {
    const cs = getComputedStyle(node)
    if (/(auto|scroll|overlay)/.test(cs.overflowY)) return node
    node = node.parentElement
  }
  return null
}

function resolveScroller(): HTMLElement | Window | null {
  if (typeof window === "undefined") return null
  const t = props.target
  if (t === "window") return window
  if (t && t !== "auto") {
    if (typeof t === "string") return (document.querySelector(t) as HTMLElement | null) ?? window
    return t
  }
  return scrollableAncestor(rootEl.value) ?? window
}

const sidebarPos = ref<IndexBarSidebarPosition | null>(null)

const sidebarStyle = computed<Record<string, string> | undefined>(() => {
  const pos = sidebarPos.value
  if (!pos) return undefined
  const style: Record<string, string> = { top: `${pos.top}px`, maxHeight: `${pos.height}px` }
  if (pos.left !== undefined) style.left = `${pos.left}px`
  else style.right = `${pos.right ?? 12}px`
  if (props.zIndex !== undefined) style.zIndex = String(props.zIndex)
  return style
})

// Variables CSS consommées par les ancres (dans l'arbre du composant)
const rootStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = { "--q-index-anchor-offset": `${props.stickyOffsetTop}px` }
  if (props.highlightColor) style["--q-index-bar-highlight"] = colorValue(props.highlightColor)
  return style
})

// Couleur de l'index actif de la barre latérale — inline, car la barre peut être
// téléportée hors de l'arbre du composant (où les variables CSS ne l'atteignent plus)
const activeIndexStyle = computed<Record<string, string> | undefined>(() =>
  props.highlightColor ? { color: colorValue(props.highlightColor) } : undefined,
)

function schedule() {
  if (typeof window === "undefined" || rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    measure()
  })
}

function measure() {
  if (typeof window === "undefined") return
  const sc = scroller
  const isWin = !sc || sc === window
  const viewport = { width: window.innerWidth, height: window.innerHeight }
  const rect = isWin
    ? { top: 0, bottom: viewport.height, left: 0, right: viewport.width }
    : (sc as HTMLElement).getBoundingClientRect()

  // Barre latérale : centrée sur la partie visible du conteneur, à son bord
  sidebarPos.value = indexBarSidebarPosition(rect, viewport, props.placement, 12)

  const list = anchors.value
  if (!list.length) {
    if (activeIndex.value !== -1) activeIndex.value = -1
    return
  }

  const viewportTop = isWin ? 0 : rect.top
  const tops = list.map((a) => a.el.getBoundingClientRect().top - viewportTop)

  const atEnd = isWin
    ? isScrolledToBottom(
        window.scrollY,
        window.innerHeight,
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      )
    : isScrolledToBottom(
        (sc as HTMLElement).scrollTop,
        (sc as HTMLElement).clientHeight,
        (sc as HTMLElement).scrollHeight,
      )

  // Muet pendant un défilement programmé (l'index choisi ne doit pas clignoter)
  if (Date.now() < suppressUntil) return

  // +1 px : l'ancre collée est posée exactement sur la ligne d'accroche
  const reachTop = (props.sticky ? props.stickyOffsetTop : 0) + 1
  const next = pickIndexAnchor(tops, reachTop, atEnd)
  if (next !== activeIndex.value) activeIndex.value = next
}

watch(activeKey, (key, previous) => {
  if (!key || key === previous) return
  const entry = anchors.value[activeIndex.value]
  if (entry) emit("change", entry.index)
})

/** Fait défiler jusqu'à l'ancre de cet index */
function scrollTo(value: IndexValue) {
  if (typeof window === "undefined") return
  const key = indexKey(value)
  const index = anchors.value.findIndex((a) => indexKey(a.index) === key)
  if (index < 0) return
  const anchor = anchors.value[index]!

  activeIndex.value = index
  suppressUntil = Date.now() + 700
  emit("select", anchor.index)

  const sc = scroller
  if (!sc) return
  const isWin = sc === window
  const viewportTop = isWin ? 0 : (sc as HTMLElement).getBoundingClientRect().top
  const scrollTop = isWin ? window.scrollY : (sc as HTMLElement).scrollTop
  const maxScroll = isWin
    ? Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight
    : (sc as HTMLElement).scrollHeight - (sc as HTMLElement).clientHeight
  const top = indexBarScrollTop({
    anchorTop: anchor.el.getBoundingClientRect().top,
    viewportTop,
    scrollTop,
    offset: props.sticky ? props.stickyOffsetTop : 0,
    maxScroll,
  })
  if (isWin) window.scrollTo({ top, behavior: props.behavior })
  else (sc as HTMLElement).scrollTo({ top, behavior: props.behavior })
}

// — Barre latérale : appui + glissement du doigt (pointer events) —
let dragging = false
let dragIndex = -1

function indexAtY(clientY: number): number {
  const el = sidebarEl.value
  if (!el) return -1
  const nodes = el.querySelectorAll<HTMLElement>(".q-index-bar__index")
  const rects = Array.from(nodes).map((node) => {
    const r = node.getBoundingClientRect()
    return { top: r.top, bottom: r.bottom }
  })
  return indexBarIndexAtY(rects, clientY)
}

function selectFromPoint(clientY: number) {
  const index = indexAtY(clientY)
  if (index < 0 || index === dragIndex) return
  dragIndex = index
  const value = items.value[index]
  if (value !== undefined) scrollTo(value)
}

function onSidebarDown(e: PointerEvent) {
  if (!items.value.length) return
  if (e.pointerType === "mouse" && e.button !== 0) return
  try {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  } catch {
    /* sans capture, le geste suit tant que le pointeur reste sur la barre */
  }
  dragging = true
  dragIndex = -1
  selectFromPoint(e.clientY)
}

function onSidebarMove(e: PointerEvent) {
  if (!dragging) return
  selectFromPoint(e.clientY)
}

function onSidebarUp(e: PointerEvent) {
  if (!dragging) return
  dragging = false
  dragIndex = -1
  try {
    ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
  } catch {
    /* pointeur déjà relâché */
  }
}

/** Clic clavier (Entrée/Espace) sur un index — le clic souris est déjà traité par pointerdown */
function onIndexClick(e: MouseEvent, value: IndexValue) {
  if (e.detail !== 0) return
  scrollTo(value)
}

// — Cycle de vie / écouteurs —
function unbind() {
  if (typeof window === "undefined") return
  if (scroller && scroller !== window) (scroller as HTMLElement).removeEventListener("scroll", schedule)
  // Le scroll de la fenêtre est toujours écouté : la barre latérale est `fixed` et
  // doit se recaler sur son conteneur quand la PAGE défile (conteneur div/QScrollArea).
  window.removeEventListener("scroll", schedule)
  window.removeEventListener("resize", schedule)
  ro?.disconnect()
  ro = null
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
}

function bind() {
  if (typeof window === "undefined") return
  unbind()
  scroller = resolveScroller()
  if (scroller && scroller !== window) {
    (scroller as HTMLElement).addEventListener("scroll", schedule, { passive: true })
  }
  window.addEventListener("scroll", schedule, { passive: true })
  window.addEventListener("resize", schedule, { passive: true })
  if (typeof ResizeObserver !== "undefined" && scroller) {
    ro = new ResizeObserver(schedule)
    ro.observe(scroller === window ? document.documentElement : (scroller as HTMLElement))
  }
  measure()
}

watch(
  () => props.target,
  () => {
    if (mounted) bind()
  },
)

watch(
  () => [props.indexList, props.sticky, props.stickyOffsetTop, props.placement],
  schedule,
)

onMounted(() => {
  mounted = true
  bind()
})

onBeforeUnmount(() => {
  mounted = false
  unbind()
  suppressUntil = 0
})

// Le parseur de l'API (docui) lit les paires `nom: valeur` — garder la forme explicite
defineExpose({
  scrollTo: scrollTo,
})
</script>

<template>
  <div ref="rootEl" class="q-index-bar" :style="rootStyle">
    <Teleport :to="teleport || 'body'" :disabled="!teleport">
      <div
        v-if="items.length && sidebarPos"
        ref="sidebarEl"
        class="q-index-bar__sidebar"
        :class="`q-index-bar__sidebar--${placement}`"
        :style="sidebarStyle"
        role="navigation"
        :aria-label="sidebarLabel"
        @pointerdown="onSidebarDown"
        @pointermove="onSidebarMove"
        @pointerup="onSidebarUp"
        @pointercancel="onSidebarUp"
      >
        <button
          v-for="item in items"
          :key="indexKey(item)"
          type="button"
          class="q-index-bar__index"
          :class="{ 'q-index-bar__index--active': isActive(item) }"
          :style="isActive(item) ? activeIndexStyle : undefined"
          :aria-current="isActive(item) ? 'true' : undefined"
          @click="onIndexClick($event, item)"
        >
          {{ item }}
        </button>
      </div>
    </Teleport>
    <slot />
  </div>
</template>
