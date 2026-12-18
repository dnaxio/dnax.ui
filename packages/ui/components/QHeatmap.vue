<script setup lang="ts">
// QHeatmap — calendrier de contribution type GitHub / Naive UI :
// <q-heatmap :data="[{ timestamp, value }]" color-theme="green" @select="onDay" />
// Une case par jour (semaines en colonnes, jours en lignes), libellés de mois et de
// jours, paliers de couleur (thème intégré ou couleurs explicites), indicateur
// « moins → plus », infobulle au survol, état de chargement (grille animée).
import { computed, onBeforeUnmount, onMounted, ref } from "vue"
import { useConfigLang } from "../lib/useComponentProps"
import { dateLocale } from "../lib/dateI18n"
import {
  buildHeatmap,
  createLoadingHeatmap,
  heatmapDateText,
  heatmapLabels,
  heatmapLoadingMonthLabels,
  heatmapMonthLabels,
  heatmapPalette,
  heatmapRange,
  heatmapTotal,
  heatmapWeekdayLabels,
} from "../lib/heatmap"
import type { HeatmapCell, HeatmapColorTheme, HeatmapDataItem } from "../lib/heatmap"

interface Props {
  /** Points : un par jour, `{ timestamp, value }` (valeur `null` = pas de donnée) */
  data?: HeatmapDataItem[]
  /** Thème intégré : green (défaut) | blue | orange | purple | red */
  colorTheme?: HeatmapColorTheme
  /** Couleurs des paliers (prioritaires sur `color-theme`), ex. `["#9be9a8", …]` */
  activeColors?: string[]
  /** Couleur des jours sans valeur (0 / null) — défaut CSS (gris translucide) */
  minimumColor?: string
  /** Premier jour de la semaine : 0 = dimanche … 6 = samedi (défaut 1 = lundi) */
  firstDayOfWeek?: number
  /** Remplit les jours d'avant les données (dans la première semaine) à 0 au lieu de vides */
  fillCalendarLeading?: boolean
  /** Taille des cases : small | medium | large */
  size?: "small" | "medium" | "large"
  /** Écart horizontal entre colonnes (px ou valeur CSS) — défaut selon `size` */
  xGap?: number | string
  /** Écart vertical entre lignes (px ou valeur CSS) — défaut selon `size` */
  yGap?: number | string
  /** Affiche les jours de la semaine à gauche */
  showWeekLabels?: boolean
  /** Affiche les mois au-dessus */
  showMonthLabels?: boolean
  /** Affiche l'indicateur de couleur « moins → plus » sous la grille */
  showColorIndicator?: boolean
  /** État de chargement : grille de cases animées */
  loading?: boolean
  /** Infobulle au survol (true par défaut) */
  tooltip?: boolean
  /** Libellé accessible du graphique (sinon résumé automatique) */
  ariaLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  colorTheme: "green",
  firstDayOfWeek: 1,
  fillCalendarLeading: false,
  size: "medium",
  xGap: undefined,
  yGap: undefined,
  showWeekLabels: true,
  showMonthLabels: true,
  showColorIndicator: true,
  loading: false,
  tooltip: true,
  ariaLabel: "",
})

const emit = defineEmits<{
  /** Clic sur une case : le jour (`{ timestamp, value }`) */
  select: [item: HeatmapDataItem]
}>()

const configLang = useConfigLang()
const locale = computed(() => dateLocale(configLang.value))
const labels = computed(() => heatmapLabels(configLang.value))

// — Grille —
const layout = computed(() =>
  buildHeatmap(props.data, {
    colorTheme: props.colorTheme,
    activeColors: props.activeColors,
    minimumColor: props.minimumColor,
    firstDayOfWeek: props.firstDayOfWeek,
    fillCalendarLeading: props.fillCalendarLeading,
  }),
)

const palette = computed(() => heatmapPalette({ colorTheme: props.colorTheme, activeColors: props.activeColors, minimumColor: props.minimumColor }))

