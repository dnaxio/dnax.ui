<script setup lang="ts">
// QSectionRail — rail de navigation de sections pour une longue page ou une zone
// scrollable : <q-section-rail v-model="active" :sections="[{ id, label, level }]" />
// Rail replié : une barre par section, collée à un bord du conteneur cible (fenêtre,
// div scrollable, QScrollArea…). La barre active est la plus longue et la plus
// lumineuse, ses voisines gardent une partie de l'éclat. Clic / survol : la liste
// étiquetée se déploie ; un clic sur un item fait défiler jusqu'à la section.
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue"
import {
  isScrolledToBottom,
  normalizeSectionRailItems,
  pickActiveSectionIndex,
  sectionRailBarState,
  sectionRailBarWidth,
  sectionRailBox,
  sectionRailScrollTop,
} from "../lib/sectionRail"
import type { SectionRailAlign, SectionRailItem, SectionRailPlacement } from "../lib/sectionRail"

interface Props {
  /** Section active (v-model) */
  modelValue?: string
  /** Sections suivies, dans l'ordre du document */
  sections?: (SectionRailItem | string)[]
  /** Zone à suivre : "auto" (ancêtre scrollable le plus proche, sinon la fenêtre),
   *  "window", un sélecteur CSS, ou l'élément lui-même */
  target?: "auto" | "window" | string | HTMLElement
  /** Côté où se pose le rail : right (défaut) | left */
  placement?: SectionRailPlacement
  /** Ancrage vertical : center (défaut) | bottom | top */
  align?: SectionRailAlign
  /** Distance au bord du conteneur (px) */
  offset?: number
  /** Marges de chrome flottant (header transparent, footer absolu) à éviter (px) */
  edges?: { top?: number; bottom?: number }
  /** Ligne de lecture : fraction de la hauteur visible (0–1, défaut 0.33) */
  readingLine?: number
  /** Marge laissée au-dessus de la section au défilement (px) */
  scrollOffset?: number
  /** Comportement de défilement au clic (défaut : smooth) */
  behavior?: ScrollBehavior
  /** Ouvre la liste au survol (souris uniquement) — défaut true */
  hover?: boolean
  /** Ne pas défiler soi-même : le parent gère @navigate (pager, scroll custom…) */
  manual?: boolean
  /** Libellé accessible de la navigation */
  ariaLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  sections: () => [],
  target: "auto",
  placement: "right",
  align: "center",
  offset: 12,
  edges: () => ({}),
  readingLine: 0.33,
  scrollOffset: 12,
  behavior: "smooth",
  hover: true,
  manual: false,
  ariaLabel: "Sections",
})

const emit = defineEmits<{
  "update:modelValue": [value: string]
  /** Section demandée (clic dans la liste) */
  navigate: [id: string]
}>()

const panelId = `q-section-rail-panel-${useId()}`

const anchorEl = ref<HTMLElement | null>(null)
const rootEl = ref<HTMLElement | null>(null)
const railBtn = ref<HTMLButtonElement | null>(null)

const items = computed(() => normalizeSectionRailItems(props.sections))

// — Section active : v-model (ou état interne si non contrôlé) —
const internalActive = ref(props.modelValue ?? "")
watch(
  () => props.modelValue,
  (v) => {
    if (v !== undefined) internalActive.value = v
  },
)

const activeId = computed(() => {
  const list = items.value
  const current = internalActive.value
  if (current && list.some((item) => item.id === current)) return current
  return list[0]?.id ?? ""
})
const activeIndex = computed(() => items.value.findIndex((item) => item.id === activeId.value))

function setActive(id: string) {
  if (!id || id === internalActive.value) return
  internalActive.value = id
  emit("update:modelValue", id)
}

const barState = (i: number) => sectionRailBarState(i, activeIndex.value)
const barWidth = (i: number) => sectionRailBarWidth(barState(i), items.value[i]?.level ?? 0)

// — Position : boîte fixe calée sur la partie visible du conteneur cible —
interface RailLayout {
  top: number
  height: number
  left: number
  right: number
}

const layout = ref<RailLayout | null>(null)
const rootStyle = computed<Record<string, string> | undefined>(() => {
  const l = layout.value
  if (!l) return undefined
  const style: Record<string, string> = { top: `${l.top}px`, height: `${l.height}px` }
  if (props.placement === "left") style.left = `${l.left}px`
  else style.right = `${l.right}px`
  return style
})

