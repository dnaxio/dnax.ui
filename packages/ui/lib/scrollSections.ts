// scrollSections — composable `useScrollSections` : quelle section d'une page
// défilante est en train d'être lue, et où en est le défilement.
//
// La section active est la dernière dont le haut a passé une ligne de lecture un peu
// sous le haut du viewport — le titre qu'on vient de dépasser compte donc encore comme
// celui qu'on lit. Cette règle a un trou à la fin : le haut de la dernière section
// peut ne jamais atteindre la ligne (le contenu s'arrête avant). Être au bout du
// défilement compte donc comme être dans la dernière section.
//
// Le composable publie aussi la position de défilement (`scroll` : offset, viewport,
// content) pour qu'un indicateur puisse afficher un pourcentage en plus du nom de la
// section, sans second écouteur de scroll.
//
// ```ts
// const sections = useScrollSections({ ids: ["intro", "setup"] })
// // <div ref="boxEl"> … <section id="intro" /> …
// const sections = useScrollSections({ ids, target: boxEl })
// <q-section-progress :scroll="sections.scroll" v-model="sections.active.value" @value-change="sections.scrollTo">
// ```
import { computed, onBeforeUnmount, onMounted, ref, unref, type ComputedRef, type Ref } from "vue"
import { isAtScrollEnd, pickScrollSection, progressFraction, SP_JUMP_TIMEOUT } from "./sectionProgress"

/** Ce que le défilement publie : les trois valeurs dont une fraction est faite */
export interface ScrollSectionsPosition {
  /** Distance défilée, en px */
  offset: Ref<number>
  /** Hauteur de la zone visible */
  viewport: Ref<number>
  /** Hauteur totale du contenu */
  content: Ref<number>
}

/** Où écouter le défilement : la fenêtre (défaut), un élément, ou un sélecteur CSS */
export type ScrollSectionsTarget =
  | "window"
  | HTMLElement
  | string
  | (() => HTMLElement | string | null | undefined)
  | Ref<HTMLElement | string | null | undefined>

export interface UseScrollSectionsOptions {
  /** Ids des sections, dans l'ordre où elles apparaissent dans la page */
  ids: readonly string[] | (() => readonly string[])
  /** Zone qui défile : la fenêtre par défaut ; un élément ou un sélecteur sinon */
  target?: ScrollSectionsTarget
  /** Hauteur de la ligne de lecture sous le haut du viewport, en px (120) */
  offset?: number
  /** Distance au bas qui compte comme « au bout », en px (24) */
  endThreshold?: number
  /** Marge laissée au-dessus d'une section au défilement (0) */
  scrollPadding?: number
  /** Comportement du défilement programmé (défaut : smooth) */
  behavior?: ScrollBehavior
}

export interface UseScrollSectionsResult {
  /** La section en train d'être lue */
  active: Ref<string | undefined>
  /** Position de défilement (à passer à QSectionProgress) */
  scroll: ScrollSectionsPosition
  /** Fraction lue 0..1 (dérivée de `scroll`) */
  progress: ComputedRef<number>
  /** Défile jusqu'à une section (à passer à @value-change) */
  scrollTo: (id: string) => void
  /** Re-mesure les positions des sections (après un changement de contenu) */
  refresh: () => void
}