const LOADING_COLUMNS = 53
const cells = computed<HeatmapCell[]>(() =>
  props.loading ? createLoadingHeatmap(LOADING_COLUMNS) : layout.value.cells,
)
const columns = computed(() => (props.loading ? LOADING_COLUMNS : layout.value.columns))

const rowOffset = computed(() => (props.showMonthLabels ? 1 : 0))
const colOffset = computed(() => (props.showWeekLabels ? 1 : 0))

const months = computed(() =>
  props.loading
    ? heatmapLoadingMonthLabels(locale.value)
    : heatmapMonthLabels(cells.value, columns.value, locale.value),
)
const weekdays = computed(() => heatmapWeekdayLabels(locale.value, props.firstDayOfWeek))

// — Style : variables CSS de la grille —
const cssLength = (value: number | string | undefined): string | undefined => {
  if (value === undefined) return undefined
  return typeof value === "number" ? `${value}px` : value
}

const rootStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {}
  const x = cssLength(props.xGap)
  const y = cssLength(props.yGap)
  if (x) style["--q-heatmap-gap-x"] = x
  if (y) style["--q-heatmap-gap-y"] = y
  const min = props.minimumColor?.trim()
  if (min) style["--q-heatmap-empty"] = min
  return style
})

const gridStyle = computed<Record<string, string>>(() => {
  const tracks: string[] = []
  if (props.showWeekLabels) tracks.push("max-content")
  tracks.push(`repeat(${Math.max(1, columns.value)}, var(--q-heatmap-cell))`)
  const rows: string[] = []
  if (props.showMonthLabels) rows.push("auto")
  rows.push("repeat(7, var(--q-heatmap-cell))")
  return {
    gridTemplateColumns: tracks.join(" "),
    gridTemplateRows: rows.join(" "),
  }
})

// CSS grid est 1-based : ligne 1 = mois (s'il y en a), colonne 1 = jours (s'ils y sont)
const rowBase = computed(() => 1 + rowOffset.value)
const colBase = computed(() => 1 + colOffset.value)

const cellStyle = (cell: HeatmapCell): Record<string, string> => {
  const style: Record<string, string> = {
    gridRow: `${rowBase.value + cell.rowIndex} / span 1`,
    gridColumn: `${colBase.value + cell.colIndex} / span 1`,
  }
  if (cell.value !== null && cell.color) style.backgroundColor = cell.color
  return style
}

const monthStyle = (label: { start: number; span: number }): Record<string, string> => ({
  gridRow: "1 / span 1",
  gridColumn: `${colBase.value + label.start} / span ${label.span}`,
})

const weekdayStyle = (row: number): Record<string, string> => ({
  gridRow: `${rowBase.value + row} / span 1`,
  gridColumn: "1 / span 1",
})

// — Infobulle —
const tip = ref<{ left: number; top: number; cell: HeatmapCell } | null>(null)
let tipTimer: ReturnType<typeof setTimeout> | null = null

function showTip(e: PointerEvent, cell: HeatmapCell) {
  if (!props.tooltip || props.loading || cell.value === null) return
  if (e.pointerType === "touch") return
  const el = e.currentTarget as HTMLElement | null
  if (!el) return
  const r = el.getBoundingClientRect()
  if (tipTimer) clearTimeout(tipTimer)
  tip.value = { left: r.left + r.width / 2, top: r.top, cell }
}

function hideTip(delay = 0) {
  if (tipTimer) clearTimeout(tipTimer)
  if (delay > 0) {
    tipTimer = setTimeout(() => {
      tip.value = null
    }, delay)
  } else {
    tip.value = null
  }
}

const tipText = computed(() => {
  const cell = tip.value?.cell
  if (!cell) return ""
  const date = heatmapDateText(cell.timestamp, locale.value)
  if (cell.value === null) return date
  return `${date} — ${new Intl.NumberFormat(locale.value).format(cell.value)}`
})

function onCellClick(cell: HeatmapCell) {
  if (props.loading || cell.value === null) return
  emit("select", { timestamp: cell.timestamp, value: cell.value })
}