// — Liste déployée —
const open = ref(false)
let hoverOpened = false
let canHover = false

function closePanel() {
  open.value = false
  hoverOpened = false
}

// pointerover/pointerout (qui remontent) plutôt que pointerenter/leave : la racine
// a `pointer-events: none` (seuls le déclencheur et le panneau captures les clics),
// et relatedTarget dit si l'on entre ou sort vraiment du rail.
function onPointerOver(e: PointerEvent) {
  if (!props.hover || !canHover || open.value) return
  const from = e.relatedTarget as Node | null
  if (from && rootEl.value?.contains(from)) return
  hoverOpened = true
  open.value = true
}

function onPointerOut(e: PointerEvent) {
  if (!hoverOpened) return
  const to = e.relatedTarget as Node | null
  if (to && rootEl.value?.contains(to)) return
  closePanel()
}

function onRailClick() {
  if (open.value && !hoverOpened) {
    closePanel()
    return
  }
  hoverOpened = false
  open.value = !open.value
}

function select(id: string) {
  setActive(id)
  emit("navigate", id)
  if (!props.manual) scrollToSection(id)
  closePanel()
}

// — Scroll : conteneur cible, relevé de la section lue, défilement vers une section —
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
  return scrollableAncestor(anchorEl.value) ?? window
}

function sectionElement(id: string): HTMLElement | null {
  const el = document.getElementById(id)
  if (!el) return null
  const sc = scroller
  if (sc && sc !== window && !(sc as HTMLElement).contains(el)) return null
  return el
}

function scheduleMeasure() {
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
  const vw = window.innerWidth
  const vh = window.innerHeight
  const rect = isWin
    ? { top: 0, bottom: vh, left: 0, right: vw }
    : (sc as HTMLElement).getBoundingClientRect()

  // 1) Boîte du rail : partie visible du conteneur, moins les marges de chrome
  const box = sectionRailBox(rect, vh, props.edges)
  layout.value = box
    ? {
        top: box.top,
        height: box.height,
        left: rect.left + props.offset,
        right: vw - rect.right + props.offset,
      }
    : null

  // 2) Section en cours de lecture
  const list = items.value
  if (!list.length) return

  const viewportTop = isWin ? 0 : rect.top
  const viewportHeight = isWin ? vh : (sc as HTMLElement).clientHeight
  const tops = list.map((item) => {
    const el = sectionElement(item.id)
    return el ? el.getBoundingClientRect().top - viewportTop : Number.POSITIVE_INFINITY
  })

  const atEnd = isWin
    ? isScrolledToBottom(
        window.scrollY,
        vh,
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      )
    : isScrolledToBottom(
        (sc as HTMLElement).scrollTop,
        (sc as HTMLElement).clientHeight,
        (sc as HTMLElement).scrollHeight,
      )

  // Muet pendant un défilement programmé (sinon l'actif traverse les sections)
  if (Date.now() < suppressUntil) return

  const ratio = Math.min(1, Math.max(0, props.readingLine))
  const idx = pickActiveSectionIndex(tops, ratio * viewportHeight, atEnd)
  if (idx >= 0) setActive(list[idx]!.id)
}

function scrollToSection(id: string) {
  const sc = scroller
  if (!sc || typeof window === "undefined") return
  const el = sectionElement(id)
  if (!el) return
  const isWin = sc === window
  const boxTop = isWin ? 0 : (sc as HTMLElement).getBoundingClientRect().top
  const scrollTop = isWin ? window.scrollY : (sc as HTMLElement).scrollTop
  const maxScroll = isWin
    ? Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight
    : (sc as HTMLElement).scrollHeight - (sc as HTMLElement).clientHeight
  const top = sectionRailScrollTop({
    sectionTop: el.getBoundingClientRect().top,
    viewportTop: boxTop,
    scrollTop,
    offset: props.scrollOffset,
    maxScroll,
  })
  suppressUntil = Date.now() + 700
  if (isWin) window.scrollTo({ top, behavior: props.behavior })
  else (sc as HTMLElement).scrollTo({ top, behavior: props.behavior })
}

function onScroll() {
  scheduleMeasure()
}