export function useScrollSections(options: UseScrollSectionsOptions): UseScrollSectionsResult {
  const readingOffset = options.offset ?? 120
  const endThreshold = options.endThreshold ?? 24
  const scrollPadding = options.scrollPadding ?? 0
  const behavior: ScrollBehavior = options.behavior ?? "smooth"

  const idsOf = (): readonly string[] => {
    const raw = options.ids
    return typeof raw === "function" ? raw() : raw
  }

  /** Élément qui défile — null = la fenêtre */
  const scrollElement = (): HTMLElement | null => {
    if (typeof window === "undefined") return null
    const raw = options.target
    if (raw === undefined || raw === "window") return null
    const value = typeof raw === "function" ? raw() : unref(raw as Ref<HTMLElement | string | null | undefined>)
    if (!value) return null
    if (typeof value === "string") return document.querySelector<HTMLElement>(value)
    return value instanceof HTMLElement ? value : null
  }

  const offset = ref(0)
  const viewport = ref(0)
  const content = ref(0)
  const active = ref<string | undefined>(idsOf()[0])

  /** Haut de chaque section, en px depuis le début du contenu qui défile */
  const tops: Record<string, number> = {}

  /* La section qu'un `scrollTo` est en train de rejoindre. Pendant le trajet, le
   * défilement passe toutes les sections intermédiaires : ce ne sont pas des
   * changements de section (elles feraient clignoter le libellé). */
  let jumpingTo: string | null = null
  let settleTimer: ReturnType<typeof setTimeout> | null = null

  const endJump = () => {
    jumpingTo = null
    if (settleTimer) {
      clearTimeout(settleTimer)
      settleTimer = null
    }
  }

  const measure = () => {
    if (typeof window === "undefined") return
    const el = scrollElement()
    for (const id of idsOf()) {
      const node = document.getElementById(id)
      if (!node) continue
      const rect = node.getBoundingClientRect()
      tops[id] = el ? rect.top - el.getBoundingClientRect().top + el.scrollTop : rect.top + window.scrollY
    }
  }

  const update = () => {
    if (typeof window === "undefined") return
    const el = scrollElement()
    if (el) {
      offset.value = el.scrollTop
      viewport.value = el.clientHeight
      content.value = el.scrollHeight
    } else {
      offset.value = window.scrollY
      viewport.value = window.innerHeight
      content.value = document.documentElement.scrollHeight
    }

    const ids = idsOf()
    if (!ids.length) return
    // En plein saut, la position est celle de l'animation, pas celle du lecteur.
    if (jumpingTo !== null) return

    if (isAtScrollEnd(offset.value, viewport.value, content.value, endThreshold)) {
      active.value = ids[ids.length - 1]
      return
    }
    active.value = pickScrollSection(ids, tops, offset.value + readingOffset) ?? ids[0]
  }

  const refresh = () => {
    measure()
    update()
  }

  const scrollTo = (id: string) => {
    const top = tops[id]
    if (top === undefined) return
    jumpingTo = id
    if (settleTimer) clearTimeout(settleTimer)
    // Filet de sécurité : un saut vers une section déjà à l'écran ne produit pas de
    // `scrollend` (aucun défilement) — sans lui, plus rien ne se mettrait à jour.
    settleTimer = setTimeout(endJump, SP_JUMP_TIMEOUT)
    active.value = id
    const y = Math.max(top - scrollPadding, 0)
    scrollElement()?.scrollTo({ top: y, behavior })
    if (!scrollElement()) window.scrollTo({ top: y, behavior })
  }

  const progress = computed(() => progressFraction(offset.value, viewport.value, content.value))

  let resizeObserver: ResizeObserver | null = null
  let listening: HTMLElement | Window | null = null

  const onScroll = () => {
    update()
  }

  const onScrollEnd = () => {
    if (jumpingTo !== null) endJump()
  }

  const onResize = () => {
    refresh()
  }

  onMounted(() => {
    if (typeof window === "undefined") return
    const el = scrollElement()
    listening = el ?? window
    listening.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize, { passive: true })
    listening.addEventListener("scrollend", onScrollEnd)
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(onResize)
      resizeObserver.observe(el ?? document.documentElement)
      if (el && el !== document.documentElement) resizeObserver.observe(el)
    }
    refresh()
  })

  onBeforeUnmount(() => {
    if (listening) {
      listening.removeEventListener("scroll", onScroll)
      listening.removeEventListener("scrollend", onScrollEnd)
      listening = null
    }
    if (typeof window !== "undefined") window.removeEventListener("resize", onResize)
    resizeObserver?.disconnect()
    resizeObserver = null
    if (settleTimer) clearTimeout(settleTimer)
  })

  return {
    active,
    scroll: { offset, viewport, content },
    progress,
    scrollTo,
    refresh,
  }
}