// — Résumé accessible —
const summary = computed(() => {
  if (props.loading) return props.ariaLabel || labels.value.total
  if (props.ariaLabel) return props.ariaLabel
  const range = heatmapRange(cells.value)
  if (!range) return labels.value.empty
  const nf = new Intl.NumberFormat(locale.value)
  const total = nf.format(heatmapTotal(cells.value))
  const from = heatmapDateText(range.from, locale.value)
  const to = heatmapDateText(range.to, locale.value)
  return `${labels.value.total}: ${total} · ${from} → ${to}`
})

// Les cellules non vides portent le curseur de clic
const isClickable = (cell: HeatmapCell) => !props.loading && cell.value !== null

// — La fenêtre bouge : l'infobulle (fixed) se remet à jour ou disparaît —
function onViewportChange() {
  if (tip.value) hideTip()
}

onMounted(() => {
  if (typeof window === "undefined") return
  window.addEventListener("scroll", onViewportChange, true)
  window.addEventListener("resize", onViewportChange)
})

onBeforeUnmount(() => {
  if (typeof window === "undefined") return
  window.removeEventListener("scroll", onViewportChange, true)
  window.removeEventListener("resize", onViewportChange)
  if (tipTimer) clearTimeout(tipTimer)
})
</script>

<template>
  <div
    class="q-heatmap"
    :class="`q-heatmap--${size}`"
    :style="rootStyle"
    role="img"
    :aria-label="summary"
  >
    <div v-if="columns > 0" class="q-heatmap__content">
      <div class="q-heatmap__grid" :style="gridStyle">
        <template v-if="showMonthLabels">
          <span
            v-for="(m, i) in months"
            :key="`m-${i}-${m.label}`"
            class="q-heatmap__month-label"
            :style="monthStyle(m)"
          >{{ m.label }}</span>
        </template>

        <template v-if="showWeekLabels">
          <span
            v-for="(w, i) in weekdays"
            :key="`w-${i}`"
            class="q-heatmap__weekday-label"
            :style="weekdayStyle(i)"
          >{{ w || "" }}</span>
        </template>

        <span
          v-for="(cell, i) in cells"
          :key="`c-${i}-${cell.colIndex}-${cell.rowIndex}`"
          class="q-heatmap__cell"
          :class="{
            'q-heatmap__cell--blank': !loading && cell.value === null,
            'q-heatmap__cell--loading': loading,
            'q-heatmap__cell--clickable': isClickable(cell),
          }"
          :style="cellStyle(cell)"
          @pointerenter="showTip($event, cell)"
          @pointerleave="hideTip()"
          @click="onCellClick(cell)"
        />
      </div>
    </div>

    <p v-else-if="!loading" class="q-heatmap__empty">{{ labels.empty }}</p>

    <div v-if="$slots.footer || showColorIndicator || $slots.indicator" class="q-heatmap__footer">
      <slot name="footer" />
      <div v-if="$slots.indicator || showColorIndicator" class="q-heatmap__indicator">
        <slot name="indicator">
          <span class="q-heatmap__indicator-label">
            <slot name="indicator-leading-text">{{ labels.less }}</slot>
          </span>
          <span class="q-heatmap__swatches">
            <span class="q-heatmap__swatch q-heatmap__swatch--empty" />
            <span
              v-for="(c, i) in palette.active"
              :key="i"
              class="q-heatmap__swatch"
              :style="{ backgroundColor: c }"
            />
          </span>
          <span class="q-heatmap__indicator-label">
            <slot name="indicator-trailing-text">{{ labels.more }}</slot>
          </span>
        </slot>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="tip"
        class="q-heatmap__tooltip"
        :style="{ left: `${tip.left}px`, top: `${tip.top}px` }"
        role="tooltip"
      >
        <slot name="tooltip" :cell="tip.cell" :text="tipText">
          {{ tipText }}
        </slot>
      </div>
    </Teleport>
  </div>
</template>