function unbind() {
  if (typeof window === "undefined") return
  if (scroller && scroller !== window) (scroller as HTMLElement).removeEventListener("scroll", onScroll)
  // Le scroll de la fenêtre est toujours écouté : le rail est `fixed` et doit se
  // recaler sur son conteneur quand la PAGE défile (conteneur div/QScrollArea).
  window.removeEventListener("scroll", onScroll)
  window.removeEventListener("resize", onScroll)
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
    (scroller as HTMLElement).addEventListener("scroll", onScroll, { passive: true })
  }
  window.addEventListener("scroll", onScroll, { passive: true })
  window.addEventListener("resize", onScroll, { passive: true })
  if (typeof ResizeObserver !== "undefined" && scroller) {
    ro = new ResizeObserver(scheduleMeasure)
    const observed = scroller === window ? document.documentElement : (scroller as HTMLElement)
    ro.observe(observed)
  }
  measure()
}

// — Écouteurs document : clic extérieur, Échap —
function onDocPointerDown(e: Event) {
  if (!open.value) return
  const t = e.target as Node | null
  if (t && rootEl.value?.contains(t)) return
  closePanel()
}

function onDocKeydown(e: KeyboardEvent) {
  if (e.key !== "Escape" || !open.value) return
  closePanel()
  railBtn.value?.focus()
}

watch(open, (v) => {
  if (v) scheduleMeasure()
})

watch(
  () => props.target,
  () => {
    if (mounted) bind()
  },
)

watch(
  () => [props.offset, props.edges.top, props.edges.bottom, props.readingLine],
  scheduleMeasure,
)

watch(items, (list) => {
  if (list.length && !list.some((item) => item.id === internalActive.value)) {
    internalActive.value = list[0]!.id
  }
  scheduleMeasure()
})

onMounted(() => {
  mounted = true
  canHover = typeof window.matchMedia === "function" && window.matchMedia("(hover: hover)").matches
  bind()
  document.addEventListener("pointerdown", onDocPointerDown, true)
  document.addEventListener("keydown", onDocKeydown)
})

onBeforeUnmount(() => {
  mounted = false
  unbind()
  if (typeof document !== "undefined") {
    document.removeEventListener("pointerdown", onDocPointerDown, true)
    document.removeEventListener("keydown", onDocKeydown)
  }
  suppressUntil = 0
})
</script>

<template>
  <!-- Ancre dans le flux : sert à détecter l'ancêtre scrollable (`target="auto"`) -->
  <span ref="anchorEl" class="q-section-rail__anchor" aria-hidden="true" />

  <Teleport to="body">
    <nav
      v-if="layout && items.length > 1"
      ref="rootEl"
      class="q-section-rail"
      :class="[`q-section-rail--${placement}`, `q-section-rail--${align}`, open && 'q-section-rail--open']"
      :style="rootStyle"
      :aria-label="ariaLabel"
      @pointerover="onPointerOver"
      @pointerout="onPointerOut"
    >
      <button
        ref="railBtn"
        type="button"
        class="q-section-rail__trigger"
        :aria-expanded="open"
        :aria-controls="panelId"
        :aria-label="ariaLabel"
        @click="onRailClick"
      >
        <span
          v-for="(item, i) in items"
          :key="item.id"
          class="q-section-rail__bar"
          :class="[`q-section-rail__bar--${barState(i)}`]"
          :style="{ width: `${barWidth(i)}px` }"
        />
      </button>

      <Transition :name="`q-section-rail-${placement}`">
        <ul v-if="open" :id="panelId" class="q-section-rail__panel">
          <li v-for="(item, i) in items" :key="item.id">
            <button
              type="button"
              class="q-section-rail__item"
              :class="{
                'q-section-rail__item--active': i === activeIndex,
                'q-section-rail__item--near': barState(i) === 'near',
              }"
              :style="{ paddingInlineStart: `${12 + item.level * 14}px` }"
              :aria-current="i === activeIndex ? 'true' : undefined"
              @click="select(item.id)"
            >
              <span class="q-section-rail__item-dot" aria-hidden="true" />
              <slot name="item" :item="item" :index="i" :active="i === activeIndex">
                <span class="q-section-rail__item-label">{{ item.label }}</span>
              </slot>
            </button>
          </li>
        </ul>
      </Transition>
    </nav>
  </Teleport>
</template>
